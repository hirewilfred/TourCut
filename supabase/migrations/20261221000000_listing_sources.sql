-- Previews from VRBO and MLS listings as well as Airbnb.
-- Airbnb and VRBO links must be on their own domains; an MLS listing can be on any https site
-- (realtor.ca, realtor.com, a brokerage page...). The link is only a reference: the film is
-- always made from photos in the host's own folder.

alter table public.listing_video_jobs
  add column if not exists listing_source text not null default 'airbnb'
    check (listing_source in ('airbnb', 'vrbo', 'mls'));

drop function if exists public.request_free_preview(text, text[], text, text[]);
create function public.request_free_preview(
  p_listing_url text,
  p_photo_paths text[],
  p_name text default null,
  p_photo_labels text[] default null,
  p_listing_source text default 'airbnb'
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
     or p_listing_source not in ('airbnb', 'vrbo', 'mls')
     or (p_listing_source = 'airbnb' and p_listing_url !~* '^https://([a-z0-9-]+\.)*airbnb\.[a-z.]{2,10}/')
     or (p_listing_source = 'vrbo' and p_listing_url !~* '^https://([a-z0-9-]+\.)*(vrbo|homeaway|abritel|fewo-direkt|stayz|bookabach)\.[a-z.]{2,10}/')
     or p_listing_url !~* '^https://[a-z0-9-]+(\.[a-z0-9-]+)+(:443)?/' then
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
    (listing_url, listing_type, listing_source, status, tier, photo_paths, photo_labels, owner_id, host_email, host_name, host_source)
  values
    (p_listing_url, case when p_listing_source = 'mls' then 'real_estate' else 'airbnb' end, p_listing_source, 'queued', 'preview', p_photo_paths, v_labels, v_uid, v_email,
     nullif(left(trim(coalesce(p_name, '')), 160), ''), 'signup')
  returning id into v_id;

  return v_id;
end;
$$;
revoke all on function public.request_free_preview(text, text[], text, text[], text) from public, anon;
grant execute on function public.request_free_preview(text, text[], text, text[], text) to authenticated;

-- Add-on jobs carry the film's source.
create or replace function public.copy_listing_source()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_job_id is not null then
    select j.listing_source into new.listing_source from public.listing_video_jobs j where j.id = new.parent_job_id;
    new.listing_source := coalesce(new.listing_source, 'airbnb');
  end if;
  return new;
end;
$$;
drop trigger if exists listing_video_jobs_copy_source on public.listing_video_jobs;
create trigger listing_video_jobs_copy_source
  before insert on public.listing_video_jobs
  for each row execute function public.copy_listing_source();
