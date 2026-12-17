-- Demo accounts, listing-photo import (room captions as labels) and the 1080p upgrade.

alter table public.listing_video_jobs
  add column if not exists photo_labels text[] not null default '{}',
  add column if not exists parent_job_id uuid references public.listing_video_jobs (id) on delete set null,
  add column if not exists paid_at timestamptz,
  add column if not exists stripe_session_id text unique;

-- One 1080p film per preview; also makes upgrade retries idempotent.
create unique index if not exists listing_video_jobs_one_upgrade
  on public.listing_video_jobs (parent_job_id) where tier = 'full' and parent_job_id is not null;

-- The one-free-preview rule now lives in request_free_preview, so demo accounts can skip it.
drop index if exists public.listing_video_jobs_one_free_preview;

-- Demo accounts are flagged in auth app_metadata (only the service role can set it):
--   update auth.users set raw_app_meta_data = raw_app_meta_data || '{"tourcut_demo": true}' where email = '...';
create or replace function public.is_demo_account(p_uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select u.raw_app_meta_data ->> 'tourcut_demo' = 'true' from auth.users u where u.id = p_uid),
    false
  );
$$;
revoke all on function public.is_demo_account(uuid) from public, anon, authenticated;

create or replace function public.my_account()
returns table (demo boolean, can_request_preview boolean)
language sql stable security definer set search_path = ''
as $$
  select public.is_demo_account((select auth.uid())),
         public.is_demo_account((select auth.uid()))
           or not exists (
             select 1 from public.listing_video_jobs j
             where j.owner_id = (select auth.uid()) and j.tier = 'preview'
           );
$$;
revoke all on function public.my_account() from public, anon;
grant execute on function public.my_account() to authenticated;

drop function if exists public.request_free_preview(text, text[], text);
create function public.request_free_preview(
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
    select 1 from public.listing_video_jobs j where j.owner_id = v_uid and j.tier = 'preview'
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
revoke all on function public.request_free_preview(text, text[], text, text[]) from public, anon;
grant execute on function public.request_free_preview(text, text[], text, text[]) to authenticated;

-- Queues the 1080p film for a ready preview. Server only (after payment, or for demo accounts).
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
   where parent_job_id = p_preview_id and tier = 'full';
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
    select id into v_id from public.listing_video_jobs where parent_job_id = p_preview_id and tier = 'full';
  end if;
  return v_id;
end;
$$;
revoke all on function public.create_full_film(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_full_film(uuid, uuid, text, text) to service_role;

-- Demo accounts unlock the 1080p film without paying.
create or replace function public.demo_unlock_full_film(p_preview_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if not public.is_demo_account(v_uid) then
    raise exception 'not_demo' using errcode = '42501';
  end if;
  return public.create_full_film(p_preview_id, v_uid, 'demo', null);
end;
$$;
revoke all on function public.demo_unlock_full_film(uuid) from public, anon;
grant execute on function public.demo_unlock_full_film(uuid) to authenticated;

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
         exists (select 1 from public.listing_video_jobs c where c.parent_job_id = j.id and c.tier = 'full')
  from public.listing_video_jobs j
  where j.owner_id = (select auth.uid())
  order by j.created_at desc;
$$;
revoke all on function public.my_films() from public, anon;
grant execute on function public.my_films() to authenticated;
