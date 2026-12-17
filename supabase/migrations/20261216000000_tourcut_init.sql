-- TourCut schema (project "tourcut"). Host accounts use Supabase Auth.
-- RLS is on everywhere; the studio and render worker use the service-role key.

create table public.listing_video_jobs (
  id uuid primary key default gen_random_uuid(),
  listing_url text not null,
  listing_type text not null default 'airbnb' check (listing_type in ('airbnb', 'real_estate')),
  status text not null default 'queued' check (status in ('queued', 'processing', 'ready', 'failed')),
  listing_title text,
  location text,
  closing_text text not null default 'Your next getaway starts here.',
  include_all_rooms boolean not null default true,
  notes text,
  video_url text,
  thumbnail_url text,
  duration_seconds numeric,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'pitch_drafted', 'sent')),
  approved_at timestamptz,
  preview_slug text unique,
  host_name text,
  host_email text,
  host_source text,
  offer_price text not null default '$249 CAD',
  pitch_notes text,
  pitch_drafted_at timestamptz,
  photo_paths text[] not null default '{}',
  tier text not null default 'full' check (tier in ('preview', 'full', 'photos')),
  render_started_at timestamptz,
  shot_plan jsonb,
  enhanced_photos text[] not null default '{}',
  download_url text,
  owner_id uuid references auth.users (id) on delete set null
);

create index listing_video_jobs_queue_idx on public.listing_video_jobs (status, created_at);
create index listing_video_jobs_owner_idx on public.listing_video_jobs (owner_id, created_at desc);
-- One free preview per account, enforced by the database.
create unique index listing_video_jobs_one_free_preview
  on public.listing_video_jobs (owner_id) where tier = 'preview' and owner_id is not null;

alter table public.listing_video_jobs enable row level security;
-- No policies for anon/authenticated: hosts go through the functions below.

-- Storage: films are public (previews are watermarked), photos are private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-videos', 'listing-videos', true, null, null),
  ('listing-photos', 'listing-photos', false, 10485760, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Hosts upload only into hosts/<their user id>/...
create policy "hosts upload own photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = 'hosts'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

create policy "hosts read own photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = 'hosts'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- Host-safe view of their own films (no pitch notes, offer or internal fields).
create or replace function public.my_films()
returns table (
  id uuid,
  listing_url text,
  status text,
  tier text,
  video_url text,
  thumbnail_url text,
  duration_seconds numeric,
  created_at timestamptz,
  completed_at timestamptz,
  photo_count int
)
language sql
stable
security definer
set search_path = ''
as $$
  select j.id, j.listing_url, j.status, j.tier, j.video_url, j.thumbnail_url,
         j.duration_seconds, j.created_at, j.completed_at, coalesce(array_length(j.photo_paths, 1), 0)
  from public.listing_video_jobs j
  where j.owner_id = (select auth.uid())
  order by j.created_at desc;
$$;

-- Queue the signed-in host's one free watermarked preview.
create or replace function public.request_free_preview(
  p_listing_url text,
  p_photo_paths text[],
  p_name text default null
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

  if exists (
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
    (listing_url, listing_type, status, tier, photo_paths, owner_id, host_email, host_name, host_source)
  values
    (p_listing_url, 'airbnb', 'queued', 'preview', p_photo_paths, v_uid, v_email,
     nullif(left(trim(coalesce(p_name, '')), 160), ''), 'signup')
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.my_films() from public, anon;
revoke all on function public.request_free_preview(text, text[], text) from public, anon;
grant execute on function public.my_films() to authenticated;
grant execute on function public.request_free_preview(text, text[], text) to authenticated;
