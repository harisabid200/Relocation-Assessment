create table public.rubric_versions (
  id uuid primary key default gen_random_uuid(),
  version_number integer not null unique check (version_number > 0),
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  activated_at timestamptz
);

create unique index rubric_versions_one_active_idx
  on public.rubric_versions (status) where status = 'active';
create unique index rubric_versions_one_draft_idx
  on public.rubric_versions (status) where status = 'draft';

create table public.scoring_criteria (
  id uuid primary key default gen_random_uuid(),
  rubric_version_id uuid not null references public.rubric_versions (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null default '',
  weight_percent numeric(5,2) not null check (weight_percent > 0 and weight_percent <= 100),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (rubric_version_id, name)
);

create table public.score_thresholds (
  id uuid primary key default gen_random_uuid(),
  rubric_version_id uuid not null references public.rubric_versions (id) on delete cascade,
  outcome_label text not null check (length(trim(outcome_label)) between 1 and 80),
  minimum_score numeric(4,2) not null check (minimum_score >= 0 and minimum_score <= 10),
  created_at timestamptz not null default now(),
  unique (rubric_version_id, outcome_label),
  unique (rubric_version_id, minimum_score)
);

alter table public.rubric_versions enable row level security;
alter table public.scoring_criteria enable row level security;
alter table public.score_thresholds enable row level security;

revoke all on public.rubric_versions, public.scoring_criteria, public.score_thresholds from anon, authenticated;
grant select on public.rubric_versions to authenticated;
grant select, insert, update, delete on public.scoring_criteria, public.score_thresholds to authenticated;

create policy "Business owners can view rubric versions"
  on public.rubric_versions for select to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
  );

create policy "Business owners can view rubric criteria"
  on public.scoring_criteria for select to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
  );

create policy "Business owners can edit draft criteria"
  on public.scoring_criteria for all to authenticated
  using (
    exists (
      select 1 from public.rubric_versions v
      join public.profiles p on p.id = (select auth.uid())
      where v.id = rubric_version_id and v.status = 'draft' and p.role = 'business_owner'
    )
  )
  with check (
    exists (
      select 1 from public.rubric_versions v
      join public.profiles p on p.id = (select auth.uid())
      where v.id = rubric_version_id and v.status = 'draft' and p.role = 'business_owner'
    )
  );

create policy "Business owners can view score thresholds"
  on public.score_thresholds for select to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
  );

create policy "Business owners can edit draft thresholds"
  on public.score_thresholds for all to authenticated
  using (
    exists (
      select 1 from public.rubric_versions v
      join public.profiles p on p.id = (select auth.uid())
      where v.id = rubric_version_id and v.status = 'draft' and p.role = 'business_owner'
    )
  )
  with check (
    exists (
      select 1 from public.rubric_versions v
      join public.profiles p on p.id = (select auth.uid())
      where v.id = rubric_version_id and v.status = 'draft' and p.role = 'business_owner'
    )
  );

create function public.create_rubric_draft()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  existing_draft uuid;
  active_version uuid;
  new_version uuid;
  next_number integer;
begin
  if caller_id is null or not exists (
    select 1 from public.profiles p where p.id = caller_id and p.role = 'business_owner'
  ) then
    raise exception using errcode = '42501', message = 'Business Owner access is required.';
  end if;

  perform pg_advisory_xact_lock(617204, 1);

  select id into existing_draft from public.rubric_versions where status = 'draft';
  if existing_draft is not null then return existing_draft; end if;

  select id into active_version from public.rubric_versions where status = 'active';
  select coalesce(max(version_number), 0) + 1 into next_number from public.rubric_versions;

  insert into public.rubric_versions (version_number, status, created_by)
  values (next_number, 'draft', caller_id)
  returning id into new_version;

  if active_version is not null then
    insert into public.scoring_criteria (rubric_version_id, name, description, weight_percent, active)
    select new_version, name, description, weight_percent, active
    from public.scoring_criteria where rubric_version_id = active_version;

    insert into public.score_thresholds (rubric_version_id, outcome_label, minimum_score)
    select new_version, outcome_label, minimum_score
    from public.score_thresholds where rubric_version_id = active_version;
  end if;

  return new_version;
end;
$$;

create function public.activate_rubric(target_version_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  total_weight numeric(7,2);
  active_criteria integer;
  first_threshold numeric(4,2);
begin
  if caller_id is null or not exists (
    select 1 from public.profiles p where p.id = caller_id and p.role = 'business_owner'
  ) then
    raise exception using errcode = '42501', message = 'Business Owner access is required.';
  end if;

  perform pg_advisory_xact_lock(617204, 1);

  if not exists (
    select 1 from public.rubric_versions v where v.id = target_version_id and v.status = 'draft'
  ) then
    raise exception using errcode = '22023', message = 'Choose a draft rubric to activate.';
  end if;

  select count(*), coalesce(sum(weight_percent), 0)
    into active_criteria, total_weight
  from public.scoring_criteria
  where rubric_version_id = target_version_id and active;
  if active_criteria = 0 or total_weight <> 100 then
    raise exception using errcode = '22023', message = 'Active criterion weights must total 100%.';
  end if;

  select minimum_score into first_threshold
  from public.score_thresholds
  where rubric_version_id = target_version_id
  order by minimum_score asc
  limit 1;
  if first_threshold is distinct from 0 then
    raise exception using errcode = '22023', message = 'Add an outcome threshold starting at score 0.';
  end if;

  update public.rubric_versions set status = 'archived'
  where status = 'active';
  update public.rubric_versions
    set status = 'active', activated_at = now()
    where id = target_version_id;
end;
$$;

revoke all on function public.create_rubric_draft() from public, anon, authenticated;
grant execute on function public.create_rubric_draft() to authenticated;
revoke all on function public.activate_rubric(uuid) from public, anon, authenticated;
grant execute on function public.activate_rubric(uuid) to authenticated;

alter table public.applications
  add column rubric_version_id uuid references public.rubric_versions (id) on delete restrict;

create or replace function public.simulate_assessment_payment(target_application_id uuid)
returns public.payment_simulations
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_application public.applications%rowtype;
  recorded_payment public.payment_simulations%rowtype;
  active_rubric uuid;
begin
  if caller_id is null or not exists (
    select 1 from public.profiles p where p.id = caller_id and p.role = 'customer'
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
  from public.payment_simulations p where p.application_id = target_application_id;
  if found then return recorded_payment; end if;

  if target_application.status <> 'draft' then
    raise exception using errcode = '22023', message = 'This application is not ready for payment.';
  end if;

  select id into active_rubric from public.rubric_versions where status = 'active';
  if active_rubric is null then
    raise exception using errcode = '22023', message = 'The assessment rubric is not configured yet.';
  end if;

  insert into public.payment_simulations (application_id, amount_pkr, currency, status, is_simulation, actor_id)
  values (target_application_id, 5000, 'PKR', 'simulated_paid', true, caller_id)
  returning * into recorded_payment;

  update public.applications
  set status = 'submitted', rubric_version_id = active_rubric
  where id = target_application_id;

  return recorded_payment;
end;
$$;

revoke all on function public.simulate_assessment_payment(uuid) from public, anon, authenticated;
grant execute on function public.simulate_assessment_payment(uuid) to authenticated;
