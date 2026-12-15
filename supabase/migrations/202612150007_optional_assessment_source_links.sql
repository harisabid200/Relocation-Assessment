create or replace function public.save_manual_assessment(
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
      or (
        length(trim(coalesce(recommendation_item ->> 'source_url', ''))) > 0
        and (
          coalesce(recommendation_item ->> 'source_url', '') not like 'https://%'
          or length(recommendation_item ->> 'source_url') > 2000
        )
      )
      or coalesce(recommendation_item ->> 'source_checked_at', '') !~ '^\d{4}-\d{2}-\d{2}$'
      or coalesce(recommendation_item ->> 'rank', '') not in ('1', '2', '3') then
      raise exception using errcode = '22023', message = 'Each recommendation needs a country, pathway, rationale, check date, and rank; provided source links must use HTTPS.';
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
revoke all on function public.save_manual_assessment(uuid, jsonb, jsonb, text, numeric, text) from public, anon, authenticated;
grant execute on function public.save_manual_assessment(uuid, jsonb, jsonb, text, numeric, text) to authenticated;
