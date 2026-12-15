# Release Checklist

**Status:** Deployment configured; release is not approved. End-to-end behavior, security, and product sign-off remain incomplete.

## Production deployment record

- [x] Vercel production deployment reports `READY` at `https://relocation-assessment-platform.vercel.app`.
- [x] Public checks returned HTTP 200 for `/`, `/login`, and `/update-password`.
- [x] Production frontend environment contains the Supabase URL and publishable key; no service-role key is used in the browser.
- [x] The production bundle contains the current Supabase project URL and publishable key; Supabase Auth settings returned HTTP 200.
- [x] Supabase Auth Site URL points to the production domain; signup confirmation and password reset redirect URLs are allowlisted.
- [x] Supabase migrations `202612150001` through `202612150007` are recorded on the production project.
- [ ] Exercise signup, login, password reset, database-backed customer/reviewer/owner flows, and authorization with controlled test accounts.
- [ ] Simulate API failures on each data-backed screen and confirm errors replace zero/empty states, retry works, and dependent actions stay unavailable until data loads.
- [ ] Review the Vercel build output and resolve the reported JavaScript chunk size warning if required by the performance target.
- [ ] Visually review customer, business owner, and reviewer dashboards at supported desktop and mobile widths using real accounts for each role.

## Requirements and scope

- [ ] BRD, FRD, acceptance criteria, and Supabase design reviewed and approved.
- [ ] Global country/pathway search coverage, accepted official government source types, and freshness behavior are documented; unknown coverage is not presented as ineligibility.
- [x] PKR 5,000 payment simulation makes no real charge, is accurately presented as a simulation, is idempotent per application, and is not represented as gateway-confirmed or actual revenue.
- [x] The configured fixed assessment fee is shown as PKR 5,000 and matches the approved amount.
- [ ] AI provider, model, document processing, data handling, source access, and replacement API boundary are approved.
- [ ] DeepSeek data processing, retention, storage location, and consent are reviewed before real customer data is sent; prototype data is synthetic until then.
- [ ] Malware scanning is configured and files are cleared before AI document analysis or production evidence use; prototype uploads are visibly marked unscanned.
- [ ] Product language makes clear that recommendations are not legal advice or guaranteed outcomes and that the product does not file applications.

## Application behavior

- [ ] Email/password auth, password reset, invitation flow, fixed roles, and server-side authorization are verified.
- [x] Customers can create multiple applications, upload evidence, track status, and view only their own records/released reports.
- [ ] Reviewers can choose AI-assisted or manual assessment, enter complete structured fields in manual mode, request information, and release reports only after human approval.
- [ ] Business Owners can version scoring rubrics, activate only valid 0â€“10 rubrics with active weights totaling 100%, manage appropriate users, and view accurate operational KPIs.
- [x] Applications pin the active rubric version when submitted, and submission is blocked until a valid rubric is active.
- [ ] AI checks documents and explores official pathway sources globally; findings are evidence-linked, show source dates and coverage gaps, are labeled as assistance, and cannot approve/release a report.
- [x] Reports contain final score, recommendations from three distinct countries, pathway details, and rationales.

## Security, data, and operations

- [x] Supabase Row Level Security and private Storage policies reviewed and verified for each role.
- [x] Service-role secrets and AI credentials are held outside source control and browser code.
- [x] Document links are private and short-lived; only relevant PDF/JPG/PNG evidence up to 10 MB per file is accepted.
- [ ] Audit records cover score changes, status changes, rubric activation, user changes, and report release.
- [ ] Privacy/consent, retention/deletion, encryption, backup, and data-residency requirements are approved.
- [x] UI follows the approved Swiss direction: white surface, Yves Klein Blue accent, and visible grid.
- [ ] Deployment environments, monitoring/alerts, rollback, support owner, and incident process are documented.

## Verification and documentation

- [ ] Approved acceptance criteria have been verified; real results and evidence are recorded in `test-results.md`.
- [ ] Imported historical test claims have been reconciled against evidence; do not use unverified source statuses as release evidence.
- [ ] Regression, security/RLS, payment, AI-failure, responsive, and performance checks are complete.
- [x] Synthetic test fixtures are clearly labeled `SAMPLE / NOT OFFICIAL`, contain only fictional data, and cover coherent, missing-evidence, and conflicting-information cases; test artifacts are not exposed to production customers.
- [ ] `intent.md`, `specs.md`, `design.md`, `tasks.md`, `test-results.md`, and `AGENTS.md` match the as-built product.
- [x] Setup/run instructions and the formal SRS are available with the repository.
- [ ] Git remote, release version, deployment target, and rollback owner are confirmed.
- [ ] Product/Project Lead and Business Owner have approved the release candidate.

**Release approved by:** _______________________  **Date:** _______________
