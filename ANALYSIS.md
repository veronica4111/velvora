# Velvora Codebase Analysis

## Scope and method

This is a source audit of the first-party files in the repository: HTML pages, JavaScript, CSS, the consolidated SQL file, package metadata, documentation, the product reference JSON, and the listed assets. I excluded `.env`, `.git`, and installed `node_modules` contents. I did not change or execute any existing project file, connect to Supabase, launch a browser, run tests, or inspect secrets. Page and feature statuses below distinguish code presence from runtime evidence.

## 1. Current state

No feature is marked **Working** from source inspection alone. **Partial** means an implementation exists but runtime behavior was not verified; **Not verified** means there is little meaningful behavior to assess or it depends on the live backend/browser.

| Page / feature | Status | How checked |
|---|---|---|
| Home (`index.html`) | Partial | Read markup, `home.js`, shared components and stylesheet links. Featured cards are populated from the product cache. Not opened in a browser. |
| Shop (`pages/shop.html`) | Partial | Read filters, sorting and `shop.js`; data is sourced from the product cache. Not exercised. |
| Product details (`pages/product.html`) | Partial | Read `product.js` including gallery, quantity and add-to-cart handlers. Not exercised. |
| Cart (`pages/cart.html`) | Partial | Read `cart.js` and the cart helpers in `storage.js`. Cart is browser-local; not exercised. |
| Checkout / placement (`pages/checkout.html`) | Partial | Compared its RPC call and fields to SQL `place_order`; no live order was placed. |
| Customer orders / cancellation (`pages/orders.html`) | Partial | Compared its select and cancel RPC to the SQL schema. No authenticated session or cancellation was tested. |
| Customer registration (`pages/register.html`) | Partial | Read the form and Supabase Auth calls in `auth.js`; no account was created. |
| Customer login / logout (`pages/login.html`) | Partial | Read auth handlers and shared header logout behavior. No sign-in was tested. |
| Admin login / dashboard (`pages/login.html`, `pages/admin.html`) | Partial | Read admin verification, queries, writes and SQL RPC/RLS definitions. Admin slots and live permissions were not tested. |
| Contact form | Partial | Read `contact.js` insert fields against `contact_messages`; no message was submitted. |
| Newsletter | Partial | Read shared footer form and insert into `newsletter_subscribers`; no subscription was submitted. |
| About page | Partial | Markup is present; its copy still says "warm pastry at your door," which conflicts with pickup-only. Not opened. |
| Shared header/footer, navigation and image fallback | Partial | Read `components.js` and page script references; no browser rendering check. |
| Supabase Auth, Postgres, RPC and RLS integration | Not verified | Names and access patterns were compared with SQL only. No live requests or policy tests. |

## 2. Requirements table

The prompt contains `<<< PASTE THE REQUIREMENTS HERE >>>` rather than the course requirements. Those requirements cannot be assessed without guessing. The table below records the concrete project constraints that were provided separately; **Done** means the source appears to meet the stated shape, not that runtime was proven.

| Requirement | Status | Evidence |
|---|---|---|
| Static HTML/CSS/vanilla JS with classic script tags | Done (source) | `index.html:59-65`, `pages/*.html`, `js/*.js`; no app build scripts in `package.json`. |
| Supabase Auth and logged-in customer order placement | Partial | `js/auth.js`, `js/checkout.js:163-169`, SQL `database/velvora_database.sql:260-325`. Requires live verification. |
| Pickup-only flow, bakery collection and pay at pickup | Partial | `js/checkout.js:50`, `js/orders.js:25-29`, SQL comments and no address columns in `orders`; `pages/about.html:22` still has an at-your-door phrase. |
| Order number in `VLV-xxxx` style | Done (source) | SQL `database/velvora_database.sql:59` generates `VLV-` plus sequence; checkout displays the returned number at `js/checkout.js:192`. |
| Statuses exactly match the supplied list | Done (source) | SQL enum at `database/velvora_database.sql:12`; UI list at `js/admin.js:26` and labels in `js/storage.js:150-158`. |
| No course-specific requirements pasted | Missing / unavailable | The requirements section in the request is a placeholder. |

## 3. Code vs database mismatches

Compared all direct `.from(...)` / `.rpc(...)` uses in first-party JS with `database/velvora_database.sql`.

| Area | Code | Database source | Finding |
|---|---|---|---|
| Product catalog | `products` with `categories(name)`, `is_active`, `best_seller`, `stock_quantity` | `products`, FK `category_id`, same columns and relation | Names align. |
| Profile/session | `profiles(full_name,email,role)` and `is_admin()` | Same columns and RPC | Names align. `is_admin()` errors are silently treated as customer in `storage.js`, which can hide a backend problem. |
| Place order | `place_order` args `p_customer_name`, `p_customer_phone`, `p_customer_email`, `p_notes`, `p_items`; items use `product_id` and `quantity` | SQL function has those exact argument and JSON keys | Names align. |
| Customer cancellation | `cancel_my_order({p_order_id})` | SQL `cancel_my_order(p_order_id uuid)` | Names align. |
| Admin login | `verify_admin_login({p_admin_id})` | SQL `verify_admin_login(p_admin_id text)` | Names align. |
| Dashboard | `admin_dashboard_stats()`; reads `total_orders`, `revenue`, `pending_orders`, `products`, `customers`, `messages`, `subscribers` | SQL returns those exact keys | Names align. |
| Orders and line items | Reads `orders` fields including `customer_name`, `customer_phone`, `customer_email`, `created_at`, and nested `order_items(product_name,quantity,unit_price)` | SQL defines all those columns and the FK relation | Names align. |
| Contact/newsletter | Writes `contact_messages(name,email,message)` and `newsletter_subscribers(email)` | SQL defines the same columns | Names align. |
| Order statuses | Code uses `pending`, `confirmed`, `preparing`, `ready_for_pickup`, `picked_up`, `cancelled` | SQL enum has the same values | Names align. |
| Settings | Current UI does not query `store_settings` | SQL retains an empty generic settings table and public read/admin update policies | No active mismatch; table is currently unused by storefront code. |
| Client key variable | `js/config.js` / `js/supabase-client.js` use `SUPABASE_KEY` | SQL does not define client config | Naming is internally consistent. `SUPABASE_KEY` is not a DB column/RPC. |

No concrete table, column, RPC, parameter, or status spelling mismatch was found by static comparison. This does not prove the deployed database is identical to the supplied SQL or that requests succeed.

## 4. Leftovers

### Pickup / delivery / payment copy and data

- `pages/about.html:22` says the pastry is "at your door"; this is likely old delivery-era copy and should be rewritten for collection.
- `database/velvora_database.sql:1,49` mentions removed delivery settings in comments. `store_settings` remains as an empty generic table, with policies/grants at SQL lines 403-452. No current first-party JS consumer was found.
- The rest of the checked customer copy describes pickup and payment at the bakery. No active delivery fee, address/city input, shipping workflow or online payment implementation was found in first-party app code.

### Local storage and duplicate data sources

- `js/storage.js` stores only the cart in `velvora_cart`; this is expected for the current cart implementation. The database remains authoritative for products, accounts and orders.
- Supabase Auth itself persists a session through the Supabase client; that is separate from the old app-owned user/order/message storage.
- `products-reference.json` duplicates catalog seed data in SQL and may drift. The JSON differs in image choices for at least `zaatar` and `cinnamon`; SQL is the stated source of truth.

### Candidate unused / old files

- `package.json` declares `@supabase/server`, but the static app uses the Supabase browser CDN (`@supabase/supabase-js`) and contains no server runtime. The package appears unnecessary; `package-lock.json` reflects it. This was not removed.
- No first-party test/spec files were found.
- Only `database/velvora_database.sql` is present as project SQL; no numbered migration collection or reset SQL was found. The consolidated SQL header nevertheless refers to `velvora_reset.sql`, which is absent.
- `assets/icons/heart.svg` had no reference in first-party HTML/CSS/JS. Several product SVGs and alternate image files appear to be legacy or unused because the seeded catalog mainly references JPG/WEBP files; exact use should be checked in the browser/catalog before deletion.
- `css/shop.css` is also loaded by the About page, so it is not necessarily unused as a whole. No reliable automated CSS dead-code analysis was run.
- `node_modules/` is present locally but ignored by `.gitignore`; it is installed dependency content, not app source.

## 5. Bugs and security issues (highest severity first)

Severity is based on source-level impact and is provisional until reproduced.

| Severity | Issue | Location / evidence |
|---|---|---|
| High | Cart quantity is inserted as raw HTML in checkout summary. Cart content is localStorage-controlled, so a malformed/tampered `qty` value can become markup when checkout renders. Coerce and validate quantity before interpolation. | `js/checkout.js:59`; related cart state in `js/storage.js:10-22,79-120`. |
| High | A variable named `SUPABASE_SECRET_KEY` remains in `.env.example`. It is blank, but can encourage someone to provision or expose a privileged key in a static project. Keep secret-key configuration out of frontend templates and clarify only a publishable key belongs in browser config. | `.env.example:3`. `.env` was not read. |
| Medium | Account/password changes and admin actions have no automated coverage; order placement, RLS and stock-restoration behavior are especially important and cannot be established from UI source alone. | No test/spec files or test scripts found; relevant SQL at `database/velvora_database.sql:260-377,403-481`. |
| Medium | `is_admin()` errors are swallowed and converted to role `customer`; a transient RPC failure can make a valid staff session appear non-admin without surfacing the cause. | `js/storage.js:65-72`. |
| Medium | The admin product visibility toggle, delete and status paths use generic failure messages, which make permission/schema failures hard to diagnose. | `js/admin.js:267-273,355-366,385-399`. |
| Medium | Deleting an Auth user cascades from `profiles` to `orders` (`orders.user_id ... on delete cascade`), removing order history. Confirm that this is intended retention behavior. | `database/velvora_database.sql:15,61`. |
| Low | Root README says to run SQL files numbered `01` through `07`, but only the consolidated SQL file exists. | `README.md:13-14`; actual file `database/velvora_database.sql`. |
| Low | SQL comments mention a reset SQL file absent from the repository. | `database/velvora_database.sql:3`. |
| Low | Multiple text strings display as mojibake in source views (for example arrows, punctuation and symbols). This can render incorrectly depending on actual file encoding/browser interpretation. | Examples: `index.html:28,31-36`; `pages/contact.html:19`; `js/components.js:17,28,34,55`; `js/checkout.js:52,60`. |

I did not identify a secret value or include one here. The public browser configuration was not copied into this report.

## 6. Documentation

- `README.md` describes the architecture and pickup flow but its setup section is outdated: it tells readers to execute absent numbered SQL files. It should instruct users to run `database/velvora_database.sql` once on an empty database and explain the reset/rebuild caveat based on an actual reset procedure.
- The README omits the detailed data flow, RLS boundaries, admin slot setup, stock decrement/restoration behavior, and recovery/setup troubleshooting.
- No architecture diagram or ERD exists in the inspected first-party docs. The database has a clear entity model suitable for an ERD: `profiles`, `categories`, `products`, `orders`, `order_items`, `contact_messages`, `newsletter_subscribers`, `admin_credentials`, and `admin_sessions`; `store_settings` is standalone.
- `products-reference.json` is not identified as secondary/reference-only and can be mistaken for the source of catalog truth.
- The SQL file is the main technical reference and has useful section comments, but its reset-file reference is stale.
- No API contract, browser manual test guide, automated test instructions, or deployment checklist was found.

## 7. Testing

- No project test/spec files or test command are present in `package.json`.
- No automated tests were run during this audit. This is a source-only review.
- Static checks can validate script references, required DOM IDs, SQL-vs-JS names, escaping patterns, product asset paths and syntax. A browser test with a disposable Supabase project can cover registration/login, role gating, product filters, cart persistence, checkout, order history/cancellation, stock restoration, admin status transitions, CRUD, contact and newsletter writes, and RLS denial paths.
- Runtime-only checks include actual CDN loading, credentials/configuration, deployed schema parity, real RLS behavior, Auth confirmation settings, admin slot setup, database trigger behavior, and responsive/assistive-technology rendering.

## 8. Questions / unknowns

1. What are the actual course/project requirements? The prompt has a placeholder rather than the requirement text.
2. Is deletion of a profile supposed to cascade-delete orders, or should order history remain for retention/audit?
3. Is `store_settings` intentionally retained for future generic settings, or should the schema eventually remove it?
4. Should the placeholder/stale delivery-era About copy be changed as part of a later cleanup?
5. Is `products-reference.json` intended to remain as a manually maintained reference, or should it be generated/removed to avoid divergence?
6. Does the deployed Supabase project match the consolidated SQL exactly, including its RLS policies and the three admin slot rows?
7. Does the course expect any nonfunctional mockups, accessibility targets, browser support, or deployment method beyond the technical requirements supplied here?

## Summary and suggested order of work

The repository contains a substantial static storefront wired to a consolidated Supabase schema, and the principal table/RPC/status names align by inspection. Runtime behavior, live RLS and deployed-schema parity are unverified. First obtain the missing course requirements; then fix the raw checkout quantity interpolation and remove the secret-key template variable; next reconcile README/setup and stale delivery copy; then add repeatable browser/database tests for auth, checkout, cancellation/stock and admin policies; finally decide whether the duplicate catalog reference, generic settings table and leftover assets/packages should remain.
