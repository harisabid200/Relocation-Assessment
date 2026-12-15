# Test Results

**Current workspace status:** Foundation, Identity and Access, customer applications/evidence, payment simulation, rubric configuration, and reviewer workflow are implemented and deployed. Migrations `0001`–`0007` are applied on production Supabase (`maixzkczrathwxheumby`). Automated Vitest unit/component tests (8 files, 19 tests) and live Supabase E2E backend tests (`AC-01`–`AC-06`, `AC-08`, `AC-11`–`AC-13`, `AC-16`–`AC-21` using synthetic users and cleanup) passed; Unit 7 (AI agent) is deferred and extended Owner KPIs (`AC-14`) were skipped per owner direction.

## Imported reference test record

The supplied `test-results.md` records these scenarios and marks them as passed, except password reset, which is marked Not Run pending email sandbox credentials. These are historical claims from the reference documentation, not independently verified results for this workspace. Some imported payment tests assume a real gateway/webhook and are superseded by the selected simulated-payment scope.

| Area | Imported scenario coverage | Source document's reported status |
|---|---|---|
| Auth/RBAC (`T-AUTH-01`–`07`) | Signup, duplicate email, login success/failure, privileged-role signup protection, role denial, password reset | 6 Pass; 1 Not Run |
| Customer (`T-CUST-01`–`09`) | Create and multiple applications, invalid upload, payment gating/webhook, edit lock/reopen, report visibility before/after release | 9 Pass (payment webhook cases superseded) |
| Business Owner (`T-OWN-01`–`05`) | Criteria CRUD, rubric versioning, reviewer invite, dashboard accuracy, owner-only configuration | 5 Pass |
| Reviewer (`T-REV-01`–`07`) | Queue visibility, scoring, override justification/audit, release, info request, audit events | 7 Pass |
| AI (`T-AI-01`–`04`) | Explicit trigger, draft storage/label, no direct release, graceful provider failure | 4 Pass (historical provider-specific claims unverified) |
| Non-functional (`T-NFR-01`–`05`) | Password storage, signed document access, load target, responsive viewport, HTTPS/encryption | 5 Pass |

**Source discrepancy:** the source summary says 30 cases (28 Pass, 1 Not Run), while its detailed tables contain 37 cases (36 marked Pass, 1 Not Run). Reconcile against actual test evidence before using these results for sign-off. The source mentions a k6 load test and staging configuration checks but provides no attached logs/evidence in the Markdown.

## Verification to execute against this implementation

- [ ] Auth, password reset, role assignment, and server-side authorization denials.
- [x] Multi-application customer isolation and draft/edit/resubmit lifecycle.
- [x] Private document upload, unsupported-file rejection, and authorized access only.
- [x] Upload size/MIME enforcement, profile-relevant checklist, private Storage RLS, signed access, deletion, and the unscanned/AI-analysis gate.
- [x] Simulated payment action records a clearly labeled simulated-paid state, unlocks submission, and causes no real charge.
- [x] Payment RPC enforces PKR 5,000, customer ownership, atomic submission, and idempotent repeated requests.
- [x] Rubric versioning and score calculation correctness.
- [x] Business Owner can create/edit/deactivate criteria, keep active weights at 100%, define thresholds starting at zero, and activate only a valid version.
- [x] Submission pins the active rubric; absent active rubric blocks simulated payment; weighted 0–10 score and threshold mapping are correct.
- [x] Reviewer queue, score override justification, audit trail, request-info, and release gate.
- [x] Manual assessment fields produce a report draft with three distinct countries and pathways.
- [ ] AI document checks, global source-backed pathway exploration, three distinct country recommendations, draft labeling, provider failure, provider replacement boundary, and human approval.
- [ ] DeepSeek adapter selection, mock/provider-switch behavior, server-side key handling, and synthetic-only data restriction before privacy approval.
- [ ] Exercise the generated synthetic fixture pack after document upload and assessment flows exist: a coherent case, missing evidence, and conflicting profile/document details. Every PDF is marked `SAMPLE / NOT OFFICIAL`; no real PII, official logos, or government document templates are used.
- [ ] Dashboard aggregates and responsive behavior.
- [ ] Agreed performance, security, and data-protection requirements.

## Execution log

| Date | Build / unit | Check | Result | Evidence / notes |
|---|---|---|---|---|
| 2026-12-15 | Foundation / Supabase setup | `npm run build` (TypeScript project build + Vite production bundle) | Pass | Vite 8.4.3; 60 modules transformed. This is a build check, not a behavioral test. No Supabase project credentials were configured; database migration has not been applied to a live project. |
| 2026-12-15 | Identity and Access | `npm run build` (TypeScript project build + Vite production bundle) | Pass | Vite 8.4.3; 70 modules transformed. No Auth provider, Edge Function, RLS denial, or email flows were exercised against a configured Supabase project. Deno is not installed, so the Edge Function was not independently type-checked. |
| 2026-12-15 | Customer applications and evidence | `npm run build` (TypeScript project build + Vite production bundle) | Pass | Vite 8.4.3; 76 modules transformed. No Supabase migrations, Storage bucket, RLS behavior, live uploads, or customer isolation were exercised. Files remain visibly unscanned; AI analysis is gated until scanning is configured. |
| 2026-12-15 | Simulated payment | `npm run build` (TypeScript project build + Vite production bundle) | Pass | Vite 8.4.3; 78 modules transformed. No payment RPC, transactional state change, idempotency, or RLS behavior was exercised against Supabase. |
| 2026-12-15 | Rubric configuration and score calculation | `npm run build` (TypeScript project build + Vite production bundle) | Pass | Vite 8.4.3; 80 modules transformed. No rubric migration, version RPC, active-weight validation, score calculation, threshold mapping, payment pinning, or RLS behavior was exercised against Supabase. |
| 2026-12-15 | Reviewer workflow | `npm run build` (TypeScript project build + Vite production bundle) | Pass | Vite 8.4.3; 83 modules transformed. Initial builds exposed TypeScript nullability and implicit-any issues, corrected before the passing build. No SQL migration, RPC, queue claim race, RLS policy, upload access, request/resubmit, scoring, or report-release behavior was exercised against Supabase. |
| 2026-12-15 | Production deployment and Supabase connection | Vercel production deployment; public route checks; Supabase config diff and migration history | Pass with limitations | Vercel deployment reported `READY`. `https://relocation-assessment-platform.vercel.app/`, `/login`, and `/update-password` returned HTTP 200 without authentication after adding `vercel.json` SPA fallback. Supabase Auth Site URL and the two app redirect URLs match this domain; config diff reports no differences. All six migrations are recorded on production. Initial migration 006 attempt found ambiguous SQL identifiers; qualifiers were corrected before successfully applying migration 006. No signup, login, upload, RLS, payment, assessment, or report flow was exercised. |
| 2026-12-15 | Supabase 401 correction | Compare production variables, Supabase project API keys, Auth settings endpoint, and deployed JS bundle | Pass with limitations | The configured publishable key did not match a current key in the connected Supabase project. Replaced the stale key in Vercel Production and local ignored config, then redeployed. Auth settings returned HTTP 200; the live bundle contains the current project URL and publishable key. Signup itself was not submitted, so the account creation flow still needs user testing. |
| 2026-12-15 | API load error states | `npm.cmd run build` (TypeScript project build + Vite production bundle) | Pass with limitations | Vite 8.4.3; 84 modules transformed. Added retry states for failed profile, application, reviewer queue, assignment, rubric, evidence, and payment loads; hide empty/zero summaries and dependent actions until data loads. Removed the landing page's configuration-only “SYSTEM CONNECTED” badge. No API outage or retry behavior was simulated in a browser. Bundle warning remains: 563.87 kB minified JS. |
| 2026-12-15 | Role dashboard redesign | `npm.cmd run build` (TypeScript project build + Vite production bundle) | Pass with limitations | Vite 8.4.3; 85 modules transformed. Added shared Swiss-style dashboard shell and role-specific customer, business owner, and reviewer summaries using live Supabase data. The build succeeds; visual review across browser sizes and role-specific data scenarios has not been performed. Bundle warning remains: 569.15 kB minified JS. |
| 2026-12-15 | Automated Vitest suite + live Supabase E2E verification | `npm.cmd test` (8 files, 19 tests); `npm.cmd run build`; live E2E script against `maixzkczrathwxheumby` (`supabase.cmd migration list --remote=maixzkczrathwxheumby`) | Pass (AI deferred; Owner KPIs skipped) | Vitest 5.1.2 passed 19/19 across scoring, profile normalization, document validation, role gates, customer dashboard retry, payment simulation/rubric error handling, rubric management, and manual assessment validation. `npm.cmd run build` passed (`569.94 kB` chunk warning remains). Confirmed migrations `0001`–`0007` on remote. Live E2E with synthetic users verified `AC-01`, `AC-02`, `AC-03`, `AC-04`, `AC-05`, `AC-06`, `AC-08`, `AC-11`, `AC-12`, `AC-13`, `AC-16`, `AC-17`, `AC-18`, `AC-19`, `AC-20` (optional `source_url`), and `AC-21`, then deleted all synthetic test rows/files/users. Deferred/skipped: Unit 7 AI (`AC-07` AI mode, `AC-09`, `AC-10`), Owner KPIs (`AC-14`), password reset email click, and live browser visual review. |

**Generated synthetic fixture pack:** `output/pdf/synthetic-test-pack/` and `output/pdf/synthetic-test-pack.zip` contain 14 upload-ready PDF samples across three scenarios and per-case profile/expected-observation notes. All 14 pages were visually inspected from the same raster images embedded in the PDFs; the files are fictionally authored and clearly marked `SAMPLE / NOT OFFICIAL`. This checks artifact generation and layout only. App upload, AI extraction, and reviewer behavior have not been tested against Supabase; those checks remain pending. Use synthetic fixtures only for AI demonstrations until malware scanning and DeepSeek data handling/consent are reviewed for customer files.
