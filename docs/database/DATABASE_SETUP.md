# Velvora Database and Supabase Setup

This guide references existing SQL; it does not execute it. Do not run the core schema against a populated project unless you have prepared and reviewed a separate migration plan.

## 1. Prepare a Supabase project

1. Create or select the Supabase project for the application.
2. Confirm project Auth email/password settings and allowed site/redirect origins for local Live Server and the deployed site. Confirmation behavior is controlled by the Supabase project and must be verified there.
3. In repository `js/config.js`, enter the target project URL and its publishable/anon browser key as `SUPABASE_URL` and `SUPABASE_KEY`. Those values are visible in browser code; do not use a service-role/secret key. No `.env` file is required by the static site.
4. Start the frontend over HTTP using VS Code Live Server. Confirm the selected Supabase project and frontend configuration refer to the same environment before running SQL.

## 2. Run the consolidated database SQL

Run [`../../database/velvora_database.sql`](../../database/velvora_database.sql) in Supabase SQL Editor once against an empty database. It contains:

- Enums for roles, order status and contact message status.
- Ten public-schema application tables, sequence, indexes and starting catalog rows.
- Profile/admin/order functions and triggers.
- Grants and RLS policies.

It uses `CREATE TYPE` and `CREATE TABLE` statements without an upgrade-safe wrapper. It is therefore not safe to rerun against the created schema. The file comment mentions `velvora_reset.sql`, but that reset file is absent from this repository; do not run an assumed reset process.

### Admin slot configuration

The schema inserts exactly three empty `admin_credentials` slots. To configure staff:

1. Create each intended staff account in Supabase Authentication so the Auth user and profile exist.
2. In Supabase Table Editor, fill a slot’s `admin_id` and matching `email`, keeping `is_active` enabled as appropriate.
3. Let the database trigger resolve `user_id` from the matching profile. Do not manually change `profiles.role` through the frontend.
4. Sign in through the Admin login form and verify the configured Admin ID. The app calls `verify_admin_login`; protected actions then use `is_admin()` and RLS.

Do not put real admin identifiers, emails or passwords into documentation, source, or public repository files.

## 3. Product image Storage setup (optional but required for uploads)

1. Run [`../../database/storage_images.sql`](../../database/storage_images.sql) after the core schema so `public.is_admin()` exists. The script upserts `product-images`, sets a 5 MiB limit, allows JPEG/PNG/WEBP and drops/recreates its four object policies. It is designed to be rerun.
2. The bucket is public for image URL delivery. The policies gate object operations by bucket and verified admin status. Ensure the project’s Storage settings reflect the intended policy.
3. Admins can upload new product images from the Dashboard once the bucket and account are configured.

### Optional migration of existing local image values

The code supports old local image filenames/paths; local assets are not automatically copied to Storage. If moving them:

1. Upload image objects to `product-images` with filenames matching the basenames stored in product rows. The seeded SQL catalog refers to `classic-butter.jpg`, `chocolate.jpg`, `almond.jpg`, `pistachio.jpg`, `cheese.jpg`, `zaatar.webp`, `hazelnut.jpg`, `strawberry.jpg`, `mini-box.jpg`, `cinnamon.webp`, and `../croissants/croissant-3.webp`, with the plain product gallery also referring to `croissant-2.webp` and `croissant-1.webp` under that legacy path.
2. Inspect [`../../database/storage_image_urls.sql`](../../database/storage_image_urls.sql). It updates `products.image` and each gallery entry only when a matching object exists; it is safe to re-run for those matches.
3. The current SQL file contains a project-specific public URL prefix even though its comment says to replace a placeholder. Confirm that prefix matches the target project and edit the SQL file locally if it does not. This guide does not expose the project URL.
4. Run the URL script and inspect its result query. Keep local source images; the site’s resolver still supports legacy local names and `../croissants/` paths.

## 4. Browser setup and verification

1. Open the repository root in VS Code and run Live Server. Visit the root `index.html` through the local HTTP origin.
2. Check the browser console for Supabase configuration/client initialization errors.
3. Verify that active products and public categories load; inactive products should not be visible to ordinary customers.
4. Register a test customer, then inspect the created Auth user and corresponding profile.
5. Configure an admin slot and test the admin login separately.
6. Submit a test order with an active product and sufficient stock. Verify the `orders` row and `order_items` rows, then open the order detail URL and refresh it.
7. Test access with a second customer and confirm another customer’s order is unavailable. This requires a live Auth/Supabase environment; source review alone does not prove deployed RLS.
8. Test product image upload and customer denial of upload/delete against the configured Storage policies.

## 5. SQL inventory

| File | When to use | Notes |
|---|---|---|
| `database/velvora_database.sql` | First, once on an empty project | Main schema, functions, policies and seed catalog. Not an upgrade script. |
| `database/storage_images.sql` | After the main schema | Optional public product bucket and admin object policies; safe to re-run. |
| `database/storage_image_urls.sql` | After files are uploaded to that bucket | Rewrites matching legacy image values to public URLs; confirm the embedded project-specific URL prefix first. |

There is no numbered `01`–`07` sequence in the current repository.
