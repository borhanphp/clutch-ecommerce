# Clutch

A clothing store for Bangladesh with a staff dashboard. Next.js 16, Supabase (Postgres, Auth, Storage), Tailwind 4.

Without any setup, `npm run dev` shows the storefront with sample products, read only. Accounts, checkout and the dashboard need Supabase.

## Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Copy `.env.example` to `.env.local` and fill in the three Supabase values from Project Settings > API Keys.
3. Create the tables and sample products:

   ```
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push --include-seed
   ```

   Or paste each file in `supabase/migrations` into the SQL editor, in order, then `supabase/seed.sql`. To start with an empty shop, leave the seed out.
4. In Authentication > URL Configuration, set the Site URL and add `http://localhost:3000/auth/confirm**` (and the same for your live domain) to the redirect URLs.
5. Run `npm run dev`, sign up at `/signup`, confirm your email, then make yourself an admin:

   ```
   npm run make-admin -- you@example.com
   ```

6. Open `/admin`. Set delivery fees and contact details under Settings.

## Online payment

Cash on delivery works straight away. For cards, bKash and Nagad, add `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD`. Start with a sandbox store and `SSLCOMMERZ_MODE=sandbox`; switch to `live` after a full test purchase.

- The server must be reachable from the internet for SSLCommerz to report payments. `NEXT_PUBLIC_SITE_URL` has to be that public address.
- Set the IPN URL in the SSLCommerz panel to `https://YOUR_DOMAIN/api/payments/sslcommerz/ipn`.
- Unpaid online orders hold stock for 30 minutes. New orders trigger a cleanup of old ones. For a quiet shop, also call `/api/cron/expire-orders` every few minutes with the header `Authorization: Bearer YOUR_CRON_SECRET`.
- Refunds are sent from the SSLCommerz panel, then recorded on the order.

## Before going live

- Set every variable from `.env.example` on the host. Keep `SUPABASE_SECRET_KEY` and the SSLCommerz password out of the browser and out of git.
- Replace the sample products and the placeholder photos in `public/photos` (listed in `CREDITS.md` there), and check the size guide in `src/app/(store)/help/sizes/page.tsx` against your own garments.
- Set up custom SMTP in Supabase. Its built-in email is limited to a few messages an hour.
- Write terms, privacy and refund policies. SSLCommerz asks for them before approving a live store.
- The store's name is in `src/lib/site.ts`, the home page photos and headlines in `src/lib/editorial.ts`, and the colours and type in `src/app/globals.css`.

## How it works

Rules about money and stock live in Postgres (`supabase/migrations/*_functions.sql`), so no page or request can get around them.

- Checkout sends variant ids and quantities. `place_order` locks the stock, works out the price itself, and refuses if the total differs from what the customer saw.
- Retrying a submitted order returns the same order, so a double click can't buy twice.
- A payment counts only after SSLCommerz's own API confirms its transaction, amount and currency. Wrong amounts, duplicate payments and payments for cancelled orders are flagged under Needs attention.
- Row level security is on for every table. Customers can't read order tables directly; the server hands them the columns they should see.
- Staff handle orders, products and stock. Admins also manage settings, codes and the team.

## Commands

| | |
|---|---|
| `npm run dev` | Development server |
| `npm run build`, `npm start` | Production build and server |
| `npm test` | Database rules and access, on an in-process Postgres. No Supabase needed |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm run make-admin -- EMAIL` | Give an account the admin role |
| `npm run sample-catalog` | Regenerate the seed from the sample products |
