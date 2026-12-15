# Software Requirements Specification (SRS)

**Status:** Inception baseline with construction units 1–6 implemented. Owner decisions recorded: all-country pathway discovery with official sources for customer-facing recommendations, three distinct destination countries, fixed-fee simulated payment of PKR 5,000, AI-assisted and manual assessment modes, React + TypeScript, Swiss white/deep-blue visual direction, DeepSeek for the prototype behind a replaceable adapter, and GitHub repository `harisabid200/Relocation-Assessment`. The owner deferred malware-scanner deployment for the current prototype and approved synthetic documents for team AI demonstrations; arbitrary customer uploads must remain outside AI document analysis until scanning and DeepSeek data handling/consent are reviewed. Other AI data handling and deployment details remain open. The separate source SRS document is present in the reference folder but has not been independently reviewed here.

## 1. Business Requirements Document (BRD)

### 1.1 Problem and business need

Customers need a consistent, explainable assessment of relocation options based on their circumstances and evidence. Manual consulting is slow and difficult to scale or audit. Reviewers need a single workspace to inspect submissions and verify recommendations; the Business Owner needs configurable scoring and visibility into workload and outcomes.

### 1.2 Business goals

- Provide a paid, guided assessment service that recommends the three best relocation destinations for a customer's profile.
- Collect profile information and supporting evidence and track each application through payment, review, and report release.
- Calculate scores from a Business Owner-configured rubric and retain the rubric version used.
- Use an AI agent to check submitted documents and explore possible pathways as reviewer assistance.
- Require an authorized human Reviewer/Assessor to validate and release all final reports.

### 1.3 Roles and permissions

| Capability | Customer | Reviewer / Assessor | Business Owner |
|---|---|---|---|
| Sign up / log in | Self signup | Invited by owner | Invited/seeded by owner |
| Submit application and documents | Own applications | No | No |
| Pay for assessment | Own applications | No | View payment reporting |
| View applications/status | Own only | Assigned/queued | Global read-only |
| Assess, score, request info | No | Yes | No |
| Request AI document/pathway analysis or draft | No | Yes | No |
| Approve and release report | No | Yes | No |
| Configure scoring rubric | No | No | Yes |
| Manage reviewer/owner users | No | No | Yes |
| Role-specific dashboard | Own applications | Own queue/throughput | Global KPIs |

### 1.4 Scope and constraints

**In scope:** web application; email/password auth; fixed roles; multiple customer applications; profile and document submission; simulated per-application payment; reviewer queue; AI-assisted and manual assessment modes; scoring configuration; three distinct recommended destination countries with a pathway and rationale for each; AI document checks and globally scoped pathway exploration using official sources; reviewer approval and report release; role-specific dashboards; user management for the owner.

**Out of scope:** filing immigration/visa paperwork, government system integrations, legal advice or guaranteed outcomes, real payment processing, and native mobile apps.

**Constraints:** Supabase is the specified backend. React + TypeScript is selected for the frontend. The Swiss visual anchor uses a white surface, deep-blue accent, and visible grid. Payment is a PKR 5,000 fixed-fee simulation with no real gateway. DeepSeek is the prototype AI provider behind a replaceable API adapter. Do not send real customer documents or sensitive profile data to an AI provider until data processing, retention, location, and consent have been reviewed. Global country scope does not imply complete or current data for every country; customer-facing recommendations use official government sources and must show unsupported/uncertain coverage. AI output is assistive; no AI-only score or report may be released.

## 2. Functional Requirements Document (FRD)

### FR-1 Authentication and roles

- **FR-1.1** Users can sign up and log in with email and password; passwords are handled by the authentication provider and never stored in plaintext by the application.
- **FR-1.2** Each account has exactly one role: `customer`, `reviewer`, or `business_owner`.
- **FR-1.3** Customers self-register. Reviewer and Business Owner accounts are invited/created by an authorized Business Owner; public signup cannot assign privileged roles.
- **FR-1.4** Users can reset a password through a one-time email link.
- **FR-1.5** Every role-sensitive operation enforces authorization server-side, not only by hiding UI.

### FR-2 Customer applications and documents

- **FR-2.1** A customer can create multiple applications, each independently tracked and associated with that customer.
- **FR-2.2** An application captures exact age in years and other personal details, education and credentials, work history, languages, family/dependants, budget with currency, destination preferences, and relocation timeline. Structured options may use an `unknown` response where appropriate, except exact age.
- **FR-2.3** The customer can upload only profile-relevant evidence categories: identity, education, work, language, funds, and family/dependants. The customer UI accepts PDF, JPG/JPEG, and PNG files up to 10 MB each in private Storage.
- **FR-2.4** A customer may edit a `draft` application. Submitted data is locked unless a reviewer requests more information (`info_requested`), at which point the customer may edit and resubmit.
- **FR-2.5** Customers can view only their own applications, statuses, and released reports.
- **FR-2.6** Uploaded files are recorded as `not_scanned`. The AI document agent must not read or analyze them until an approved scanner marks them clean; manual assessor access remains controlled by application authorization.

### FR-3 Simulated payment

- **FR-3.1** A customer can choose the `Pay` action for an application at the fixed fee of PKR 5,000 within a clearly labeled demo/simulation flow; the simulation records payment completion without contacting a payment gateway.
- **FR-3.2** Simulated payment confirmation transitions the application from `draft` to `submitted`.
- **FR-3.3** The customer flow uses a `Pay` button inside a clearly labeled demo/simulation flow. It must not imply that a real transaction or gateway confirmation occurred; it does not need the phrase "you will not be charged."
- **FR-3.4** A payment simulation is recorded once per application with amount PKR 5,000, currency PKR, `simulated_paid` status, actor, and timestamp. Repeated requests return the existing record and do not create another payment.
- **FR-3.5** The payment simulation is performed by a trusted database function; customers cannot insert or edit payment records directly. A future real gateway is outside the current implementation scope.

### FR-4 Reviewer assessment and report release

- **FR-4.1** Reviewers see submitted unclaimed applications in a shared queue and can claim one; the database allows only one active reviewer assignment. Reviewers also see assigned applications. Business Owners can assign or reassign an application to a reviewer.
- **FR-4.2** Reviewers can inspect profile data and supporting documents using access-controlled links.
- **FR-4.3** The reviewer can choose AI-assisted assessment or manual assessment for an application.
- **FR-4.4** In manual mode, the reviewer scores each active rubric criterion from 0 to 10, enters evidence notes, and receives a final score computed as the weighted average on a 0–10 scale. The reviewer also enters three distinct destination countries, one or more pathway details per country, and a rationale for each recommendation. The system generates a report draft from those fields.
- **FR-4.5** In AI-assisted mode, the reviewer can request document/pathway analysis and a report draft; the reviewer can edit all generated fields before approval.
- **FR-4.6** Both modes use the active or application-pinned rubric and record reviewer identity, rubric version, and assessment mode.
- **FR-4.7** A reviewer may override a computed score only with a required justification note; the change is auditable.
- **FR-4.8** A reviewer can request more information, setting status to `info_requested` and returning the application to the customer.
- **FR-4.9** A reviewer can approve and release the final report. Only an authorized reviewer action can set status to `completed` and expose the report to that customer.
- **FR-4.10** The report contains the final score, recommendations from three distinct destination countries, pathway details, rationale, and relevant research references.

### FR-5 AI document and pathway agent

- **FR-5.1** The AI mode is one of two supported assessment modes; manual assessment remains available if the AI provider is unavailable or not configured.
- **FR-5.2** The agent checks submitted documents and compares relevant extracted information with the customer profile, identifying missing evidence, inconsistencies, and items for human follow-up. It must distinguish a content/consistency check from proof of document authenticity.
- **FR-5.3** The agent explores pathways across all countries. Customer-facing recommendations use official government sources and return explanations, evidence, source references, and uncertainty/coverage limitations. A country may be recommended only when available source evidence supports relevant requirements; missing coverage must be shown as unknown, not as ineligibility.
- **FR-5.4** The agent may prepare a clearly labeled draft narrative/report for the reviewer to edit. If a suggested score is produced, it is advisory and must not replace rubric calculation or reviewer decision.
- **FR-5.5** AI output is stored with application, requester, timestamp, provider/model identifier, and source references. DeepSeek is the prototype provider. A provider adapter/API boundary allows changing to OpenAI, Gemini, Claude, or another approved provider without changing the assessment workflow. The AI cannot approve, release, or directly set an application to `completed`.
- **FR-5.6** If AI processing fails, the reviewer receives a clear error and can switch to manual assessment.

### FR-6 Business Owner rubric and user management

- **FR-6.1** The Business Owner can create, edit, and deactivate scoring criteria with a name, description, weight percentage, and active state. Criterion scores use a fixed 0–10 scale.
- **FR-6.2** The Business Owner can define outcome labels and minimum scores on the 0–10 scale; the first threshold must start at 0.
- **FR-6.3** Active criterion weights must total exactly 100% before activation. Final score is the sum of each criterion score multiplied by its weight, divided by 100, rounded to two decimal places.
- **FR-6.4** Rubrics are versioned. Simulated payment pins the currently active rubric to the application; payment/submission is blocked if no active rubric exists. A later rubric edit creates a draft version, preserving the version pinned to existing applications.
- **FR-6.5** The Business Owner can invite and deactivate Reviewer/Business Owner accounts.

### FR-7 Dashboards

- **FR-7.1 Customer:** own applications, statuses, and released reports.
- **FR-7.2 Reviewer:** pending/in-progress/completed-by-me counts, queue shortcut, and assigned workload.
- **FR-7.3 Business Owner:** submitted/in-review/completed counts, simulated payment totals (clearly not revenue collected), average turnaround, reviewer workload, and scoring configuration shortcut.
- **FR-7.4** Dashboard data is role-scoped and calculated from persisted application/payment/assessment records.

### FR-8 Application status lifecycle

```text
draft --simulated payment--> submitted --> in_review
in_review --> info_requested --> resubmitted --> in_review
in_review --reviewer releases report--> completed
```

## 3. Acceptance criteria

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

## 4. Non-functional requirements

- **NFR-1 Security:** role checks and record ownership are enforced by trusted backend policies/logic; passwords and secrets are not exposed in application logs or repository files.
- **NFR-2 Documents:** evidence is stored privately; access is limited to authorized users and uses short-lived signed URLs or equivalent controls. Uploads remain unscanned and unavailable to AI document analysis until an approved scanner is configured.
- **NFR-3 Auditability:** score changes, status changes, rubric versions, and report releases record actor, timestamp, and before/after values where relevant.
- **NFR-4 Performance:** the source target is under two seconds for core dashboard, queue, and detail views under expected v1 load (about hundreds of concurrent users); confirm target and test conditions.
- **NFR-5 Usability:** responsive desktop and mobile-width web experience.
- **NFR-6 Data protection:** HTTPS and encryption at rest for PII/documents; retention, deletion, consent/privacy notice, and jurisdiction requirements need owner decisions.
- **NFR-7 AI human oversight:** AI findings never serve as the sole basis for a released report, and outputs are attributable and reviewable.

## 5. Open decisions to resolve before affected construction

1. How global official-source coverage is represented, monitored, refreshed, and bounded; which official government source types are accepted.
2. DeepSeek data-processing approval for real customer data (retention, storage location, permitted data, and consent); document extraction method.
3. Select and configure the malware-scanning service before enabling AI document analysis or production evidence uploads.
4. Retention, deletion, privacy/consent, and audit retention requirements.
5. Deployment target and runtime/monitoring requirements.
