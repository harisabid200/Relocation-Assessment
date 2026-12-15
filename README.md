# Waypoint — Relocation Assessment

A React + TypeScript application backed by Supabase. The current build includes customer/staff identity, profile drafts and private evidence uploads, simulated payments, and Business Owner rubric configuration. Reviewer assessment and AI research workflows are under development.

## Requirements

- Node.js 22.12 or newer
- npm
- A Supabase project for connected-backend development (the UI shell also starts without credentials)

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the Supabase project Connect panel.
3. Run `npm run dev` and open the local URL printed by Vite.

The publishable key is intended for browser use. Never put a Supabase service-role key, DeepSeek key, or other privileged secret in a `VITE_` variable.

Configure `http://localhost:5173/**` as an allowed Auth redirect URL in Supabase while developing locally. Email confirmation and reset links rely on Supabase Auth email delivery.

## Database migration

Apply `supabase/migrations/202612150001_profiles.sql` through `supabase/migrations/202612150006_reviewer_workflow.sql` in order to the Supabase project using the SQL Editor. They create role/profile records, customer-owned drafts, private evidence storage, the PKR 5,000 payment simulation, rubric configuration, and reviewer workflow tables and RPCs. Migration 006 has not been applied to or verified against a live Supabase project. Uploaded files remain marked unscanned. Synthetic fixture documents may be used for AI demonstrations; do not send arbitrary customer uploads to AI until malware scanning and DeepSeek data handling/consent are reviewed.

## Synthetic team test data

The `output/pdf/synthetic-test-pack/` folder and `output/pdf/synthetic-test-pack.zip` contain upload-ready fictional examples for three cases: coherent profile/evidence, missing evidence, and conflicting details. Every PDF is marked `SAMPLE / NOT OFFICIAL`; no government templates or logos are used. Each case README lists profile values to enter and expected reviewer observations. Use the files only in a test environment.

To regenerate the pack, install `scripts/requirements-synthetic-test-pack.txt` into a Python environment and run `python scripts/generate_synthetic_test_pack.py`.

To bootstrap the first Business Owner, create/invite the account in the Supabase Auth dashboard and then assign the role to that exact email in the SQL Editor: `update public.profiles set role = 'business_owner' where lower(email) = lower('owner@example.com');`. Replace the example email and verify one row was updated. After the first owner exists, use the in-app team invitation flow.

Deploy `supabase/functions/invite-user` and set the `APP_SITE_URL` function secret to the application origin. The function uses Supabase's built-in `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS`, and `SUPABASE_SECRET_KEYS` (with fallback support for legacy key names); it verifies the caller and permits invitation only from a Business Owner. Secret keys never enter browser variables.

For local function development, copy `supabase/functions/.env.example` to `supabase/functions/.env`; the Supabase CLI supplies local API keys when the local stack is running. Link the CLI to the Supabase project before deploying the function, and add the application's `/login` URL to the Auth redirect allow list.

## Current unit

Customer signup/login/password recovery, role-based route guards, Business Owner invitations, multi-application profile drafts, private evidence uploads, PKR 5,000 simulated payment, rubric configuration, reviewer assignment and manual assessment, information requests, and released customer reports are implemented. AI document/pathway analysis and role dashboard aggregates are later units. Supabase migrations and role access still need live project verification.
