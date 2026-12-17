-- Hosts can cancel a film that is queued or rendering.
-- Previews: always. 1080p films: only demo unlocks (paid films are not cancellable here).
-- A free preview cancelled before it started rendering gives the account its free preview back
-- (one cancelled mid-render has already spent clip credits, so it still counts).

alter table public.listing_video_jobs drop constraint listing_video_jobs_status_check;
alter table public.listing_video_jobs add constraint listing_video_jobs_status_check
  check (status in ('queued', 'processing', 'ready', 'failed', 'cancelled'));

drop index if exists public.listing_video_jobs_one_upgrade;
create unique index listing_video_jobs_one_upgrade
  on public.listing_video_jobs (parent_job_id)
  where tier = 'full' and parent_job_id is not null and status <> 'cancelled';

create or replace function public.cancel_film(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_job public.listing_video_jobs%rowtype;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select * into v_job from public.listing_video_jobs where id = p_id and owner_id = v_uid for update;
  if not found then
    raise exception 'not_found' using errcode = '22023';
  end if;
  if v_job.status not in ('queued', 'processing')
     or not (v_job.tier = 'preview' or (v_job.tier = 'full' and v_job.host_source = 'demo')) then
    raise exception 'not_cancellable' using errcode = '22023';
  end if;
  update public.listing_video_jobs
     set status = 'cancelled', render_stage = 'Cancelled', updated_at = now()
   where id = p_id;
end;
$$;
revoke all on function public.cancel_film(uuid) from public, anon;
grant execute on function public.cancel_film(uuid) to authenticated;

create or replace function public.my_account()
returns table (demo boolean, can_request_preview boolean)
language sql stable security definer set search_path = ''
as $$
  select public.is_demo_account((select auth.uid())),
         public.is_demo_account((select auth.uid()))
           or not exists (
             select 1 from public.listing_video_jobs j
             where j.owner_id = (select auth.uid()) and j.tier = 'preview'
               and not (j.status = 'cancelled' and j.render_started_at is null)
           );
$$;

create or replace function public.request_free_preview(
  p_listing_url text,
  p_photo_paths text[],
  p_name text default null,
  p_photo_labels text[] default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_count int;
  v_path text;
  v_labels text[] := '{}';
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  if p_listing_url is null
     or length(p_listing_url) > 2000
     or p_listing_url !~* '^https://([a-z0-9-]+\.)*airbnb\.[a-z.]{2,10}/' then
    raise exception 'invalid_listing_url' using errcode = '22023';
  end if;

  v_count := coalesce(array_length(p_photo_paths, 1), 0);
  if v_count < 3 or v_count > 12 then
    raise exception 'photo_count' using errcode = '22023';
  end if;

  foreach v_path in array p_photo_paths loop
    if v_path !~ ('^hosts/' || v_uid::text || '/[0-9a-f-]{36}/\d{2}\.(jpg|png)$') then
      raise exception 'invalid_photo_path' using errcode = '22023';
    end if;
    if not exists (
      select 1 from storage.objects o where o.bucket_id = 'listing-photos' and o.name = v_path
    ) then
      raise exception 'photo_missing' using errcode = '22023';
    end if;
  end loop;

  -- Room labels line up with the photos; anything else is ignored.
  if p_photo_labels is not null and coalesce(array_length(p_photo_labels, 1), 0) = v_count then
    select coalesce(array_agg(left(coalesce(l, ''), 80) order by o), '{}')
      into v_labels
      from unnest(p_photo_labels) with ordinality as t(l, o);
  end if;

  -- Serialise requests per account so a double-submit can't create two previews.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 4202));

  if not public.is_demo_account(v_uid) and exists (
    select 1 from public.listing_video_jobs j
     where j.owner_id = v_uid and j.tier = 'preview'
               and not (j.status = 'cancelled' and j.render_started_at is null)
  ) then
    raise exception 'free_preview_used' using errcode = '23505';
  end if;

  -- Spend guard: at most 25 free previews a day across all hosts.
  if (select count(*) from public.listing_video_jobs j
      where j.tier = 'preview' and j.owner_id is not null
        and j.created_at > now() - interval '24 hours') >= 25 then
    raise exception 'daily_limit' using errcode = '53400';
  end if;

  select u.email into v_email from auth.users u where u.id = v_uid;

  insert into public.listing_video_jobs
    (listing_url, listing_type, status, tier, photo_paths, photo_labels, owner_id, host_email, host_name, host_source)
  values
    (p_listing_url, 'airbnb', 'queued', 'preview', p_photo_paths, v_labels, v_uid, v_email,
     nullif(left(trim(coalesce(p_name, '')), 160), ''), 'signup')
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.create_full_film(
  p_preview_id uuid,
  p_owner uuid,
  p_source text,
  p_stripe_session text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_preview public.listing_video_jobs%rowtype;
  v_id uuid;
begin
  select * into v_preview from public.listing_video_jobs
   where id = p_preview_id and owner_id = p_owner and tier = 'preview';
  if not found then
    raise exception 'preview_not_found' using errcode = '22023';
  end if;
  if v_preview.status <> 'ready' then
    raise exception 'preview_not_ready' using errcode = '22023';
  end if;

  select id into v_id from public.listing_video_jobs
   where parent_job_id = p_preview_id and tier = 'full' and status <> 'cancelled';
  if v_id is not null then
    return v_id;
  end if;

  insert into public.listing_video_jobs
    (listing_url, listing_type, status, tier, photo_paths, photo_labels, owner_id, host_email, host_name,
     host_source, parent_job_id, paid_at, stripe_session_id, closing_text, include_all_rooms,
     approval_status, approved_at)
  values
    (v_preview.listing_url, v_preview.listing_type, 'queued', 'full', v_preview.photo_paths, v_preview.photo_labels,
     p_owner, v_preview.host_email, v_preview.host_name, left(p_source, 40), p_preview_id,
     case when p_stripe_session is not null then now() end, p_stripe_session,
     v_preview.closing_text, v_preview.include_all_rooms, 'approved', now())
  on conflict do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.listing_video_jobs where parent_job_id = p_preview_id and tier = 'full' and status <> 'cancelled';
  end if;
  return v_id;
end;
$$;

drop function if exists public.my_films();
create function public.my_films()
returns table (
  id uuid, listing_url text, status text, tier text, video_url text, thumbnail_url text,
  duration_seconds numeric, created_at timestamptz, completed_at timestamptz, photo_count int,
  render_stage text, render_progress smallint, render_started_at timestamptz, queue_position int,
  parent_job_id uuid, upgraded boolean
)
language sql stable security definer set search_path = ''
as $$
  select j.id, j.listing_url, j.status, j.tier, j.video_url, j.thumbnail_url,
         j.duration_seconds, j.created_at, j.completed_at, coalesce(array_length(j.photo_paths, 1), 0),
         j.render_stage, j.render_progress, j.render_started_at,
         case when j.status = 'queued' then (
           select count(*)::int + 1 from public.listing_video_jobs q
           where q.status = 'queued' and q.photo_paths <> '{}' and q.created_at < j.created_at
         ) end,
         j.parent_job_id,
         exists (select 1 from public.listing_video_jobs c where c.parent_job_id = j.id and c.tier = 'full' and c.status <> 'cancelled')
  from public.listing_video_jobs j
  where j.owner_id = (select auth.uid()) and j.status <> 'cancelled'
  order by j.created_at desc;
$$;
revoke all on function public.my_films() from public, anon;
grant execute on function public.my_films() to authenticated;
