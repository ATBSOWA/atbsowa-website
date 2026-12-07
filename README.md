# ATBSOWA Website

Website for the Australian Tenpin Bowling Seniors Organisation of Western Australia.

Live site: https://atbsowa.com.au (not yet deployed)
Staging: https://staging.atbsowa.com.au (not yet deployed)

## Stack

| Layer | Service |
|---|---|
| Source code | GitHub (this repo) |
| Database, auth, file storage | Supabase (project `mityvzrismfhliudakoe`, Sydney ap-southeast-2) |
| Build and hosting | Vercel |
| DNS and edge | Cloudflare (domain registered at GoDaddy) |
| Payments | Stripe |

Nothing in this project is built, hosted or stored on Base44. Images and documents go to Supabase Storage.

## Branch model

| Branch | Environment | URL | Supabase | Stripe |
|---|---|---|---|---|
| feature branch / PR | Vercel preview | preview URL | staging project | test mode |
| `develop` | staging | staging.atbsowa.com.au | staging project | test mode |
| `main` | production | atbsowa.com.au, www | production project | live mode |

1. Work on a feature branch. Never commit directly to `main`.
2. Push or open a PR: Vercel builds a preview automatically.
3. Merge to `develop` to promote to staging for review.
4. Merge `develop` into `main` to release. Merging is the release; nothing is copied by hand.

`main` is protected: changes arrive by pull request, and a production release needs the
Tournament Director's sign-off before merge.

## Configuration

Environment variables are set per environment in Vercel (Preview, Staging, Production).
`.env.example` lists the names with no values. Never commit real keys.

Server-only secrets (Supabase service_role key, Stripe secret key) must never reach the browser.

## Database changes

Schema changes are SQL migration files committed to this repo. Apply to staging first,
verify, then production. No ad-hoc edits to production tables.

## Deployment

Vercel deploys from this repo. Preview and staging use Stripe test keys; only the
production environment holds live keys, with its own webhook signing secret.

## The site (Design 2, "Modern Athletic")

Next.js 14 App Router, TypeScript, plain CSS (the approved design tokens), Supabase for data and auth.

    npm install
    cp .env.example .env.local   # then fill in the Supabase values
    npm run dev                  # http://localhost:3000

Public pages:

- `/` the 2027 season: hero, next round, full calendar, venues, committee, state teams, contact

Admin (committee only, separate from member accounts):

- `/admin/login` email and password
- `/admin` dashboard
- `/admin/members` register, search, add, edit, delete
- `/admin/tournaments` season list and status
- `/admin/import` upload the committee workbook, preview the diff, then commit
- `/admin/users` admin accounts and password reset emails
- `/admin/audit` every admin action

Environment variables live in Vercel per environment. Never commit them. `SUPABASE_SERVICE_ROLE_KEY` is server only.

Schema lives in `supabase/migrations/0001_init.sql`. Every table has RLS enabled with no policies, so only the
service role reaches the data. The workbook mapping and calculation rules are in `docs/workbook-data-model.md`
(branch `docs/workbook-data-model`).
