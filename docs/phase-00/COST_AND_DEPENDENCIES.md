# ILP-00-03 — Cost, limits and dependencies

Checked: 2026-12-21 against official provider documentation (sources at the end). Provider terms
change; re-check before go-live (Phase 11).

## 1. Supabase Free
| Item | Limit | Impact on Iron Log Pro |
|---|---|---|
| Database size | 500 MB | Estimate (4 sessions/week, ~25 sets each): ~5 200 set rows/year plus logs — far below 1% of the limit. |
| File storage | 1 GB | Optimised WebP ~300 KB × 3 views, weekly ≈ 47 MB/year (assumption). Fine for 10+ years at that rate. |
| Egress | 5 GB / month (+5 GB cached) | Photos cached locally; sync is delta-based. Fine. |
| MAU | 50 000 | One user. |
| Active projects | 2 | No separate staging project (already the plan). |
| Inactivity pause | Paused after 1 week of low activity | **Risk R-01**: after a week without use the API is unavailable until the owner resumes it in the Dashboard. The offline-first app keeps working locally; sync shows an error with a clear Hungarian message. Optional keep-alive job is an owner decision (not implemented by default). Docs disagree on the restore window (90 days vs 1 year). |
| Backups | No automatic backups on Free | App-level versioned JSON backup (ILP-02-07) is the only backup → owner should export regularly. |

## 2. Supabase Auth — email OTP code
- Code flow: `signInWithOtp({ email, options: { shouldCreateUser: false } })` →
  `verifyOtp({ email, token, type: 'email' })`. Default expiry 1 h (configurable); one request
  per user per 60 s by default.
- The e-mail must contain `{{ .Token }}` and **no link** in both the *Magic link or OTP* and
  *Confirm sign up* templates, otherwise the link still works.
- **Blocker B-01 (Phase 02):** the built-in e-mail provider sends at most 2 e-mails/hour, only
  to project team addresses; and since 2026-06-03 *new* Free projects on the built-in provider
  cannot edit e-mail templates. A project created before 2026-06-03 keeps template editing.
  Consequences:
  - If the owner **creates a new project** (or deletes and recreates it): a custom SMTP provider is
    required to put the code in the e-mail → needs owner approval (free tiers exist, e.g. Resend,
    Brevo; only the owner's e-mail address and the code pass through it, no fitness data).
  - If the owner **keeps the existing project** (created before 2026-06-03) and only deletes its
    contents: the template can be edited; the 2 e-mails/hour cap and team-only recipient remain
    (acceptable for one owner who is a team member, but tight during testing).
  - Recommendation: keep the existing project, and decide on custom SMTP before Phase 02.

## 3. Supabase Data API with a custom schema
- Schema `pro` must be added to *Exposed schemas* (Dashboard → Data API settings) and needs
  explicit grants; client created with `db: { schema: 'pro' }`.
- Supabase changed defaults on 2026-04-28 so new `public` tables are no longer auto-exposed;
  this does not affect custom schemas, and our migrations use explicit grants anyway.

## 4. Vercel Hobby
- Free, restricted to **non-commercial personal use** — matches a private single-user app.
- Hobby teams that exceed included usage can be paused; a static PWA with no server functions
  uses very little. No serverless functions are planned.

## 5. GitHub Free
- Unlimited private repositories with a limited feature set; Actions: 2 000 minutes/month for
  private repos (Linux runner). Estimated CI run ~3–4 min → ~500 runs/month headroom.
- **Risk R-02:** protected branches / required checks for *private* repositories are listed as a
  GitHub Pro feature. "Deploy `main` only after validation" therefore cannot be enforced by branch
  protection on Free. Mitigation: owner runs `npm run verify` before pushing (optionally via a
  local git `pre-push` hook shipped as an opt-in script) and Vercel deploys only what is pushed.
  Alternative needing approval: GitHub Pro (paid).

## 6. npm dependencies (latest versions on 2026-12-21; to be pinned in Phase 01)
| Package | Version | License | Note |
|---|---|---|---|
| react / react-dom | 19.3.1 | MIT | |
| typescript | 7.1.2 | Apache-2.0 | **R-03:** TS 7 is the new native compiler; verify typescript-eslint / shadcn / Vite type plugin compatibility in Phase 01, fall back to latest 5.x/6.x if needed. |
| vite / @vitejs/plugin-react | 8.4.5 / 6.3.1 | MIT | |
| tailwindcss / @tailwindcss/vite | 4.3.5 | MIT | |
| shadcn (CLI) | 4.24.1 | MIT | Components are copied into the repo. |
| @supabase/supabase-js | 2.121.0 | MIT | |
| idb (or dexie 4.4.7) | 8.0.4 | ISC (Apache-2.0) | Decision in ILP-02-04; `idb` preferred (small, explicit). |
| vite-plugin-pwa | 2.0.0 | MIT | |
| zod | 4.6.7 | MIT | Boundary validation. |
| react-router | 8.5.5 | MIT | |
| recharts | 3.11.3 | MIT | Phase 07. |
| vitest / jsdom / @testing-library/react / fake-indexeddb | 5.1.2 / 31.3.0 / 16.3.3 / 6.2.9 | MIT / MIT / MIT / Apache-2.0 | |
| eslint | 10.17.0 | MIT | |
All are free and open source. No paid service, no external AI, no analytics SDK.

## 7. Paid services
None required. Items needing an explicit owner decision: custom SMTP provider (free tier, B-01),
optional keep-alive job (R-01), GitHub Pro (optional, R-02).

## Sources
- https://supabase.com/pricing · https://supabase.com/docs/guides/platform/billing-on-supabase
- https://supabase.com/docs/guides/platform/free-project-pausing
- https://supabase.com/docs/guides/auth/rate-limits · https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier
- https://supabase.com/docs/guides/auth/auth-email-passwordless
- https://supabase.com/docs/guides/api/using-custom-schemas
- https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically
- https://vercel.com/docs/plans/hobby · https://vercel.com/docs/limits/fair-use-guidelines
- https://docs.github.com/en/billing/concepts/product-billing/github-actions
- https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- npm registry (`npm view <pkg> version license`)
