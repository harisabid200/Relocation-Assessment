# Waypoint — Relocation Assessment

A React + TypeScript application backed by Supabase. The current build includes the application foundation and customer/staff identity and access workflows; assessment workflows are under development.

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

Apply `supabase/migrations/202612150001_profiles.sql` to the Supabase project using the SQL Editor. It creates the fixed role type and profile records, defaults new Auth users to `customer`, and enables row-level access policies.

To bootstrap the first Business Owner, create/invite the account in the Supabase Auth dashboard and then assign the role to that exact email in the SQL Editor: `update public.profiles set role = 'business_owner' where lower(email) = lower('owner@example.com');`. Replace the example email and verify one row was updated. After the first owner exists, use the in-app team invitation flow.

Deploy `supabase/functions/invite-user` and set the `APP_SITE_URL` function secret to the application origin. The function uses Supabase's built-in `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS`, and `SUPABASE_SECRET_KEYS` (with fallback support for legacy key names); it verifies the caller and permits invitation only from a Business Owner. Secret keys never enter browser variables.

For local function development, copy `supabase/functions/.env.example` to `supabase/functions/.env`; the Supabase CLI supplies local API keys when the local stack is running. Link the CLI to the Supabase project before deploying the function, and add the application's `/login` URL to the Auth redirect allow list.

## Current unit

Customer signup/login/password recovery, role-based route guards, and Business Owner invitations are implemented. Role dashboard features, applications, payments, and assessments are added in later units.
