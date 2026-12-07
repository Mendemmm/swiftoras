# Swiftora

Swiftora is a mobile-first shipment workspace. Operations staff create a shipment for a confirmed customer and record its delivery progress. The customer sees the same shipment and tracking history in their account. The root HTML, CSS, and JavaScript files are the original visual prototype.

## Local setup

Install Node.js 22 or newer, npm, Docker with its engine running, and the PostgreSQL `psql` client. Run these commands from the project root.

```sh
npm ci
npx supabase start
npx supabase migration up --local
npx supabase status
```

Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` to the local Project URL, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the publishable key (or legacy anon key) shown by Supabase, and `OGEX_APP_URL` to `http://localhost:3000`. Use the same hostname when opening the app and following email links. Keep any PostgreSQL password and service-role or secret keys outside the application environment.

```sh
npm run dev
```

Open `http://localhost:3000`. The local email inbox is Mailpit at `http://localhost:54324` by default. Confirm accounts and open password reset links there. Check `npx supabase status` if local ports differ.

Run a production build locally with the same environment values.

```sh
npm run build
npm start
```

To apply subsequent migrations, run `npx supabase migration up --local`. To rebuild a disposable local database from migrations and seed, run `npx supabase db reset --local`. Reset deletes local accounts and shipment data. The seed starts empty. The application has no automatic demo accounts or shipment records.

## Provision operations staff

1. Register the intended staff member using the normal sign-up flow and confirm their email.
2. As the database administrator, run the following using the local Database URL from `npx supabase status`.

```sh
export OGEX_DB_URL='YOUR_LOCAL_DATABASE_URL'
psql "$OGEX_DB_URL" -v staff_email="staff@example.test" -f supabase/provision-staff.sql
```

```powershell
$env:OGEX_DB_URL = 'YOUR_LOCAL_DATABASE_URL'
psql $env:OGEX_DB_URL -v staff_email="staff@example.test" -f supabase/provision-staff.sql
```

The command should return exactly one row showing the confirmed email and the `staff` role. If it returns zero rows, check the address and confirmation. The role takes effect on the next request. Public registration always creates a customer account.

## Verify the operational release

```sh
npm run test:db
npm run build
```

The database test applies the real migration to an isolated PostgreSQL runtime with fixtures for Supabase’s Auth schema and request roles. It checks owner and cross-customer reads, staff-only writes and lookup, direct role changes, search, atomic rollback, retry behavior, and the terminal Delivered stage.

With a local Supabase stack and the app running, use three distinct accounts and separate browser sessions.

1. Confirm the staff member, Customer A, and Customer B through Mailpit. Promote only staff using the command above. Before signing in, check that **Get Started** opens sign-in. After signing in and revisiting Welcome, it opens Recent Shipping.
2. In the staff session, choose **Create shipment** from the raised plus. Try saving with a missing field and confirm that entered values are retained. Look up Customer A’s confirmed email and save a shipment. Check that its details open with a generated tracking number and one Packed event.
3. Sign in as A and confirm the shipment appears after refresh. Search for the tracking number, origin, and destination, then try a search that has no matches. Open the shipment and use **View tracking history**.
4. Sign in as B. Confirm the empty dashboard and open A’s detail URL directly. The app should show **Shipment unavailable**. The same lookup through `POST /rest/v1/rpc/ogex_shipment_detail` with B’s access token should return `null`. The direct table reads for A’s tracking number and shipment ID should return empty results.
5. With A’s access token, call `ogex_advance_shipment` for A’s shipment and attempt to update A’s `profiles.role` via REST. Both should be denied. All authenticated calls use the project publishable key as `apikey` and the session access token as `Authorization: Bearer …`.
6. From two staff tabs with the Packed detail page open, submit **Mark as Shipped** from both. A’s next refresh should show Shipped with one new event and its timestamp. Continue to Delivered and confirm that the update form disappears. For creation retries via REST, re-send the same `p_request_id` to `ogex_create_shipment` with the same staff account. Both calls should return the same tracking number, with one Packed event.
7. Test at 320 px and 390 px. Check the dashboard, search state, tracking history, raised staff action, account navigation, and sign-out. Sign out as A, sign in as B in the same browser, and check that A’s shipment remains inaccessible, including through browser history.
8. Request a password reset and follow the newest link in Mailpit. Save a different password and verify sign-in with it.

## Hosted configuration

For a hosted Supabase project, run `npx supabase link --project-ref YOUR_PROJECT_REF` then `npx supabase db push` after authenticating as the project administrator. Set the three app environment values before building for the target environment. In Supabase Auth, enable email/password registration and email confirmation, set the Site URL to the same origin as `OGEX_APP_URL`, and allow its `/auth/callback` and `/auth/callback?flow=recovery` URLs. Use the confirmation and recovery templates under `supabase/templates/`. Configure production SMTP for confirmation and password recovery emails. Provision staff through the administrator-only database command.

Tracking history displays the timestamps and optional locations and notes entered by operations staff.
