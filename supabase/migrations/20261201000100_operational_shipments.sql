create schema if not exists ogex_private;
revoke all on schema ogex_private from public, anon, authenticated;

create type public.ogex_role as enum ('customer', 'staff');
create type public.shipment_status as enum ('Packed', 'Shipped', 'In Transit', 'Delivered');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  role public.ogex_role not null default 'customer'
);

create index profiles_email_idx on public.profiles (email);

create function ogex_private.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), left(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), 80))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger ogex_sync_profile
after insert or update of email on auth.users
for each row execute function ogex_private.sync_profile();

insert into public.profiles (id, email, full_name)
select id, lower(email), left(trim(coalesce(raw_user_meta_data->>'full_name', '')), 80)
from auth.users on conflict (id) do nothing;

create sequence ogex_private.tracking_number_seq start with 10000001;

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  tracking_number text not null unique,
  customer_id uuid not null references public.profiles (id),
  created_by uuid not null references public.profiles (id),
  request_id uuid not null,
  origin text not null check (char_length(trim(origin)) between 1 and 200),
  destination text not null check (char_length(trim(destination)) between 1 and 200),
  description text not null check (char_length(trim(description)) between 1 and 500),
  estimated_delivery date not null check (estimated_delivery between date '0001-01-01' and date '9999-12-31'),
  status public.shipment_status not null default 'Packed',
  created_at timestamptz not null default clock_timestamp(),
  unique (created_by, request_id)
);

create index shipments_customer_idx on public.shipments (customer_id, created_at desc);

create table public.tracking_events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  status public.shipment_status not null,
  occurred_at timestamptz not null default clock_timestamp(),
  location text check (location is null or char_length(location) between 1 and 120),
  note text check (note is null or char_length(note) between 1 and 500),
  recorded_by uuid not null references public.profiles (id),
  unique (shipment_id, status)
);

create function public.ogex_is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'staff');
$$;

alter table public.profiles enable row level security;
alter table public.shipments enable row level security;
alter table public.tracking_events enable row level security;

revoke all on public.profiles, public.shipments, public.tracking_events from public, anon, authenticated;
grant select (id, email, full_name, role) on public.profiles to authenticated;
grant select (id, tracking_number, origin, destination, description, estimated_delivery, status, created_at)
  on public.shipments to authenticated;
grant select (id, shipment_id, status, occurred_at, location, note) on public.tracking_events to authenticated;

create policy profiles_read_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy shipments_read_assigned_or_staff on public.shipments for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.ogex_is_staff()));
create policy events_read_visible_shipment on public.tracking_events for select to authenticated
  using (exists (select 1 from public.shipments where id = shipment_id));

create function public.ogex_find_customer(p_email text) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.ogex_is_staff() then
    raise exception 'Operations access required' using errcode = '42501';
  end if;
  return (
    select p.email from public.profiles p join auth.users u on u.id = p.id
    where p.email = lower(trim(p_email)) and p.role = 'customer' and u.email_confirmed_at is not null
  );
end;
$$;

create function public.ogex_search_shipments(p_query text default '') returns table (
  id uuid, tracking_number text, origin text, destination text, status public.shipment_status,
  estimated_delivery date, created_at timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select s.id, s.tracking_number, s.origin, s.destination, s.status, s.estimated_delivery, s.created_at
  from public.shipments s
  where strpos(lower(s.tracking_number), lower(trim(p_query))) > 0
     or strpos(lower(s.origin), lower(trim(p_query))) > 0
     or strpos(lower(s.destination), lower(trim(p_query))) > 0
  order by s.created_at desc, s.id desc;
$$;

create function public.ogex_shipment_detail(p_tracking_number text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('shipment', to_jsonb(s), 'events', coalesce((
    select jsonb_agg(to_jsonb(e) order by e.occurred_at, e.status)
    from (
      select id, status, occurred_at, location, note from public.tracking_events where shipment_id = s.id
    ) e
  ), '[]'::jsonb))
  from (
    select id, tracking_number, origin, destination, description, estimated_delivery, status, created_at
    from public.shipments where tracking_number = p_tracking_number
  ) s;
$$;

create function public.ogex_create_shipment(
  p_request_id uuid, p_customer_email text, p_origin text, p_destination text,
  p_description text, p_estimated_delivery date
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_customer uuid;
  v_shipment uuid;
  v_tracking text;
begin
  if not public.ogex_is_staff() then
    raise exception 'Operations access required' using errcode = '42501';
  end if;
  if p_request_id is null then
    raise exception 'A shipment request ID is required' using errcode = '22023';
  end if;

  select tracking_number into v_tracking from public.shipments where created_by = v_actor and request_id = p_request_id;
  if found then return v_tracking; end if;

  select p.id into v_customer from public.profiles p join auth.users u on u.id = p.id
  where p.email = lower(trim(p_customer_email)) and p.role = 'customer' and u.email_confirmed_at is not null
  for share of p;
  if not found then
    raise exception 'Registered customer not found' using errcode = 'OG001';
  end if;

  insert into public.shipments (tracking_number, customer_id, created_by, request_id, origin, destination, description, estimated_delivery)
  values ('OGX-' || nextval('ogex_private.tracking_number_seq')::text, v_customer, v_actor, p_request_id,
    trim(p_origin), trim(p_destination), trim(p_description), p_estimated_delivery)
  on conflict (created_by, request_id) do nothing
  returning id, tracking_number into v_shipment, v_tracking;

  if v_shipment is null then
    select tracking_number into strict v_tracking from public.shipments where created_by = v_actor and request_id = p_request_id;
  else
    insert into public.tracking_events (shipment_id, status, recorded_by) values (v_shipment, 'Packed', v_actor);
  end if;
  return v_tracking;
end;
$$;

create function public.ogex_advance_shipment(
  p_tracking_number text, p_expected_status public.shipment_status, p_location text default null, p_note text default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_shipment uuid;
  v_current public.shipment_status;
  v_next public.shipment_status := case p_expected_status
    when 'Packed' then 'Shipped'::public.shipment_status
    when 'Shipped' then 'In Transit'::public.shipment_status
    when 'In Transit' then 'Delivered'::public.shipment_status
  end;
begin
  if not public.ogex_is_staff() then
    raise exception 'Operations access required' using errcode = '42501';
  end if;
  if v_next is null then
    raise exception 'No next delivery stage' using errcode = 'OG002';
  end if;

  -- Serialize competing updates so they cannot record the same stage twice.
  select id, status into v_shipment, v_current from public.shipments where tracking_number = p_tracking_number for update;
  if not found then raise exception 'Shipment not found' using errcode = 'OG003'; end if;
  if v_current <> p_expected_status then
    if exists (select 1 from public.tracking_events where shipment_id = v_shipment and status = v_next) then return false; end if;
    raise exception 'Shipment status has changed' using errcode = 'OG002';
  end if;

  update public.shipments set status = v_next where id = v_shipment;
  insert into public.tracking_events (shipment_id, status, location, note, recorded_by)
  values (v_shipment, v_next, nullif(trim(p_location), ''), nullif(trim(p_note), ''), auth.uid());
  return true;
end;
$$;

revoke all on function public.ogex_is_staff(), public.ogex_find_customer(text), public.ogex_search_shipments(text), public.ogex_shipment_detail(text),
  public.ogex_create_shipment(uuid, text, text, text, text, date),
  public.ogex_advance_shipment(text, public.shipment_status, text, text) from public, anon, authenticated;
grant execute on function public.ogex_is_staff(), public.ogex_find_customer(text), public.ogex_search_shipments(text), public.ogex_shipment_detail(text),
  public.ogex_create_shipment(uuid, text, text, text, text, date),
  public.ogex_advance_shipment(text, public.shipment_status, text, text) to authenticated;
