# Waypoint — Relocation Assessment

A React + TypeScript application backed by Supabase. The current build contains the application foundation and an initial profile migration; customer, reviewer, and business-owner workflows will be implemented in the next approved units.

## Requirements

- Node.js 22.12 or newer
- npm
- A Supabase project for connected-backend development (the UI shell also starts without credentials)

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the Supabase project Connect panel.
3. Run `npm run dev` and open the local URL printed by Vite.

The publishable key is intended for browser use. Never put a Supabase service-role key, DeepSeek key, or other privileged secret in a `VITE_` variable.

## Database migration

Apply `supabase/migrations/202612150001_profiles.sql` to the Supabase project using the SQL Editor. It creates the fixed role type and profile records, defaults new Auth users to `customer`, and enables row-level access policies. Privileged role provisioning will be added with the identity and access unit.

## Current unit

The landing shell and Supabase connection boundary are foundation scaffolding. Signup, login, role dashboards, applications, payments, and assessments are not implemented yet.
