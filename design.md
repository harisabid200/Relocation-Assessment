# System Design

**Status:** Inception design updated with owner decisions: Supabase, React + TypeScript, global country scope, three distinct destination countries, dual AI/manual assessment, simulated payment of PKR 5,000, exact age in intake, Swiss white/deep-blue visual direction, DeepSeek prototype provider, and GitHub repository. Malware-scanner deployment is deferred for this prototype; AI demos use the generated synthetic pack only, and arbitrary customer files remain excluded from AI until scanner and provider data handling are reviewed. Other AI data handling, deployment, and source operations remain open.

## 1. Product architecture

Use a responsive web application with three role-aware work areas. Keep the v1 implementation as a small modular application rather than separate microservices. Supabase is the specified backend; its Auth, PostgreSQL, and private Storage capabilities are the proposed backend building blocks. Scoring, simulated payment state changes, pathway research, and AI requests must run through trusted server-side code (for example, Supabase Edge Functions), not privileged browser code.

```text
Customer / Reviewer / Business Owner web UI
                    |
       Supabase Auth + trusted functions
          /             |              \
   PostgreSQL       Private Storage    AI provider + official-source retrieval
```

## 2. Minimum logical modules

1. **Identity and access:** authentication, fixed roles, invitations, authorization.
2. **Customer applications:** profile, multiple applications, document uploads, payment status, customer status/report views.
3. **Assessment:** reviewer queue, rubric scoring, AI document checks and pathway exploration, info requests, approval and report release.
4. **Business Owner controls and dashboards:** rubric management/versioning, account management, operational KPIs.

Dashboard screens belong to each role workflow; scoring and AI support belong to the assessment module.

## 3. Technology choices

- **Backend:** Supabase (owner-specified): Auth, PostgreSQL, private Storage, and trusted server-side functions as needed.
- **Frontend:** React + TypeScript SPA with role-based routes.
- **Payments:** in-app simulation only; no payment gateway or real money movement.
- **AI provider:** DeepSeek API for the prototype. Keep a provider adapter so DeepSeek can be replaced by OpenAI, Gemini, Claude, or another approved provider without changing assessment workflow. Provider-specific differences in tools, structured output, and model behavior must be normalized at the adapter boundary.
- **Development method:** AWS AI-DLC (Inception, Construction, Operations) with owner validation gates. This describes the development lifecycle; it does not replace Supabase as the app backend.
- **Visual direction:** Swiss anchor from the linked frontend-design skill: white `#FFFFFF`, Yves Klein Blue `#002FA7`, sans typography, and a visible grid. This uses the requested white/deep-blue two-tone direction and excludes pink/purple. The grid is the signature layout motif.

## 4. Core data model (logical)

Adapt the reference data model to Supabase Auth and Postgres. Auth-managed identities should not store duplicate plaintext passwords in application tables.

- **Profile/User:** `id` references Supabase Auth user; email/display name; one fixed role; active flag; creation time.
- **Application:** `id`, `customer_id`, status (`draft`, `submitted`, `in_review`, `info_requested`, `completed`), structured profile (age/personal details, education, work history, language, family/dependants, budget/currency, destination preferences, timeline), pinned rubric version, timestamps.
- **Document:** `id`, `application_id`, private Storage object key, document type, upload metadata, extraction/check status, timestamps.
- **PaymentSimulation:** `id`, `application_id`, display amount/currency, status (`unpaid`, `simulated_paid`), actor, timestamp. Records must clearly indicate that no real charge occurred.
- **RubricVersion:** `id`, version number, status (`draft`, `active`, `archived`), creator, creation/activation time.
- **ScoringCriterion:** rubric version, name, description, weight percentage, active state. Criterion score range is fixed at 0–10.
- **ScoreThreshold:** rubric version, outcome label, minimum score from 0 to 10.
- **Assessment:** `id`, application, reviewer, mode (`ai_assisted` or `manual`), computed/final score, criterion scores, evidence notes, override justification, three distinct destination countries, pathway details and rationales, rubric version, status, release timestamp.
- **ReviewerAssignment:** application, reviewer, assigning owner, active state, assignment and end timestamps. A partial unique index permits one active assignment per application; claims serialize on the application row.
- **ApplicationEvent:** application, actor, assignment/status action, before/after JSON state, event time.
- **ApplicationMessage:** application, reviewer, information request, creation time. Customers can read requests on their own application; writes happen through an authorized function.
- **AssessmentEvent:** application, actor, save/release event, before/after assessment snapshots, event time.
- **AIReview/DraftReport:** application, requester, provider/model identifier, document findings, candidate pathways, source references, draft content, timestamps, review/discard state. Preserve the difference between extracted facts, AI inference, and human-confirmed facts.
- **OfficialSource/PathwayEvidence:** country, pathway, official source URL, source type, retrieval/last-checked time, effective date if available, extracted requirement, supporting text/reference, and coverage/confidence state.
- **AuditLog:** actor, entity, action, before/after values, timestamp.

Core profile, application, document, payment, and rubric schema migrations are present. Retention/deletion policy and live migration/RLS verification still require owner review before production use.

## 5. Main workflow and state rules

1. Customer creates a draft application and uploads evidence to private storage.
2. Customer uses the simulated payment action at a fixed fee of PKR 5,000; no actual payment method is charged. The application records this as a simulation, not verified revenue; customer-facing flow is labeled as a demo simulation.
3. Submitted applications enter the shared reviewer queue. One reviewer claims an application, or a Business Owner assigns/reassigns it. The current implementation supports manual assessment; AI-assisted review is planned for the next unit.
4. In AI mode, the provider adapter calls DeepSeek to check evidence and research pathways across all countries. Customer-facing recommendations use official government sources and carry references and uncertainty. Global scope is an intended search universe, not a claim that every country's current rules are indexed or covered.
5. In manual mode, the reviewer enters rubric criterion scores, evidence notes, final score, three distinct destination countries, selected pathways, and rationales. Both modes produce an editable report draft.
6. Reviewer validates evidence/findings and score, may override with a reason, and may ask the customer for more information.
7. Reviewer approves and explicitly releases the final result. Only then does the application become `completed` and the report become customer-visible.

The manual-review database functions enforce reviewer assignment, scoring completeness, unique criterion scores, three distinct destination countries, an override reason, information-request status changes, and release. Customer identity details are returned through a narrowly scoped function for the assigned reviewer or Business Owner rather than broad profile-table access.

## 6. Security and access design

- Enable Supabase Row Level Security on customer, application, document metadata, payment, and report tables.
- A customer may read/update only their own draft or info-requested application and may read only their own released report.
- Reviewers may access only applications permitted by the approved assignment/queue policy; Business Owners have global operational read access and rubric/user-management permissions as specified.
- The unclaimed queue uses a reviewer-only RPC that returns only application ID, creation date, and current country. Full application rows, contact details, and document links require an active reviewer assignment; owner assignment remains available through the owner role.
- Never expose service-role credentials in the browser. Use trusted functions for privileged operations, simulated-payment status changes, AI calls, report release, and audit writes.
- Store documents in a private bucket and issue short-lived authorized links; never use publicly listable document URLs.
- Record audit events for scoring, overrides, status changes, rubric activation, account changes, and release.
- Treat uploaded content as untrusted input. AI prompts and extraction must resist instructions embedded inside documents; document content is evidence, not agent instructions.
- The prototype stores uploads privately, enforces PDF/JPG/PNG and 10 MB per-file limits, and labels them `not_scanned`. AI document analysis stays disabled until a malware scanner is configured and marks files clean.
- Keep AI API keys in server-side secrets, never browser code. For the prototype, use synthetic documents/profile data only until DeepSeek API data handling, retention, location, and consent terms for real customer data have been reviewed.
- DeepSeek's Responses API is documented as stateless for responses/conversations; do not treat that as a complete data-retention or data-residency guarantee for all input processing.
- Agree on privacy notice, consent, data minimization, retention, deletion, and AI provider processing terms before real customer data is used.

## 7. Scoring and pathway exploration

The scoring engine loads the application-pinned rubric, accepts active criterion scores from 0 to 10, computes the weighted average (`sum(score × weight_percent) / 100`), and rounds the final score to two decimals. Outcome thresholds use owner-configured minimum scores on the same scale. Simulated submission fails when no active rubric exists. The AI research workflow searches across all countries for pathways relevant to the profile and uses official government sources for customer-facing recommendations. Results mark each criterion as supported, unmet, uncertain, or not found, with source links and retrieval dates. Missing source coverage is not equivalent to ineligibility. Rank qualifying pathway options, then select recommendations from three distinct countries; explain the selected pathway and rationale for each. The manual workflow captures equivalent structured reviewer fields. Source freshness and tie-breaking rules remain open.

## 8. External interfaces

The reference docs propose these API operations; implement them using approved Supabase client access and/or trusted functions:

- Auth: signup, login, password reset.
- Dashboard: role-aware summary.
- Applications: create/edit draft, submit after payment, list own/authorized records, detail, request-info/resubmit.
- Documents: upload, metadata, authorized view, extraction/check status.
- Simulated payment: record a clearly labeled simulated-paid action without a gateway or actual money movement.
- Payment simulation runs inside a security-definer database transaction that locks the customer's draft, records PKR 5,000 once, and changes the application to `submitted` atomically. Browser clients have read-only payment access.
- Assessments: compute score, save manual or AI-assisted assessment, save reviewer override, release report.
- AI provider adapter: document checks and official-source pathway research; provider/model can be swapped by configuration.
- Rubric and users: owner-only versioned rubric management and invited account management. Active criteria weights must total 100%; the 0–10 weighted score is calculated deterministically.

## 9. Decisions pending

- Global official government source coverage, freshness/monitoring policy, and behavior when no reliable source is found.
- Approval for using DeepSeek with real customer data and the data-processing/consent policy; extraction method.
- Hosting/deployment and CI/CD target.
- Malware-scanning provider for enabling AI document analysis and production evidence uploads; privacy/retention, audit retention, availability, and performance targets.
