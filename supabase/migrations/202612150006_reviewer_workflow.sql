create table public.reviewer_assignments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  assigned_by uuid not null references public.profiles (id) on delete restrict,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create unique index reviewer_assignments_one_active_idx
  on public.reviewer_assignments (application_id) where active;
create index reviewer_assignments_reviewer_idx
  on public.reviewer_assignments (reviewer_id, active, created_at desc);

create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete restrict,
  event_type text not null check (event_type in (
    'reviewer_claimed', 'reviewer_assigned', 'reviewer_reassigned',
    'information_requested', 'customer_resubmitted', 'report_released'
  )),
  before_state jsonb not null,
  after_state jsonb not null,
  created_at timestamptz not null default now()
);
create index application_events_application_created_idx
  on public.application_events (application_id, created_at desc);

alter table public.application_events enable row level security;
revoke all on public.application_events from anon, authenticated;
grant select on public.application_events to authenticated;

create policy "Owners and assigned reviewers can read application events"
  on public.application_events for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id and (
        exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
        or exists (
          select 1 from public.reviewer_assignments ra
          where ra.application_id = a.id and ra.reviewer_id = (select auth.uid()) and ra.active
        )
      )
    )
  );

alter table public.reviewer_assignments enable row level security;
revoke all on public.reviewer_assignments from anon, authenticated;
grant select on public.reviewer_assignments to authenticated;

create policy "Reviewers see their own assignments and owners see all"
  on public.reviewer_assignments for select to authenticated
  using (
    reviewer_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
  );

create policy "Reviewers and owners can read permitted applications"
  on public.applications for select to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
    or exists (
      select 1 from public.reviewer_assignments ra
      where ra.application_id = applications.id and ra.reviewer_id = (select auth.uid()) and ra.active
    )
  );

create policy "Assigned reviewers and owners can read application documents"
  on public.documents for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id
        and (
          exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
          or exists (
            select 1 from public.reviewer_assignments ra
            where ra.application_id = a.id and ra.reviewer_id = (select auth.uid()) and ra.active
          )
        )
    )
  );

create policy "Assigned reviewers and owners can read evidence objects"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'application-evidence'
    and exists (
      select 1 from public.applications a
      where a.id::text = split_part(name, '/', 2)
        and (
          exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
          or exists (
            select 1 from public.reviewer_assignments ra
            where ra.application_id = a.id and ra.reviewer_id = (select auth.uid()) and ra.active
          )
        )
    )
  );

create policy "Assigned reviewers can read their pinned rubrics"
  on public.rubric_versions for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      join public.reviewer_assignments ra on ra.application_id = a.id and ra.active
      where a.rubric_version_id = rubric_versions.id and ra.reviewer_id = (select auth.uid())
    )
  );

create policy "Assigned reviewers can read pinned scoring criteria"
  on public.scoring_criteria for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      join public.reviewer_assignments ra on ra.application_id = a.id and ra.active
      where a.rubric_version_id = scoring_criteria.rubric_version_id and ra.reviewer_id = (select auth.uid())
    )
  );

create policy "Assigned reviewers can read pinned score thresholds"
  on public.score_thresholds for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      join public.reviewer_assignments ra on ra.application_id = a.id and ra.active
      where a.rubric_version_id = score_thresholds.rubric_version_id and ra.reviewer_id = (select auth.uid())
    )
  );

create table public.application_messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  message_type text not null check (message_type = 'information_request'),
  message text not null check (length(trim(message)) between 1 and 3000),
  created_at timestamptz not null default now()
);

alter table public.application_messages enable row level security;
revoke all on public.application_messages from anon, authenticated;
grant select on public.application_messages to authenticated;

create policy "Customers can read messages on their applications"
  on public.application_messages for select to authenticated
  using (
    exists (select 1 from public.applications a where a.id = application_id and a.customer_id = (select auth.uid()))
  );

create policy "Assigned reviewers and owners can read application messages"
  on public.application_messages for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id and (
        exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
        or exists (
          select 1 from public.reviewer_assignments ra
          where ra.application_id = a.id and ra.reviewer_id = (select auth.uid()) and ra.active
        )
      )
    )
  );

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.applications (id) on delete restrict,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  rubric_version_id uuid not null references public.rubric_versions (id) on delete restrict,
  mode text not null default 'manual' check (mode in ('manual', 'ai_assisted')),
  status text not null default 'draft' check (status in ('draft', 'released')),
  criterion_scores jsonb not null default '[]'::jsonb check (jsonb_typeof(criterion_scores) = 'array'),
  recommendations jsonb not null default '[]'::jsonb check (jsonb_typeof(recommendations) = 'array'),
  computed_score numeric(4,2) check (computed_score between 0 and 10),
  final_score numeric(4,2) check (final_score between 0 and 10),
  outcome_label text,
  overall_notes text not null default '',
  override_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  released_at timestamptz
);

create index assessments_reviewer_created_idx
  on public.assessments (reviewer_id, created_at desc);

alter table public.assessments enable row level security;
revoke all on public.assessments from anon, authenticated;
grant select on public.assessments to authenticated;

create policy "Reviewers can read assigned assessments and owners can read all"
  on public.assessments for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id and (
        exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
        or exists (
          select 1 from public.reviewer_assignments ra
          where ra.application_id = a.id and ra.reviewer_id = (select auth.uid()) and ra.active
        )
      )
    )
    or (
      status = 'released'
      and exists (select 1 from public.applications a where a.id = application_id and a.customer_id = (select auth.uid()))
    )
  );

create table public.assessment_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete restrict,
  event_type text not null check (event_type in ('assessment_saved', 'assessment_released')),
  before_state jsonb,
  after_state jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.assessment_events enable row level security;
revoke all on public.assessment_events from anon, authenticated;
grant select on public.assessment_events to authenticated;

create policy "Assigned reviewers and owners can read assessment events"
  on public.assessment_events for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id and (
        exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'business_owner')
        or exists (
          select 1 from public.reviewer_assignments ra
          where ra.application_id = a.id and ra.reviewer_id = (select auth.uid()) and ra.active
        )
      )
    )
  );

create function public.list_reviewers()
returns table (id uuid, email text, display_name text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'business_owner'
  ) then
    raise exception using errcode = '42501', message = 'Business Owner access is required.';
  end if;
  return query
    select p.id, p.email, p.display_name
    from public.profiles p
    where p.role = 'reviewer'
    order by p.display_name, p.email;
end;
$$;

create function public.get_application_customer_contact(target_application_id uuid)
returns table (display_name text, email text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
begin
  if caller_id is null or not exists (
    select 1
    from public.applications a
    where a.id = target_application_id
      and (
        exists (select 1 from public.profiles p where p.id = caller_id and p.role = 'business_owner')
        or exists (
          select 1 from public.reviewer_assignments ra
          join public.profiles p on p.id = caller_id and p.role = 'reviewer'
          where ra.application_id = a.id and ra.reviewer_id = caller_id and ra.active
        )
      )
  ) then
    raise exception using errcode = '42501', message = 'Assigned Reviewer or Business Owner access is required.';
  end if;
  return query
    select p.display_name, p.email
    from public.applications a
    join public.profiles p on p.id = a.customer_id
    where a.id = target_application_id;
end;
$$;

create function public.list_unclaimed_applications()
returns table (application_id uuid, created_at timestamptz, current_country text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'reviewer'
  ) then
    raise exception using errcode = '42501', message = 'Reviewer access is required.';
  end if;
  return query
    select a.id, a.created_at, coalesce(a.profile #>> '{personal,currentCountry}', '')
    from public.applications a
    where a.status = 'submitted'
      and not exists (
        select 1 from public.reviewer_assignments ra
        where ra.application_id = a.id and ra.active
      )
    order by a.created_at desc;
end;
$$;

create function public.claim_application(target_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
begin
  if caller_id is null or not exists (
    select 1 from public.profiles p where p.id = caller_id and p.role = 'reviewer'
  ) then
    raise exception using errcode = '42501', message = 'Reviewer access is required.';
  end if;

  perform 1 from public.applications a where a.id = target_application_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'Application not found.'; end if;

  if exists (select 1 from public.reviewer_assignments ra where ra.application_id = target_application_id and ra.active)
    or not exists (select 1 from public.applications a where a.id = target_application_id and a.status = 'submitted') then
    raise exception using errcode = '22023', message = 'This application is no longer available to claim.';
  end if;

  insert into public.reviewer_assignments (application_id, reviewer_id, assigned_by)
  values (target_application_id, caller_id, caller_id);
  update public.applications set status = 'in_review' where id = target_application_id;
  insert into public.application_events (application_id, actor_id, event_type, before_state, after_state)
  values (
    target_application_id, caller_id, 'reviewer_claimed',
    jsonb_build_object('status', 'submitted', 'reviewer_id', null),
    jsonb_build_object('status', 'in_review', 'reviewer_id', caller_id)
  );
  return target_application_id;
end;
$$;

create function public.assign_application(target_application_id uuid, target_reviewer_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  application_status text;
  next_status text;
  previous_reviewer_id uuid;
begin
  if caller_id is null or not exists (
    select 1 from public.profiles p where p.id = caller_id and p.role = 'business_owner'
  ) then
    raise exception using errcode = '42501', message = 'Business Owner access is required.';
  end if;
  if not exists (select 1 from public.profiles p where p.id = target_reviewer_id and p.role = 'reviewer') then
    raise exception using errcode = '22023', message = 'Choose an active Reviewer / Assessor account.';
  end if;

  select status into application_status from public.applications
  where id = target_application_id for update;
  if not found or application_status not in ('submitted', 'in_review', 'info_requested') then
    raise exception using errcode = '22023', message = 'Only submitted, in-review, or information-requested applications can be assigned.';
  end if;
  next_status := case when application_status = 'submitted' then 'in_review' else application_status end;

  select ra.reviewer_id into previous_reviewer_id
  from public.reviewer_assignments ra
  where ra.application_id = target_application_id and ra.active;

  update public.reviewer_assignments
    set active = false, ended_at = now()
    where application_id = target_application_id and active;
  insert into public.reviewer_assignments (application_id, reviewer_id, assigned_by)
  values (target_application_id, target_reviewer_id, caller_id);
  update public.applications set status = next_status where id = target_application_id;
  insert into public.application_events (application_id, actor_id, event_type, before_state, after_state)
  values (
    target_application_id, caller_id,
    case when previous_reviewer_id is null then 'reviewer_assigned' else 'reviewer_reassigned' end,
    jsonb_build_object('status', application_status, 'reviewer_id', previous_reviewer_id),
    jsonb_build_object('status', next_status, 'reviewer_id', target_reviewer_id)
  );
  return target_application_id;
end;
$$;

create function public.request_application_information(target_application_id uuid, request_message text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  new_message_id uuid;
begin
  if caller_id is null or not exists (
    select 1 from public.profiles p where p.id = caller_id and p.role = 'reviewer'
  ) then
    raise exception using errcode = '42501', message = 'Reviewer access is required.';
  end if;
  if length(trim(coalesce(request_message, ''))) = 0 or length(request_message) > 3000 then
    raise exception using errcode = '22023', message = 'Enter an information request between 1 and 3000 characters.';
  end if;
  perform 1 from public.applications a where a.id = target_application_id and a.status = 'in_review' for update;
  if not found then
    raise exception using errcode = '22023', message = 'Only an in-review application can be returned for information.';
  end if;
  if not exists (
    select 1 from public.reviewer_assignments ra
    where ra.application_id = target_application_id and ra.reviewer_id = caller_id and ra.active
  ) then
    raise exception using errcode = '42501', message = 'Assigned Reviewer access is required.';
  end if;

  insert into public.application_messages (application_id, reviewer_id, message_type, message)
  values (target_application_id, caller_id, 'information_request', trim(request_message))
  returning id into new_message_id;
  update public.applications set status = 'info_requested' where id = target_application_id;
  insert into public.application_events (application_id, actor_id, event_type, before_state, after_state)
  values (
    target_application_id, caller_id, 'information_requested',
    jsonb_build_object('status', 'in_review'),
    jsonb_build_object('status', 'info_requested', 'message_id', new_message_id)
  );
  return target_application_id;
end;
$$;

create function public.resubmit_requested_application(target_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_application public.applications%rowtype;
  before_reviewer_id uuid;
begin
  if caller_id is null or not exists (select 1 from public.profiles p where p.id = caller_id and p.role = 'customer') then
    raise exception using errcode = '42501', message = 'This application is not available to resubmit.';
  end if;
  select * into target_application from public.applications a
  where a.id = target_application_id and a.customer_id = caller_id and a.status = 'info_requested'
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'This application is not available to resubmit.';
  end if;
  if not exists (
    select 1 from public.reviewer_assignments ra
    where ra.application_id = target_application_id and ra.active
  ) then
    raise exception using errcode = '22023', message = 'This application has no active reviewer assignment.';
  end if;
  select ra.reviewer_id into before_reviewer_id
  from public.reviewer_assignments ra
  where ra.application_id = target_application_id and ra.active;
  update public.applications set status = 'in_review' where id = target_application_id;
  insert into public.application_events (application_id, actor_id, event_type, before_state, after_state)
  values (
    target_application_id, caller_id, 'customer_resubmitted',
    jsonb_build_object('status', 'info_requested', 'reviewer_id', before_reviewer_id),
    jsonb_build_object('status', 'in_review', 'reviewer_id', before_reviewer_id)
  );
  return target_application_id;
end;
$$;

create function public.save_manual_assessment(
  target_application_id uuid,
  criterion_score_values jsonb,
  recommendation_values jsonb,
  assessment_notes text,
  score_override numeric,
  score_override_reason text
)
returns table (assessment_id uuid, computed_score numeric, final_score numeric, outcome_label text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_application public.applications%rowtype;
  prior_assessment public.assessments%rowtype;
  new_assessment_id uuid;
  active_criterion_count integer;
  supplied_score_count integer;
  unique_score_count integer;
  supplied_recommendation_count integer;
  unique_country_count integer;
  unique_rank_count integer;
  score_item jsonb;
  recommendation_item jsonb;
  score_criterion_id uuid;
  score_value numeric;
  score_total numeric := 0;
  base_score numeric(4,2);
  resolved_score numeric(4,2);
  resolved_outcome text;
  before_snapshot jsonb;
  after_snapshot jsonb;
begin
  if caller_id is null or not exists (
    select 1 from public.profiles p where p.id = caller_id and p.role = 'reviewer'
  ) then
    raise exception using errcode = '42501', message = 'Reviewer access is required.';
  end if;

  select * into target_application from public.applications a
  where a.id = target_application_id and a.status = 'in_review' for update;
  if not found or target_application.rubric_version_id is null then
    raise exception using errcode = '22023', message = 'The application has no active pinned rubric.';
  end if;
  if not exists (
    select 1 from public.reviewer_assignments ra
    where ra.application_id = target_application_id and ra.reviewer_id = caller_id and ra.active
  ) then
    raise exception using errcode = '42501', message = 'Assigned Reviewer access is required.';
  end if;

  select count(*) into active_criterion_count from public.scoring_criteria c
  where c.rubric_version_id = target_application.rubric_version_id and c.active;
  if active_criterion_count = 0 or jsonb_typeof(criterion_score_values) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Enter scores for every active rubric criterion.';
  end if;
  select count(*), count(distinct lower(trim(value ->> 'criterion_id')))
    into supplied_score_count, unique_score_count
    from jsonb_array_elements(criterion_score_values);
  if supplied_score_count <> active_criterion_count or unique_score_count <> active_criterion_count then
    raise exception using errcode = '22023', message = 'Enter exactly one score for every active criterion.';
  end if;

  for score_item in select value from jsonb_array_elements(criterion_score_values) loop
    begin
      score_criterion_id := (score_item ->> 'criterion_id')::uuid;
      score_value := (score_item ->> 'score')::numeric;
    exception when others then
      raise exception using errcode = '22023', message = 'A criterion score is invalid.';
    end;
    if score_value is null or score_value < 0 or score_value > 10 or not exists (
      select 1 from public.scoring_criteria c
      where c.id = score_criterion_id and c.rubric_version_id = target_application.rubric_version_id and c.active
    ) then
      raise exception using errcode = '22023', message = 'Scores must be from 0 to 10 for the pinned active criteria.';
    end if;
    score_total := score_total + score_value * (
      select c.weight_percent from public.scoring_criteria c where c.id = score_criterion_id
    );
  end loop;

  if jsonb_typeof(recommendation_values) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Provide exactly three recommendations from three distinct countries.';
  end if;
  select count(*), count(distinct lower(trim(value ->> 'country'))), count(distinct (value ->> 'rank'))
    into supplied_recommendation_count, unique_country_count, unique_rank_count
  from jsonb_array_elements(recommendation_values);
  if supplied_recommendation_count <> 3 or unique_country_count <> 3 or unique_rank_count <> 3 then
    raise exception using errcode = '22023', message = 'Provide exactly three recommendations from three distinct countries.';
  end if;

  for recommendation_item in select value from jsonb_array_elements(recommendation_values) loop
    if length(trim(coalesce(recommendation_item ->> 'country', ''))) = 0
      or length(recommendation_item ->> 'country') > 120
      or length(trim(coalesce(recommendation_item ->> 'pathway', ''))) = 0
      or length(recommendation_item ->> 'pathway') > 250
      or length(trim(coalesce(recommendation_item ->> 'rationale', ''))) = 0
      or length(recommendation_item ->> 'rationale') > 3000
      or coalesce(recommendation_item ->> 'source_url', '') not like 'https://%'
      or length(recommendation_item ->> 'source_url') > 2000
      or coalesce(recommendation_item ->> 'source_checked_at', '') !~ '^\d{4}-\d{2}-\d{2}$'
      or coalesce(recommendation_item ->> 'rank', '') not in ('1', '2', '3') then
      raise exception using errcode = '22023', message = 'Each recommendation needs a country, pathway, rationale, HTTPS source, check date, and rank.';
    end if;
  end loop;

  if length(coalesce(assessment_notes, '')) > 8000 then
    raise exception using errcode = '22023', message = 'Assessment notes must be 8000 characters or fewer.';
  end if;

  base_score := round(score_total / 100, 2);
  if score_override is not null and (score_override < 0 or score_override > 10 or length(trim(coalesce(score_override_reason, ''))) = 0 or length(score_override_reason) > 2000) then
    raise exception using errcode = '22023', message = 'A score override from 0 to 10 requires a justification.';
  end if;
  if score_override is null and length(trim(coalesce(score_override_reason, ''))) > 0 then
    raise exception using errcode = '22023', message = 'Enter an override score with its justification.';
  end if;
  resolved_score := coalesce(score_override, base_score);

  select t.outcome_label into resolved_outcome from public.score_thresholds t
  where t.rubric_version_id = target_application.rubric_version_id and t.minimum_score <= resolved_score
  order by t.minimum_score desc limit 1;
  if resolved_outcome is null then
    raise exception using errcode = '22023', message = 'No outcome threshold matches this score.';
  end if;

  select * into prior_assessment from public.assessments a where a.application_id = target_application_id;
  if found and prior_assessment.status = 'released' then
    raise exception using errcode = '22023', message = 'A released assessment cannot be edited.';
  end if;
  if found then before_snapshot := to_jsonb(prior_assessment); end if;

  insert into public.assessments (
    application_id, reviewer_id, rubric_version_id, mode, status, criterion_scores,
    recommendations, computed_score, final_score, outcome_label, overall_notes, override_reason, updated_at
  ) values (
    target_application_id, caller_id, target_application.rubric_version_id, 'manual', 'draft',
    criterion_score_values, recommendation_values, base_score, resolved_score,
    resolved_outcome, coalesce(assessment_notes, ''), score_override_reason, now()
  )
  on conflict (application_id) do update set
    reviewer_id = excluded.reviewer_id,
    rubric_version_id = excluded.rubric_version_id,
    mode = 'manual',
    status = 'draft',
    criterion_scores = excluded.criterion_scores,
    recommendations = excluded.recommendations,
    computed_score = excluded.computed_score,
    final_score = excluded.final_score,
    outcome_label = excluded.outcome_label,
    overall_notes = excluded.overall_notes,
    override_reason = excluded.override_reason,
    updated_at = now(),
    released_at = null
  returning id into new_assessment_id;

  select to_jsonb(a) into after_snapshot from public.assessments a where a.id = new_assessment_id;
  insert into public.assessment_events (application_id, actor_id, event_type, before_state, after_state)
  values (target_application_id, caller_id, 'assessment_saved', before_snapshot, after_snapshot);

  return query select new_assessment_id, base_score, resolved_score, resolved_outcome;
end;
$$;

create function public.release_manual_assessment(target_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  current_assessment public.assessments%rowtype;
  before_snapshot jsonb;
  after_snapshot jsonb;
begin
  if caller_id is null or not exists (
    select 1 from public.profiles p where p.id = caller_id and p.role = 'reviewer'
  ) then
    raise exception using errcode = '42501', message = 'Reviewer access is required.';
  end if;
  perform 1 from public.applications a where a.id = target_application_id and a.status = 'in_review' for update;
  if not found then
    raise exception using errcode = '22023', message = 'The application is not in review.';
  end if;
  if not exists (
    select 1 from public.reviewer_assignments ra
    where ra.application_id = target_application_id and ra.reviewer_id = caller_id and ra.active
  ) then
    raise exception using errcode = '42501', message = 'Assigned Reviewer access is required.';
  end if;

  select * into current_assessment from public.assessments a
  where a.application_id = target_application_id for update;
  if not found or current_assessment.status <> 'draft' or current_assessment.final_score is null then
    raise exception using errcode = '22023', message = 'Save a complete manual assessment before releasing it.';
  end if;
  before_snapshot := to_jsonb(current_assessment);
  update public.assessments set status = 'released', released_at = now(), updated_at = now()
    where id = current_assessment.id;
  update public.applications set status = 'completed' where id = target_application_id;
  insert into public.application_events (application_id, actor_id, event_type, before_state, after_state)
  values (
    target_application_id, caller_id, 'report_released',
    jsonb_build_object('status', 'in_review'),
    jsonb_build_object('status', 'completed', 'assessment_id', current_assessment.id)
  );
  select to_jsonb(a) into after_snapshot from public.assessments a where a.id = current_assessment.id;
  insert into public.assessment_events (application_id, actor_id, event_type, before_state, after_state)
  values (target_application_id, caller_id, 'assessment_released', before_snapshot, after_snapshot);
  return current_assessment.id;
end;
$$;

revoke all on function public.list_reviewers() from public, anon, authenticated;
grant execute on function public.list_reviewers() to authenticated;
revoke all on function public.get_application_customer_contact(uuid) from public, anon, authenticated;
grant execute on function public.get_application_customer_contact(uuid) to authenticated;
revoke all on function public.list_unclaimed_applications() from public, anon, authenticated;
grant execute on function public.list_unclaimed_applications() to authenticated;
revoke all on function public.claim_application(uuid) from public, anon, authenticated;
grant execute on function public.claim_application(uuid) to authenticated;
revoke all on function public.assign_application(uuid, uuid) from public, anon, authenticated;
grant execute on function public.assign_application(uuid, uuid) to authenticated;
revoke all on function public.request_application_information(uuid, text) from public, anon, authenticated;
grant execute on function public.request_application_information(uuid, text) to authenticated;
revoke all on function public.resubmit_requested_application(uuid) from public, anon, authenticated;
grant execute on function public.resubmit_requested_application(uuid) to authenticated;
revoke all on function public.save_manual_assessment(uuid, jsonb, jsonb, text, numeric, text) from public, anon, authenticated;
grant execute on function public.save_manual_assessment(uuid, jsonb, jsonb, text, numeric, text) to authenticated;
revoke all on function public.release_manual_assessment(uuid) from public, anon, authenticated;
grant execute on function public.release_manual_assessment(uuid) to authenticated;
