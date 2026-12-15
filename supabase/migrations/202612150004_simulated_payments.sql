create table public.payment_simulations (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.applications (id) on delete restrict,
  amount_pkr integer not null default 5000 check (amount_pkr = 5000),
  currency text not null default 'PKR' check (currency = 'PKR'),
  status text not null default 'simulated_paid' check (status = 'simulated_paid'),
  is_simulation boolean not null default true check (is_simulation),
  actor_id uuid not null references public.profiles (id) on delete restrict,
  paid_at timestamptz not null default now()
);

alter table public.payment_simulations enable row level security;
revoke all on public.payment_simulations from anon, authenticated;
grant select on public.payment_simulations to authenticated;

create policy "Customers can view their own payment simulations"
  on public.payment_simulations for select
  to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id and a.customer_id = (select auth.uid())
    )
  );

create function public.simulate_assessment_payment(target_application_id uuid)
returns public.payment_simulations
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_application public.applications%rowtype;
  recorded_payment public.payment_simulations%rowtype;
begin
  if caller_id is null then
    raise exception using errcode = '42501', message = 'Sign in to continue.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = caller_id and p.role = 'customer'
  ) then
    raise exception using errcode = '42501', message = 'Customer access is required.';
  end if;

  select * into target_application
  from public.applications a
  where a.id = target_application_id and a.customer_id = caller_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Application not found.';
  end if;

  select * into recorded_payment
  from public.payment_simulations p
  where p.application_id = target_application_id;

  if found then
    return recorded_payment;
  end if;

  if target_application.status <> 'draft' then
    raise exception using errcode = '22023', message = 'This application is not ready for payment.';
  end if;

  insert into public.payment_simulations (application_id, amount_pkr, currency, status, is_simulation, actor_id)
  values (target_application_id, 5000, 'PKR', 'simulated_paid', true, caller_id)
  returning * into recorded_payment;

  update public.applications
  set status = 'submitted'
  where id = target_application_id;

  return recorded_payment;
end;
$$;

revoke all on function public.simulate_assessment_payment(uuid) from public, anon, authenticated;
grant execute on function public.simulate_assessment_payment(uuid) to authenticated;
