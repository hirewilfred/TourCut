-- Paid host orders replace free customer previews. Existing preview pages stay readable.
-- Paid jobs can be marked for Pivot fulfilment so the GitHub Actions worker leaves them queued.

alter table public.listing_video_jobs
  add column if not exists fulfilment_channel text not null default 'worker'
    check (fulfilment_channel in ('worker', 'pivot')),
  add column if not exists pivot_notified_at timestamptz,
  add column if not exists pivot_notify_started_at timestamptz;

create table if not exists public.host_checkout_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  owner_email text,
  host_name text,
  listing_url text not null,
  listing_source text not null default 'airbnb'
    check (listing_source in ('airbnb', 'vrbo', 'mls')),
  listing_type text not null default 'airbnb'
    check (listing_type in ('airbnb', 'real_estate')),
  photo_paths text[] not null,
  photo_labels text[] not null default '{}',
  tier text not null check (tier in ('full', 'photos')),
  stripe_session_id text unique,
  job_id uuid references public.listing_video_jobs (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.host_checkout_orders enable row level security;
revoke all on table public.host_checkout_orders from public, anon, authenticated;
grant all on table public.host_checkout_orders to service_role;

-- Free customer previews are closed. Shared /preview/[slug] pages still read ready jobs.
create or replace function public.request_free_preview(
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
begin
  raise exception 'previews_disabled' using errcode = '42501';
end;
$$;
revoke all on function public.request_free_preview(text, text[], text, text[], text) from public, anon, authenticated;

create or replace function public.my_account()
returns table (demo boolean, can_request_preview boolean)
language sql stable security definer set search_path = ''
as $$
  select public.is_demo_account((select auth.uid())), false;
$$;

-- Demo accounts pay like everyone else; free unlocks are closed.
create or replace function public.demo_unlock_full_film(p_preview_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'not_demo' using errcode = '42501';
end;
$$;

create or replace function public.demo_add_addon(p_film_id uuid, p_addon text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'not_demo' using errcode = '42501';
end;
$$;

-- Turns a paid checkout order into one queued job. Idempotent on the order and Stripe session.
create or replace function public.create_paid_job(
  p_order_id uuid,
  p_owner uuid,
  p_stripe_session text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.host_checkout_orders%rowtype;
  v_id uuid;
begin
  if p_stripe_session is null or length(p_stripe_session) < 8 then
    raise exception 'missing_session' using errcode = '22023';
  end if;

  select * into v_order from public.host_checkout_orders
   where id = p_order_id and owner_id = p_owner
   for update;
  if not found then
    raise exception 'order_not_found' using errcode = '22023';
  end if;

  if v_order.job_id is not null then
    return v_order.job_id;
  end if;

  select id into v_id from public.listing_video_jobs
   where stripe_session_id = p_stripe_session;
  if v_id is not null then
    update public.host_checkout_orders
       set job_id = v_id, stripe_session_id = coalesce(stripe_session_id, p_stripe_session)
     where id = p_order_id;
    return v_id;
  end if;

  insert into public.listing_video_jobs
    (listing_url, listing_type, listing_source, status, tier, photo_paths, photo_labels,
     owner_id, host_email, host_name, host_source, paid_at, stripe_session_id,
     approval_status, approved_at)
  values
    (v_order.listing_url, v_order.listing_type, v_order.listing_source, 'queued', v_order.tier,
     v_order.photo_paths, v_order.photo_labels, p_owner, v_order.owner_email, v_order.host_name,
     'stripe', now(), p_stripe_session, 'approved', now())
  returning id into v_id;

  update public.host_checkout_orders
     set job_id = v_id, stripe_session_id = p_stripe_session
   where id = p_order_id;

  return v_id;
end;
$$;
revoke all on function public.create_paid_job(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.create_paid_job(uuid, uuid, text) to service_role;

create or replace function public.claim_pivot_notify(p_job_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated int;
begin
  update public.listing_video_jobs
     set pivot_notify_started_at = now(), updated_at = now()
   where id = p_job_id
     and pivot_notified_at is null
     and (pivot_notify_started_at is null or pivot_notify_started_at < now() - interval '2 minutes');
  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;
revoke all on function public.claim_pivot_notify(uuid) from public, anon, authenticated;
grant execute on function public.claim_pivot_notify(uuid) to service_role;

create or replace function public.mark_pivot_notified(p_job_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.listing_video_jobs
     set pivot_notified_at = now(), pivot_notify_started_at = null, fulfilment_channel = 'pivot', updated_at = now()
   where id = p_job_id;
$$;
revoke all on function public.mark_pivot_notified(uuid) from public, anon, authenticated;
grant execute on function public.mark_pivot_notified(uuid) to service_role;

create or replace function public.release_pivot_notify(p_job_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.listing_video_jobs
     set pivot_notify_started_at = null, fulfilment_channel = 'pivot', updated_at = now()
   where id = p_job_id and pivot_notified_at is null;
$$;
revoke all on function public.release_pivot_notify(uuid) from public, anon, authenticated;
grant execute on function public.release_pivot_notify(uuid) to service_role;
