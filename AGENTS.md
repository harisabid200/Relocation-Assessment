# Project Working Rules

These rules come from the project owner and apply to all project work:

1. **Never assume. Ask.** When a requirement or decision is unclear, ask the project owner before making a choice that affects the product, design, architecture, or implementation. Record unresolved items explicitly.
2. **Plan first, then build.** Present the plan and clarify the scope before implementation. Follow AWS AI-DLC phases: Inception, Construction, and Operations, with human decision gates.
3. **Build one thing at a time.** Work in small, reviewable units. Complete the current unit before starting another.
4. **Be able to explain the code.** Every implementation choice must have a reason tied to a requirement, design decision, or technical constraint.

## Project-specific constraints

- Backend: Supabase, as specified by the project owner.
- Product: relocation pathway assessment with customer, business owner, and reviewer/assessor roles.
- The authorized assessor reviews an assessment before report release.
- The initial product scope excludes migration application filing.
- V1 pathway discovery considers all countries; customer-facing recommendations use official government sources, show coverage gaps, and include options from three distinct countries.
- Assessment supports AI-assisted and manual reviewer modes. AI provider integration must be replaceable; every report still requires human approval.
- DeepSeek is the prototype AI provider. Use synthetic customer data only until its data processing, retention, storage location, and consent requirements are approved.
- Payment is a clearly labeled simulation only. Do not represent it as a real charge or gateway confirmation.
- The approved visual direction is Swiss: white `#FFFFFF`, Yves Klein Blue `#002FA7`, sans typography, and a visible grid.
- Do not treat unresolved decisions recorded in project documents as approved requirements.
- Do not claim checks were run or passed unless they were actually run and their results recorded.

## AI-DLC workflow

- **Inception:** establish intent, requirements, acceptance criteria, design, and implementation units; ask questions; obtain human validation before construction.
- **Construction:** implement one approved unit at a time, explaining the reason for important code and design choices.
- **Operations:** complete and report release-readiness work only after the product and its deployment context are defined.
