create table public.applications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'in_review', 'info_requested', 'completed')),
  profile jsonb not null default '{}'::jsonb
    check (jsonb_typeof(profile) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index applications_customer_created_idx
  on public.applications (customer_id, created_at desc);

alter table public.applications enable row level security;
revoke all on public.applications from anon, authenticated;
grant select on public.applications to authenticated;
grant insert (customer_id, profile) on public.applications to authenticated;
grant update (profile) on public.applications to authenticated;

create policy "Customers can read their applications"
  on public.applications for select
  to authenticated
  using (customer_id = (select auth.uid()));

create policy "Customers can create their own drafts"
  on public.applications for insert
  to authenticated
  with check (
    customer_id = (select auth.uid())
    and status = 'draft'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'customer'
    )
  );

create policy "Customers can edit their own editable drafts"
  on public.applications for update
  to authenticated
  using (
    customer_id = (select auth.uid())
    and status in ('draft', 'info_requested')
  )
  with check (
    customer_id = (select auth.uid())
    and status in ('draft', 'info_requested')
  );

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();
