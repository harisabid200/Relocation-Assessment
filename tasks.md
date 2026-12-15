# Tasks and AI-DLC Units

**Status:** Construction units 1–6 implementation is complete; unit 7 (AI document and pathway agent) is next. Supabase migrations, RPC, and live RLS behavior still need environment verification.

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
- [x] Confirm criterion scores and weighted final score use a 0–10 scale, active weights total 100%, and outcome thresholds are Business Owner-configurable.
- [x] Confirm both AI-assisted and manual assessment modes; provider must be replaceable behind an API boundary.
- [x] Confirm React + TypeScript, Swiss anchor, white/deep-blue palette, and visible grid motif.
- [x] Select DeepSeek for the prototype with an API adapter that supports later provider replacement.
- [ ] Define accepted official government source types, global coverage/freshness tracking, and behavior for unsupported countries/pathways.
- [ ] Review DeepSeek data processing/retention/location/consent before any real customer data; use synthetic data until approved.
- [ ] Confirm hosting/deployment target and document extraction approach.
- [x] Confirm evidence checklist categories, PDF/JPG/PNG formats, and 10 MB per-file limit; uploaded files stay unscanned until a scanner is configured.
- [ ] Select/configure malware scanner before enabling AI analysis of arbitrary customer uploads or production evidence use; confirm privacy/retention and operational targets. Scanner deployment is deferred for the current synthetic-only prototype; account signup does not make uploaded files safe.
- [ ] Owner/team review and approve `intent.md`, `specs.md`, and `design.md` before construction.

## Construction — proposed units (one at a time)

1. [x] **Foundation and Supabase setup:** application shell, environment configuration, initial profile/role migration, local setup instructions. Production build completed; no behavioral tests run.
2. [x] **Identity and access implementation:** customer signup/login/password reset, owner invitations through an Edge Function, fixed-role provisioning, profile RLS, and role-gated routes. Live Supabase configuration and behavioral/security checks remain pending.
3. [x] **Customer applications and evidence implementation:** multi-step profile drafts with exact age, profile-relevant private file uploads, own-application list, and status tracking. Supabase migration/RLS verification remains pending.
4. [x] **Simulated payment implementation:** fixed PKR 5,000 action via an idempotent database function; customer UI labels it as a demo simulation. Live RPC/RLS checks remain pending.
5. [x] **Rubric and scoring implementation:** Business Owner-managed versioned criteria and outcome thresholds; 0–10 weighted calculation; 100% active weight validation; application rubric pinning. Live Supabase migration/RLS checks remain pending.
6. [x] **Reviewer workflow:** shared claim queue, owner assignment/reassignment, detail/evidence access, manual rubric scores and justified override, information requests and customer resubmission, report release, audit trail. Frontend build passes; live Supabase migration/RPC/RLS behavior remains unverified.
7. [ ] **AI document and pathway agent:** extraction/check findings, official-source pathway search across countries with references/coverage notes, provider adapter, reviewer-visible draft and human approval controls.
8. [ ] **Role dashboards:** customer, reviewer, and Business Owner views and accurate aggregate KPIs.
9. [ ] **Hardening and release preparation:** regression against approved acceptance criteria, security review, staging verification, and completed release checklist.

**Synthetic team test data:** A fictional upload-ready pack is available under `output/pdf/synthetic-test-pack/` and as `output/pdf/synthetic-test-pack.zip`. It includes a coherent profile, a missing-evidence case, and a case with conflicting profile/document details. Every PDF is marked `SAMPLE / NOT OFFICIAL`; it uses no real identities, official logos, or government-issued document templates. These fixtures are for test environments only. Exercise the cases after the relevant upload and AI assessment flows are implemented.

The owner may reorder units after architecture approval. Do not begin a dependent unit while its open decisions remain unresolved.

## Operations

- [ ] Confirm environments, secrets, access policies, backups, monitoring, incident/support ownership, and rollback approach.
- [ ] Execute the release checklist and record actual verification results.
- [ ] Obtain Business Owner/product sign-off before production release.
