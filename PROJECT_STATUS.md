# PROJECT_STATUS – 03 AutoShine

**Status:** complete except the limitations below.

## Links
- Repo: https://github.com/ArmanGrigoryan/autoshine (branch `main`)
- Live demo: https://autoshine-brown.vercel.app (Vercel Hobby + Neon free Postgres, eu-central-1)
- Demo logins (fake): `owner@autoshine.demo` (owner), `staff@autoshine.demo` (staff), password `demo1234`

## Architecture
Same foundation as 01/02 (Next.js 16, `[lang]` en/nl/fr, Prisma 7 + Neon, Auth.js credentials, Zod), new domain: Package, AddOn, VehicleType (multiplier in basis points), Booking (+ BookingAddOn price snapshots), Setting (daily capacity, closed weekdays). Pure pricing/workflow rules in `src/lib/pricing.ts`; booking service in `src/lib/booking.ts` re-quotes on the server, then books inside a transaction guarded by `pg_advisory_xact_lock` per day.

## Verified (actually run)
- `npx vitest run`: 15 passed (pricing math, workflow rules, SUV detail + 2 add-ons = EUR 249.00 on the server, client price ignored, unknown package/add-on rejected, capacity 3 then FULL, cancel frees a spot, closed day and past date rejected, 5 simultaneous requests -> exactly 3 succeed, full workflow and skip rejected, activity log written).
- Playwright e2e locally: 3 passed (live estimate EUR 249.00, booking, staff login, advance to checked-in with customer page following, no step skipping, cancel; staff blocked from owner pages (redirect with forbidden flag), signed-out redirect; EN/NL/FR homepages).
- Playwright e2e against the production URL: 3 passed.
- `npm run build`, `npx tsc --noEmit`, `npx eslint src prisma` clean; `node scripts/check-i18n.mjs` ok.

## Known limitations
- No emails/payments (simulated). Date-level capacity only (no hourly slots, no bay assignment).
- Customer vehicle records beyond a free-text label are not stored; "customer vehicles" admin page not built.
- No calendar view or charts in admin (lists and counters only). Staff members as entities are not modelled (staff are login users).
- Accessibility audit / Lighthouse not run; layouts not screenshot-reviewed.
- Demo and production share one Neon database; `npx prisma db seed` resets it. E2E runs leave a few `e2e-*@example.com` customers behind.

## Next action
Project 04 (PetCare).
