-- Live render progress for the host's status bar.
alter table public.listing_video_jobs
  add column if not exists render_stage text,
  add column if not exists render_progress smallint check (render_progress between 0 and 100);

drop function if exists public.my_films();
create function public.my_films()
returns table (
  id uuid, listing_url text, status text, tier text, video_url text, thumbnail_url text,
  duration_seconds numeric, created_at timestamptz, completed_at timestamptz, photo_count int,
  render_stage text, render_progress smallint, render_started_at timestamptz, queue_position int
)
language sql stable security definer set search_path = ''
as $$
  select j.id, j.listing_url, j.status, j.tier, j.video_url, j.thumbnail_url,
         j.duration_seconds, j.created_at, j.completed_at, coalesce(array_length(j.photo_paths, 1), 0),
         j.render_stage, j.render_progress, j.render_started_at,
         case when j.status = 'queued' then (
           select count(*)::int + 1 from public.listing_video_jobs q
           where q.status = 'queued' and q.photo_paths <> '{}' and q.created_at < j.created_at
         ) end
  from public.listing_video_jobs j
  where j.owner_id = (select auth.uid())
  order by j.created_at desc;
$$;
revoke all on function public.my_films() from public, anon;
grant execute on function public.my_films() to authenticated;
