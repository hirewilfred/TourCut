-- Add-ons for a ready 1080p film: a vertical 9:16 cut and a music track.
-- Each add-on is a job (tier 'vertical' or 'music') whose parent_job_id is the 1080p film.

alter table public.listing_video_jobs drop constraint listing_video_jobs_tier_check;
alter table public.listing_video_jobs add constraint listing_video_jobs_tier_check
  check (tier in ('preview', 'full', 'photos', 'vertical', 'music'));

alter table public.listing_video_jobs
  add column if not exists clip_paths text[] not null default '{}',  -- saved AI clips of a 1080p film
  add column if not exists hero_photo_path text,                   -- photo behind the closing card
  add column if not exists music_path text;                        -- the film's music track, once added

-- One live add-on of each kind per film.
create unique index if not exists listing_video_jobs_one_addon
  on public.listing_video_jobs (parent_job_id, tier)
  where tier in ('vertical', 'music') and status <> 'cancelled';

-- Queues an add-on for a ready 1080p film. Server only (after payment, or for demo accounts).
-- A failed add-on is queued again rather than duplicated.
create or replace function public.create_addon(
  p_film_id uuid,
  p_owner uuid,
  p_addon text,
  p_source text,
  p_stripe_session text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_film public.listing_video_jobs%rowtype;
  v_existing public.listing_video_jobs%rowtype;
  v_id uuid;
begin
  if p_addon not in ('vertical', 'music') then
    raise exception 'unknown_addon' using errcode = '22023';
  end if;
  select * into v_film from public.listing_video_jobs
   where id = p_film_id and owner_id = p_owner and tier = 'full';
  if not found then
    raise exception 'film_not_found' using errcode = '22023';
  end if;
  if v_film.status <> 'ready' then
    raise exception 'film_not_ready' using errcode = '22023';
  end if;
  if p_addon = 'vertical' and coalesce(array_length(v_film.clip_paths, 1), 0) = 0 then
    raise exception 'no_clips' using errcode = '22023';
  end if;

  select * into v_existing from public.listing_video_jobs
   where parent_job_id = p_film_id and tier = p_addon and status <> 'cancelled';
  if found then
    if v_existing.status = 'failed' then
      update public.listing_video_jobs
         set status = 'queued', error_message = null, render_stage = null, render_progress = null,
             render_started_at = null, updated_at = now()
       where id = v_existing.id;
    end if;
    return v_existing.id;
  end if;

  insert into public.listing_video_jobs
    (listing_url, listing_type, status, tier, photo_paths, photo_labels, owner_id, host_email, host_name,
     host_source, parent_job_id, paid_at, stripe_session_id, closing_text, approval_status, approved_at)
  values
    (v_film.listing_url, v_film.listing_type, 'queued', p_addon, v_film.photo_paths, v_film.photo_labels,
     p_owner, v_film.host_email, v_film.host_name, left(p_source, 40), p_film_id,
     case when p_stripe_session is not null then now() end, p_stripe_session,
     v_film.closing_text, 'approved', now())
  on conflict do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.listing_video_jobs
     where parent_job_id = p_film_id and tier = p_addon and status <> 'cancelled';
  end if;
  return v_id;
end;
$$;
revoke all on function public.create_addon(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.create_addon(uuid, uuid, text, text, text) to service_role;

create or replace function public.demo_add_addon(p_film_id uuid, p_addon text)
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
  return public.create_addon(p_film_id, v_uid, p_addon, 'demo', null);
end;
$$;
revoke all on function public.demo_add_addon(uuid, text) from public, anon;
grant execute on function public.demo_add_addon(uuid, text) to authenticated;

-- A failed 1080p film is queued again (e.g. after a credit top-up) instead of blocking the upgrade.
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
  v_existing public.listing_video_jobs%rowtype;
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

  select * into v_existing from public.listing_video_jobs
   where parent_job_id = p_preview_id and tier = 'full' and status <> 'cancelled';
  if found then
    if v_existing.status = 'failed' then
      update public.listing_video_jobs
         set status = 'queued', error_message = null, render_stage = null, render_progress = null,
             render_started_at = null, updated_at = now()
       where id = v_existing.id;
    end if;
    return v_existing.id;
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
    select id into v_id from public.listing_video_jobs
     where parent_job_id = p_preview_id and tier = 'full' and status <> 'cancelled';
  end if;
  return v_id;
end;
$$;

-- Demo accounts can also cancel their add-ons.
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
     or not (v_job.tier = 'preview' or (v_job.tier in ('full', 'vertical', 'music') and v_job.host_source = 'demo')) then
    raise exception 'not_cancellable' using errcode = '22023';
  end if;
  update public.listing_video_jobs
     set status = 'cancelled', render_stage = 'Cancelled', updated_at = now()
   where id = p_id;
end;
$$;

drop function if exists public.my_films();
create function public.my_films()
returns table (
  id uuid, listing_url text, status text, tier text, video_url text, thumbnail_url text,
  duration_seconds numeric, created_at timestamptz, completed_at timestamptz, photo_count int,
  render_stage text, render_progress smallint, render_started_at timestamptz, queue_position int,
  parent_job_id uuid, upgraded boolean,
  has_music boolean, vertical_status text, music_status text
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
         exists (select 1 from public.listing_video_jobs c where c.parent_job_id = j.id and c.tier = 'full' and c.status <> 'cancelled'),
         j.music_path is not null,
         (select c.status from public.listing_video_jobs c
           where c.parent_job_id = j.id and c.tier = 'vertical' and c.status <> 'cancelled' limit 1),
         (select c.status from public.listing_video_jobs c
           where c.parent_job_id = j.id and c.tier = 'music' and c.status <> 'cancelled' limit 1)
  from public.listing_video_jobs j
  where j.owner_id = (select auth.uid()) and j.status <> 'cancelled'
  order by j.created_at desc;
$$;
revoke all on function public.my_films() from public, anon;
grant execute on function public.my_films() to authenticated;
