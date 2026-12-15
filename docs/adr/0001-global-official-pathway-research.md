# ADR 0001: Global pathway research with official sources

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

The owner wants pathway discovery to consider all countries, with three recommendations from three distinct countries. The system cannot assume complete or current coverage for every destination. The report needs to distinguish a pathway that is known not to fit from one that could not be evaluated because reliable information was not found.

## Decision

- Consider all countries during pathway discovery.
- Use official government sources for customer-facing pathway recommendations.
- Attach source references and retrieval/last-checked dates to pathway findings.
- Treat missing or stale coverage as unknown, not as a failed eligibility result.
- Recommend three distinct countries only when each recommendation has sufficient supporting evidence and human assessor approval.

## Consequences

- The product needs source provenance and coverage/freshness tracking.
- Search can return fewer than three supported recommendations when evidence is insufficient; the reviewer must be able to see and resolve that gap instead of receiving fabricated options.
- Official-source discovery and maintenance are a substantive product capability, not a prompt-only feature.
- Source types, refresh intervals, and handling of government sites that are inaccessible or ambiguous remain to be defined.
