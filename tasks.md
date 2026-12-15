# Tasks and AI-DLC Units

**Status:** Construction units 1 and 2 implementation are complete; unit 3 (customer applications and evidence) is in progress. Profile drafts are implemented; upload policy remains pending owner confirmation.

The supplied `tasks.md` contains a suggested six-week sprint sequence for a 4–5 person team. Treat the durations and role assignments as planning examples until the team confirms them. Work one small unit at a time; obtain owner validation at the Inception gate and review the outcome of each unit before starting the next.

## Inception — define and approve

- [x] Import product intent, requirements, roles, workflows, and acceptance criteria from the reference Markdown set.
- [x] Adapt architecture notes to the owner-specified Supabase backend.
- [x] Record AI document checks and pathway exploration as a required product capability, with unresolved provider/source decisions called out.
- [x] Confirm all countries are in scope and top-three recommendations must come from three distinct countries.
- [x] Confirm official sources are required for customer-facing pathway recommendations.
- [x] Confirm payment is simulated only; no gateway or real charge is required.
- [x] Confirm simulated payment fee is PKR 5,000.
- [x] Confirm customer profile captures exact age.
- [x] Confirm both AI-assisted and manual assessment modes; provider must be replaceable behind an API boundary.
- [x] Confirm React + TypeScript, Swiss anchor, white/deep-blue palette, and visible grid motif.
- [x] Select DeepSeek for the prototype with an API adapter that supports later provider replacement.
- [ ] Define accepted official government source types, global coverage/freshness tracking, and behavior for unsupported countries/pathways.
- [ ] Review DeepSeek data processing/retention/location/consent before any real customer data; use synthetic data until approved.
- [ ] Confirm hosting/deployment target and document extraction approach.
- [ ] Confirm file limits/scanning, privacy/retention, and operational targets.
- [ ] Owner/team review and approve `intent.md`, `specs.md`, and `design.md` before construction.

## Construction — proposed units (one at a time)

1. [x] **Foundation and Supabase setup:** application shell, environment configuration, initial profile/role migration, local setup instructions. Production build completed; no behavioral tests run.
2. [x] **Identity and access implementation:** customer signup/login/password reset, owner invitations through an Edge Function, fixed-role provisioning, profile RLS, and role-gated routes. Live Supabase configuration and behavioral/security checks remain pending.
3. [ ] **Customer applications and evidence:** multi-step draft submission, selected structured profile fields, private uploads, own-application list, status tracking. Multi-application profile drafts and exact age are implemented; document uploads await owner confirmation of file policy.
4. [ ] **Simulated payment:** fixed-fee action with no provider integration or real charge; label the flow as a demo simulation.
5. [ ] **Rubric and scoring:** owner-managed rubric versions/criteria/thresholds, pinned versions, deterministic score calculation.
6. [ ] **Reviewer workflow:** queue, detail/evidence access, score review/override reason, request-info and resubmission, report release, audit trail.
7. [ ] **AI document and pathway agent:** extraction/check findings, official-source pathway search across countries with references/coverage notes, provider adapter, reviewer-visible draft and human approval controls.
8. [ ] **Role dashboards:** customer, reviewer, and Business Owner views and accurate aggregate KPIs.
9. [ ] **Hardening and release preparation:** regression against approved acceptance criteria, security review, staging verification, and completed release checklist.

**Post-development test data:** After the relevant upload and assessment flows are implemented, generate a small, clearly synthetic test pack for exercising document checks and pathway matching. Include a coherent profile, a missing-evidence case, and a case with conflicting profile/document details. Mark every generated artifact `SAMPLE / NOT OFFICIAL`; use fictional data and no real identities, official logos, or government-issued document templates. Record the files and scenarios in `test-results.md`. These fixtures are for test environments only.

The owner may reorder units after architecture approval. Do not begin a dependent unit while its open decisions remain unresolved.

## Operations

- [ ] Confirm environments, secrets, access policies, backups, monitoring, incident/support ownership, and rollback approach.
- [ ] Execute the release checklist and record actual verification results.
- [ ] Obtain Business Owner/product sign-off before production release.
