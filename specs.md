# Software Requirements Specification (SRS) — Waypoint Relocation Assessment

## Document Control

| Field | Value |
|---|---|
| **Product** | Waypoint — Relocation Assessment Platform |
| **Version** | `0.1.0` |
| **Status** | Construction Units 1–6 and Role Dashboards implemented & deployed; Unit 7 (AI agent) deferred pending malware scanner & DeepSeek data-handling sign-off; extended Owner KPIs (`AC-14`) skipped for current prototype |
| **Repository** | `https://github.com/harisabid200/Relocation-Assessment.git` |
| **Production URL** | `https://relocation-assessment-platform.vercel.app` |
| **Backend** | Supabase (Auth, PostgreSQL `202612150001`–`202612150007`, Private Storage, `invite-user` Edge Function) |
| **Related Artifacts** | [intent.md](intent.md), [design.md](design.md), [GLOSSARY.md](GLOSSARY.md), [ADR 0001](docs/adr/0001-global-official-pathway-research.md), [test-results.md](test-results.md), [release-checklist.md](release-checklist.md) |
| **Exported PDFs** | [SRS.pdf](output/pdf/SRS.pdf), [BRD.pdf](output/pdf/BRD.pdf), [FRD.pdf](output/pdf/FRD.pdf), [Acceptance-Criteria.pdf](output/pdf/Acceptance-Criteria.pdf) |

### Recorded Owner Decisions & Deferrals

- **Approved scope:** All-country pathway discovery with official government sources for customer-facing recommendations, three distinct destination countries per report, fixed-fee simulated payment of **PKR 5,000**, dual AI-assisted and manual assessment modes, React + TypeScript SPA, Swiss white (`#FFFFFF`) / Yves Klein Blue (`#002FA7`) grid design, DeepSeek as the prototype AI provider behind a replaceable adapter, and GitHub repository `harisabid200/Relocation-Assessment`.
- **Deferred / prototype guardrails:** Malware-scanner deployment is deferred for the current prototype; synthetic test fixtures (`output/pdf/synthetic-test-pack/`, marked `SAMPLE / NOT OFFICIAL`) are approved for team demonstrations only. Arbitrary customer uploads must remain outside AI document analysis (`not_scanned` gate) until scanning and DeepSeek data handling/consent are formally reviewed. Unit 7 (AI workflow) is deferred and extended Owner KPIs (`AC-14`) are skipped for the current prototype pass per owner decision.

---

## 1. Business Requirements Document (BRD)

### 1.1 Problem and business need

Customers need a consistent, explainable assessment of relocation options based on their circumstances and supporting evidence. Manual consulting alone is slow and difficult to scale or audit. Reviewers need a single workspace to inspect submissions, score applications against a clear rubric, request clarifications, and verify recommendations; the Business Owner needs configurable rubric scoring, team access control, and visibility into workload and outcomes.

### 1.2 Business goals

1. Provide a paid, guided assessment service that recommends three relocation pathways across three distinct destination countries for a customer's profile.
2. Collect structured profile information and supporting evidence and track each application through simulated payment, review, information requests, and report release.
3. Calculate scores deterministically from a Business Owner-configured rubric and pin the active rubric version to each submitted application.
4. Support an AI agent (when enabled in Unit 7) to check submitted documents and explore possible pathways across countries as reviewer assistance.
5. Require an authorized human Reviewer/Assessor to validate, approve, and explicitly release every final report.

### 1.3 Roles and permissions matrix

| Capability | Customer | Reviewer / Assessor | Business Owner |
|---|---|---|---|
| Sign up / log in | Self signup | Invited by owner | Invited / seeded by owner |
| Submit application and documents | Own applications | No | No |
| Pay for assessment (simulated) | Own applications | No | View payment reporting *(planned)* |
| View applications and status | Own only | Shared unclaimed metadata + assigned cases | Global operational read-only |
| Assess, score, request info | No | Assigned cases only | No |
| Request AI document/pathway analysis or draft | No | Yes *(Unit 7, deferred)* | No |
| Approve and release report | No | Assigned cases only | No |
| Configure and version scoring rubric | No | No | Yes |
| Assign / reassign reviewers | No | No | Yes |
| Manage reviewer/owner users | No | No | Yes |
| Role-specific dashboard | Own applications | Queue & assigned workload | Operations overview & assignments |

### 1.4 Scope and constraints

- **In scope:** Responsive web application; email/password authentication; fixed roles (`customer`, `reviewer`, `business_owner`); multiple customer applications; structured profile and private document submission; PKR 5,000 simulated per-application payment; shared reviewer queue and owner assignment; manual and (deferred) AI-assisted assessment modes; versioned rubric scoring; three distinct recommended destination countries with pathway details and rationales; human reviewer approval and report release; role-specific workspaces; owner user invitations.
- **Out of scope:** Filing immigration or visa paperwork, government system integrations, legal advice or guaranteed migration outcomes, real payment gateway processing, and native mobile applications.
- **Technical and product constraints:**
  - **Backend:** Supabase (Auth, PostgreSQL with Row Level Security and `SECURITY DEFINER` RPCs, private Storage bucket `application-evidence`, and Edge Functions).
  - **Frontend:** React 19 + TypeScript + Vite SPA with Swiss visual styling (`#FFFFFF` surface, `#002FA7` Yves Klein Blue accent, visible 12-column grid, sans typography).
  - **Simulated payment:** Fixed PKR 5,000 simulation via trusted DB function; no payment gateway or real charge; never represented as collected revenue.
  - **AI boundary (for Unit 7):** DeepSeek behind a replaceable `AIProvider` boundary. Do not send real customer documents or PII to any AI provider until data processing, retention, storage location, and consent are approved. AI findings remain strictly assistive and cannot approve or release reports. Global scope does not guarantee complete country coverage; missing source coverage must be shown as unknown, never as ineligibility.

---

## 2. Functional Requirements Document (FRD)

### FR-1 Authentication and roles

- **FR-1.1** Users can sign up and log in with email and password; passwords are managed by Supabase Auth and never stored in plaintext in application tables.
- **FR-1.2** Each account has exactly one role in `public.profiles`: `customer`, `reviewer`, or `business_owner`.
- **FR-1.3** Customers self-register (`/signup`); database trigger `handle_new_auth_user()` assigns `'customer'` unconditionally. Reviewer and Business Owner accounts are created only via the owner-authenticated `invite-user` Edge Function (or initial owner SQL seed).
- **FR-1.4** Users can request and complete a password reset via a one-time email link (`/forgot-password`, `/update-password`).
- **FR-1.5** Every role-sensitive operation enforces authorization server-side via PostgreSQL RLS, `REVOKE`/`GRANT`, `SECURITY DEFINER` RPC checks, and Edge Function JWT/role verification.

### FR-2 Customer applications and documents

- **FR-2.1** A customer can create multiple independent applications, each tracked separately under their `customer_id`.
- **FR-2.2** Each application captures exact age in years and structured personal details, education and credentials, work history, languages, family/dependants, budget with currency, destination preferences, and relocation timeline. Structured selectors support `Unknown` where appropriate, except exact age.
- **FR-2.3** Customers can upload evidence only in profile-relevant categories (`identity`, `education`, `work`, `language`, `funds`, `family`). Accepted formats are `PDF`, `JPG`/`JPEG`, and `PNG` up to `10 MB` (`10,485,760` bytes) each in private Storage (`application-evidence`).
- **FR-2.4** Customers may edit applications and documents while status is `draft` or `info_requested`. Submitted applications lock against customer edits until a reviewer sends an information request.
- **FR-2.5** Customers can read only their own applications, payment simulations, information-request messages, and released (`status = 'released'`) assessment reports.
- **FR-2.6** Uploaded files are stored with `scan_status = 'not_scanned'`. The AI document agent must not read or analyze customer files until an approved scanner marks them `clean`. Manual reviewer access uses short-lived (300s) authorized signed URLs.

### FR-3 Simulated payment

- **FR-3.1** Customers see a clearly labeled demo/simulation panel showing the fixed fee of **PKR 5,000** and a simulation confirmation button (`Confirm simulated payment · PKR 5,000`), contacting no external payment gateway.
- **FR-3.2** Confirming simulated payment pins the active rubric version and transitions the application atomically from `draft` to `submitted`.
- **FR-3.3** The UI clearly identifies the action as a simulated payment and never implies a real financial transaction or gateway confirmation occurred.
- **FR-3.4** `simulate_assessment_payment(target_application_id)` records at most one `payment_simulations` row per application (`amount_pkr = 5000`, `currency = 'PKR'`, `status = 'simulated_paid'`, `is_simulation = true`, `actor_id`, `paid_at`). Repeated calls are idempotent and return the existing record.
- **FR-3.5** Direct `INSERT`/`UPDATE`/`DELETE` on `payment_simulations` is revoked from `anon` and `authenticated`; execution occurs solely inside the `SECURITY DEFINER` RPC.

### FR-4 Reviewer assessment and report release

- **FR-4.1** Reviewers view unclaimed submitted applications via `list_unclaimed_applications()` (exposing only `application_id`, `created_at`, and `current_country`) and claim cases atomically (`claim_application`). A partial unique index (`reviewer_assignments_one_active_idx`) permits at most one active reviewer per application. Business Owners can assign or reassign via `assign_application`.
- **FR-4.2** Only the actively assigned reviewer (and Business Owner for operational oversight) can inspect full profile details, customer contact (`get_application_customer_contact`), and private evidence signed URLs.
- **FR-4.3** The assessment model supports both `manual` and `ai_assisted` modes (`assessments.mode`); `manual` is active in the current build and `ai_assisted` is deferred to Unit 7.
- **FR-4.4** In manual mode (`save_manual_assessment`), the reviewer enters a 0–10 score for every active criterion in the application's pinned rubric, overall notes, and three pathway recommendations with distinct countries, pathway names, rationales, check dates (`YYYY-MM-DD`), and optional HTTPS official source URLs. The database computes the weighted average (`0–10`, rounded to 2 decimal places) and maps the outcome label from the pinned thresholds.
- **FR-4.5** In AI-assisted mode *(Unit 7, deferred)*, the reviewer can request document/pathway analysis and an editable draft; all generated fields remain editable before approval.
- **FR-4.6** Assessments record `reviewer_id`, `rubric_version_id`, and `mode`.
- **FR-4.7** A reviewer may override the computed score on the 0–10 scale only with a non-empty justification (`override_reason`), recorded in `assessments` and `assessment_events`.
- **FR-4.8** While `in_review`, the assigned reviewer can call `request_application_information`, recording a message in `application_messages` and returning the application to `info_requested` for customer updates.
- **FR-4.9** Only the assigned reviewer can release a saved draft assessment via `release_manual_assessment`, which sets `assessments.status = 'released'`, `released_at = now()`, and `applications.status = 'completed'`.
- **FR-4.10** The released customer report presents final score, weighted computed score, outcome label, assessor notes, and three distinct destination-country recommendations with pathway names, rationales, check dates, optional official source links, and an informational non-legal-advice disclaimer.

### FR-5 AI document and pathway agent *(Deferred — Unit 7)*

- **FR-5.1** AI-assisted mode is optional alongside manual assessment; manual mode remains fully usable if AI is unavailable or unconfigured.
- **FR-5.2** When enabled, the AI agent compares extracted content from scanned/synthetic documents against the declared profile, flagging missing evidence, inconsistencies, and items for human verification without claiming document authenticity.
- **FR-5.3** Pathway discovery explores all countries, relies on official government sources for customer-facing recommendations, attaches citations and retrieval dates, and marks missing source coverage as `unknown` rather than ineligibility.
- **FR-5.4** AI-generated narratives/drafts are clearly labeled as assistance; any suggested score is advisory and cannot replace rubric calculation or reviewer judgment.
- **FR-5.5** AI outputs record application, requester, timestamp, provider/model identifier, and source references behind a replaceable provider adapter (`DeepSeek` prototype default). AI cannot approve or release a report.
- **FR-5.6** If AI processing fails, the reviewer receives a clear error and can switch to manual mode.

### FR-6 Business Owner rubric and user management

- **FR-6.1** Business Owners create, edit, and deactivate scoring criteria (`scoring_criteria`) on a draft rubric version (`name`, `description`, `weight_percent`, `active`), scored on a fixed 0–10 scale.
- **FR-6.2** Business Owners define outcome labels and minimum scores (`score_thresholds`, `0–10`); activation requires the lowest threshold to begin at `0`.
- **FR-6.3** Active criterion weights must total exactly `100%` before `activate_rubric` succeeds. Weighted score equals `round(sum(score × weight_percent) / 100, 2)`.
- **FR-6.4** Rubrics are versioned (`draft`, `active`, `archived`). Only one active and one draft version can exist at a time. Simulated payment pins the active rubric version to the application and rejects submission if no active rubric exists. Creating a new draft clones the active criteria and thresholds without mutating versions pinned to existing applications.
- **FR-6.5** Business Owners can invite Reviewer and Business Owner accounts via `invite-user`. *(Account deactivation for `profiles` is planned and not yet implemented in the current schema.)*

### FR-7 Dashboards

- **FR-7.1 Customer (`/customer`):** Displays own applications count, in-progress count, needs-attention (`info_requested`) count, reports-ready count, application list with statuses, and report links.
- **FR-7.2 Reviewer (`/reviewer`):** Displays assigned count, available-to-claim count, in-review count, waiting-for-customer count, filterable/sortable queue, and claim/continue actions.
- **FR-7.3 Business Owner (`/owner`):** Displays in-progress count, reports-released count, available reviewers count, active cases table, and shortcuts to assignments, rubric config, and team access. *(Extended KPIs—simulated payment totals, average turnaround, and per-reviewer workload—are skipped for the current prototype pass.)*
- **FR-7.4** Dashboard data is role-scoped and queried from persisted records; failed loads display retryable error states rather than misleading zero summaries.

### FR-8 Application status lifecycle

```text
draft --(simulate_assessment_payment)--> submitted --(claim_application / assign_application)--> in_review
in_review --(request_application_information)--> info_requested --(resubmit_requested_application)--> in_review
in_review --(release_manual_assessment)--> completed
```

*(Note: Customer resubmission transitions `info_requested` directly back to `in_review` under the active reviewer assignment and records a `customer_resubmitted` event in `application_events`.)*

---

## 3. External Interfaces and Logical Data Model

### 3.1 Web Application Routes

| Route | Allowed Roles | Component / Purpose |
|---|---|---|
| `/` | Public | Swiss landing page and product overview |
| `/login`, `/signup`, `/forgot-password`, `/update-password` | Public | Supabase Auth flows (`AuthPage.tsx`) |
| `/workspace` | Authenticated | Role redirect to `/customer`, `/reviewer`, or `/owner` |
| `/customer`, `/customer/applications/:applicationId` | `customer` | Customer dashboard, 5-step profile/evidence/payment form, released report view |
| `/reviewer`, `/reviewer/applications/:applicationId` | `reviewer` | Shared unclaimed queue, assigned cases, manual assessment & release workspace |
| `/owner`, `/owner/assignments`, `/owner/rubric`, `/owner/users` | `business_owner` | Owner overview, reviewer assignment/reassignment, rubric versioning, staff invites |

### 3.2 Database Tables, Storage, and Trusted Server Functions

- **Tables (`public` schema, RLS enabled):** `profiles`, `applications`, `documents`, `payment_simulations`, `rubric_versions`, `scoring_criteria`, `score_thresholds`, `reviewer_assignments`, `application_messages`, `application_events`, `assessments`, `assessment_events`.
- **Private Storage Bucket:** `application-evidence` (`public = false`, `file_size_limit = 10485760`, `allowed_mime_types = ['application/pdf', 'image/jpeg', 'image/png']`).
- **`SECURITY DEFINER` RPCs:** `simulate_assessment_payment`, `create_rubric_draft`, `activate_rubric`, `list_reviewers`, `get_application_customer_contact`, `list_unclaimed_applications`, `claim_application`, `assign_application`, `request_application_information`, `resubmit_requested_application`, `save_manual_assessment`, `release_manual_assessment`.
- **Edge Function:** `supabase/functions/invite-user` (verifies caller JWT and `business_owner` role, invites staff email via Admin API, updates profile role, rolls back user creation if role update fails).

---

## 4. Acceptance Criteria and Verification Matrix

### 4.1 Acceptance criteria

- **AC-01:** A customer can register, log in, and reset a password; public registration cannot create reviewer or owner roles.
- **AC-02:** Role-sensitive requests from unauthorized roles are denied server-side.
- **AC-03:** A customer can create two independent applications and cannot view another customer's application or documents.
- **AC-04:** A customer can save multiple drafts, enter exact age and other profile data, add profile-relevant evidence in supported formats up to 10 MB each, and view status updates. Other customers cannot access the application or its files.
- **AC-05:** The customer sees the fixed fee of PKR 5,000 and a `Pay` button within a clearly labeled demo/simulation flow; clicking it records `simulated_paid` and unlocks submission without charging funds or calling a gateway.
- **AC-06:** Submitted applications cannot be edited until a reviewer requests information; the customer can edit and resubmit after that request.
- **AC-07:** An authorized reviewer can choose AI-assisted or manual mode. Manual mode accepts criterion scores, evidence notes, final score, three distinct countries, pathways, and rationales, then generates a report draft.
- **AC-08:** A score override without justification is rejected; an override with justification records actor, timestamp, and before/after values.
- **AC-09:** AI-assisted mode reports document/profile gaps and possible pathways across countries with citations/evidence, marks uncertainty and source coverage, and produces an editable draft.
- **AC-10:** AI failure does not prevent manual assessment; the workflow can switch modes; AI output cannot approve or release a report.
- **AC-11:** The reviewer can request information and the status returns to the customer; resubmission returns it to the review queue.
- **AC-12:** A report is hidden from the customer until reviewer release; release makes the score, recommendations from three distinct countries, pathway details, rationale, and sources visible to that customer and sets `completed`.
- **AC-13:** Rubric edits create a new version; in-progress assessments retain their pinned version and new assessments use the approved active version.
- **AC-14:** Owner dashboard aggregates match persisted application states and payment records for the defined reporting scope.
- **AC-15:** No workflow files or submits an immigration application to a government authority.
- **AC-16:** A customer cannot mark another customer's application paid, change the fixed amount, or create duplicate payment records by repeating the action.
- **AC-17:** Rubric activation is rejected without at least one active criterion, active weights totaling 100%, and an outcome threshold beginning at 0. A reviewer score outside 0–10 is rejected; valid scores produce the weighted 0–10 result.
- **AC-18:** Payment/submission is rejected if no active rubric exists. Successful simulated payment pins the active rubric version and transitions the application to `submitted` atomically.
- **AC-19:** The shared unclaimed queue exposes only queue metadata before claim. Two reviewers cannot claim the same application; only its active reviewer can see full case details, assess, request information, or release. A Business Owner can reassign submitted, in-review, or information-requested applications, and the current information-requested status is preserved.
- **AC-20:** A reviewer can save a manual assessment only when every active pinned criterion has one score from 0 to 10, any override has a reason, and exactly three recommendations have distinct countries, pathway details, rationale, and check date. An official HTTPS source link is optional; if provided, it must use HTTPS. The weighted score and report release are performed through authorized database functions.
- **AC-21:** Assignment, claim, information-request, resubmission, assessment-save, and report-release actions store actor, timestamp, and applicable before/after state for authorized audit review.

### 4.2 Traceability and current verification status

| AC | Linked FR | Implementation / Migration | Verification Status ([test-results.md](test-results.md)) |
|---|---|---|---|
| **AC-01** | `FR-1.1`–`FR-1.4` | `AuthPage.tsx`, `0001` | **Pass (Live E2E + Vitest)**; password-reset email click Not Run |
| **AC-02** | `FR-1.5` | `0001`–`0007`, `invite-user` | **Pass (Live E2E + Anon REST/RPC + Vitest)** |
| **AC-03** | `FR-2.1`, `FR-2.5` | `CustomerDashboard.tsx`, `0002`, `0003` | **Pass (Live E2E + Vitest)** |
| **AC-04** | `FR-2.2`, `FR-2.3`, `FR-2.6` | `ApplicationProfileForm.tsx`, `documentApi.ts`, `0003` | **Pass (Live E2E + Vitest)** |
| **AC-05** | `FR-3.1`–`FR-3.4` | `PaymentPanel.tsx`, `0004`, `0005` | **Pass (Live E2E + Vitest)** |
| **AC-06** | `FR-2.4` | `0002`, `0006` (`resubmit_requested_application`) | **Pass (Live E2E)** |
| **AC-07** | `FR-4.3`, `FR-4.4` | `ReviewerWorkspace.tsx`, `0007` | **Partial**: Manual mode verified (Vitest + Live E2E); AI mode deferred (Unit 7) |
| **AC-08** | `FR-4.7` | `0007`, `assessment_events` | **Pass (Live E2E + Vitest)** |
| **AC-09** | `FR-5.2`–`FR-5.5` | *Unit 7 (not built)* | **Deferred** pending scanner & DeepSeek approval |
| **AC-10** | `FR-5.1`, `FR-5.5`, `FR-5.6` | *Unit 7 (not built)* | **Deferred** (manual mode works independently) |
| **AC-11** | `FR-4.8`, `FR-8` | `0006` | **Pass (Live E2E)** |
| **AC-12** | `FR-4.9`, `FR-4.10` | `ApplicationProfileForm.tsx`, `0006` | **Pass (Live E2E)** |
| **AC-13** | `FR-6.4` | `RubricManagementPage.tsx`, `0005` | **Pass (Live E2E + Vitest)** |
| **AC-14** | `FR-7.3`, `FR-7.4` | `WorkspacePage.tsx`, `reviewApi.ts` | **Skipped** for current prototype (payment totals / turnaround / owner RLS pending) |
| **AC-15** | Scope | All modules | **Pass (Code inspection)** — no filing integration exists |
| **AC-16** | `FR-3.4`, `FR-3.5` | `0004`, `0005` | **Pass (Live E2E)** |
| **AC-17** | `FR-6.1`–`FR-6.3` | `calculateScore.ts`, `0005`, `0007` | **Pass (Live E2E + Vitest)** |
| **AC-18** | `FR-3.2`, `FR-6.4` | `0005` (`simulate_assessment_payment`) | **Pass (Live E2E + Vitest)** |
| **AC-19** | `FR-4.1`, `FR-4.2` | `0006` | **Pass (Live E2E)** |
| **AC-20** | `FR-4.4`, `FR-4.9` | `ReviewerWorkspace.tsx`, `0007` | **Pass (Live E2E + Vitest)** |
| **AC-21** | `FR-4.6`–`FR-4.9`, `NFR-3` | `application_events`, `assessment_events` (`0006`, `0007`) | **Pass (Live E2E)** |

---

## 5. Non-Functional Requirements

- **NFR-1 Security:** Role checks and record ownership are enforced by PostgreSQL RLS policies, `SECURITY DEFINER` RPCs, and Edge Function JWT verification; service-role and AI secrets are excluded from source control and browser bundles.
- **NFR-2 Documents:** Evidence is stored privately in `application-evidence`; authorized access uses short-lived (300s) signed URLs. Uploads remain `not_scanned` and excluded from AI analysis until an approved scanner is configured.
- **NFR-3 Auditability:** Score changes, status transitions, claims, assignments, info requests, resubmissions, and report releases record actor, timestamp, and before/after JSON snapshots in `application_events` and `assessment_events`. *(Audit records for rubric activation and user invitations/deactivation remain pending.)*
- **NFR-4 Performance:** Source target is under 2 seconds for core dashboard, queue, and detail views under expected v1 load (about hundreds of concurrent users); target and load test conditions still require confirmation.
- **NFR-5 Usability:** Responsive desktop and mobile-width web experience using the approved Swiss grid layout.
- **NFR-6 Data protection:** HTTPS and encryption at rest for PII/documents; formal retention, deletion, consent/privacy notice, and data-residency policies require owner decisions.
- **NFR-7 AI human oversight:** AI findings never serve as the sole basis for a released report; outputs must be attributable, evidence-linked, and reviewer-approved.

---

## 6. Open Decisions to Resolve Before Affected Construction / Production

1. How global official-source coverage is represented, monitored, refreshed, and bounded; which official government source types are accepted.
2. DeepSeek data-processing approval for real customer data (retention, storage location, permitted data, and consent); document extraction method.
3. Selection and configuration of a malware-scanning service before enabling AI document analysis or production evidence uploads.
4. Privacy notice, consent, data retention, deletion, and audit retention requirements.
5. Final production operational policies (monitoring/alerts, rollback owner, incident process, and NFR-4 load test conditions).
