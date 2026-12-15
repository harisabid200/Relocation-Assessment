# Intent

**Status:** Inception draft — product scope choices recorded; AI provider, simulated-payment presentation/fee details, exact dark color/anchor, and operational policies remain open.

## Why this project exists

People considering relocation often do not know which pathways fit their circumstances or which destinations are realistic. The service will let a customer create an application, use a simulated payment, submit their profile and supporting documents, and receive a human-reviewed report recommending pathways in three distinct countries. An AI agent can check submitted documents and explore possible pathways across all countries, while a manual assessor can complete the same assessment using structured fields. A human Reviewer/Assessor validates and approves every report before release.

## Users and value

| Role | Product value |
|---|---|
| Customer | Submits one or more applications, pays per assessment, tracks status, and views a released report with scores, three destination recommendations, and rationales. |
| Reviewer / Assessor | Works from an application queue, reviews profile and documents, checks calculated scores and AI findings, may edit a draft, requests more information when needed, and approves or releases the final report. |
| Business Owner | Configures and versions the scoring rubric, manages reviewer/owner accounts, and monitors assessment volume, backlog, throughput, and simulated payment totals. |

## Goals for v1

1. Support email/password signup and login, fixed roles, and role-scoped pages and data.
2. Let customers create multiple applications, submit profile information and documents, complete a simulated payment, and track status.
3. Let reviewers inspect evidence and choose AI-assisted or manual assessment. Both modes produce a report with recommendations from three distinct countries, subject to human review and release.
4. Let the Business Owner configure criteria, weights, thresholds, and rubric versions without redeploying application code, and view operational dashboards.
5. Keep AI assistive and replaceable through a provider API boundary: it does not make final decisions or release a report.

## Non-goals

- Filing or submitting an immigration or visa application for the customer.
- Legal advice or guaranteed migration outcomes.
- Integrating with destination-country government application systems.
- Native mobile applications; a responsive web application is the v1 target.

## Success criteria

- A customer can complete signup, payment, submission, and view a released report without engineering intervention.
- Every released report has at least one human reviewer decision.
- Business Owner rubric changes affect new assessments without a code deployment; in-progress assessments retain their recorded rubric version.
- AI document checks and pathway research are traceable to evidence/sources, and AI or manual assessments remain subject to reviewer validation.

## Open decisions

- All countries are in scope for pathway discovery. Customer-facing recommendations use official government sources; actual coverage depends on sources found and must show gaps rather than invent unsupported findings.
- AI provider/model and document extraction approach; the integration must allow provider replacement through an API boundary.
- Exact dark accent color, frontend anchor, and differentiator. React + TypeScript and a white-plus-dark palette are selected; pink/purple tones are excluded.
- Fixed simulated fee amount/currency and truthful customer-facing payment wording; no real gateway is in scope.
- Deployment target, GitHub remote branch/release process, and operational policies.
- Privacy notice, retention/deletion, supported upload limits, and operational targets.
