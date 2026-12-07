create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  request_key uuid not null,
  service text not null check (service in ('air', 'ocean', 'road', 'warehouse')),
  origin text not null check (char_length(trim(origin)) between 1 and 120),
  destination text not null check (char_length(trim(destination)) between 1 and 120),
  details text not null check (char_length(trim(details)) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp(),
  unique (requester_id, request_key)
);

create index quote_requests_requester_idx on public.quote_requests (requester_id, created_at desc);
alter table public.quote_requests enable row level security;
revoke all on public.quote_requests from public, anon, authenticated;
grant select on public.quote_requests to authenticated;
grant insert (requester_id, request_key, service, origin, destination, details) on public.quote_requests to authenticated;
create policy quote_requests_read on public.quote_requests for select to authenticated
  using (requester_id = (select auth.uid()) or (select public.ogex_is_staff()));
create policy quote_requests_create on public.quote_requests for insert to authenticated
  with check (requester_id = (select auth.uid()));

create function public.ogex_quote_request_contacts(p_ids uuid[])
returns table (quote_id uuid, email text)
language sql stable security definer set search_path = '' as $$
  select q.id, p.email
  from public.quote_requests q
  join public.profiles p on p.id = q.requester_id
  where (select public.ogex_is_staff()) and q.id = any(p_ids);
$$;

revoke all on function public.ogex_quote_request_contacts(uuid[]) from public, anon;
grant execute on function public.ogex_quote_request_contacts(uuid[]) to authenticated;
