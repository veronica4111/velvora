# Velvora Final Documentation
## Setup, User Guide and Technical Overview

This guide describes the current source implementation. For the original Phase 1 idea and design mockups, see the [Phase 1 Design Report](PHASE_1_DESIGN_REPORT.md).

## A. Project Setup

### A.1 Prerequisites

- A current desktop browser with JavaScript and network access for the Supabase and Google Fonts CDN requests.
- Visual Studio Code and its Live Server extension, or an equivalent static HTTP server.
- A Supabase project and permission to use its SQL Editor, Authentication, Table Editor and Storage dashboard.
- The project source files from this repository.

There is no custom server, build command, framework or package installation step for running the frontend.

### A.2 Configure Supabase

1. Open `js/config.js` and set `SUPABASE_URL` and `SUPABASE_KEY` inside `window.VELVORA_CONFIG` for the intended project. The browser key must be a publishable/anon key. Browser source and requests are visible to visitors; never use a secret/service-role key here.
2. Review Supabase Auth settings for the desired email/password registration and confirmation behavior, and add the local/deployed site origins to the Auth redirect configuration where required. The active dashboard’s exact Auth settings are external to this repository and must be checked in Supabase.
3. In the SQL Editor, run `database/velvora_database.sql` once against an empty database. It creates the enums, tables, sequence, seed categories/products, triggers, RPC functions, grants and RLS policies. It is not an upgrade script for a populated database. Its header refers to a reset script that is not in this repository; do not infer or run a reset procedure from that comment.
4. In Supabase Authentication, create the accounts to be assigned to staff slots. The SQL creates three empty `admin_credentials` rows. In the Table Editor, set each intended slot’s `admin_id`, matching `email`, and active state. Triggers associate the account and set its role. Do not add credentials to this repository.
5. For Storage uploads, run `database/storage_images.sql`. It is safe to re-run and sets the `product-images` bucket to 5 MiB and JPEG/PNG/WEBP restrictions with admin-only object policies.
6. If migrating existing local product files, upload the files using matching basenames and then review/run `database/storage_image_urls.sql`. It updates product image and gallery values only when matching bucket objects exist. Confirm its project-specific public URL prefix targets the same Supabase project. Existing local files should be retained because local fallback paths remain supported.
7. Start Live Server at the repository root and open `index.html` over HTTP. Opening pages directly using `file://` does not provide the expected web origin for Auth and relative requests.

The scripts in `database/` are not one numbered migration chain. The core schema is first; the optional image setup scripts are run afterward and have separate prerequisites. See [Database Setup](../database/DATABASE_SETUP.md).

### A.3 Run and verify

- Confirm the home page loads catalog data. A catalog/config failure is shown as a page message; check the browser console and Supabase URL/key configuration.
- Register a customer and confirm that a matching `profiles` row is created by the Auth trigger.
- Sign in, place a test order using an active product with sufficient stock, and confirm that the order appears in My Orders.
- Sign in as a configured admin and verify access to dashboard data and product operations.
- Check that uploaded product URLs render and that a non-admin cannot manage Storage objects.

These are suggested manual checks, not claims that the deployed project has passed them.

## B. User Guide

### B.1 Guest user

1. Use **Home** to see featured active products or open **Shop** to browse the catalog.
2. In Shop, search product text, sort by price/name, choose a category or adjust the maximum-price control. Categories are derived from available products and include **Other**.
3. Open a product to review details, allergens, images and related products. Choose a quantity and select **Add to Cart**.
4. Open Cart to change quantities, remove items, clear the basket or continue to checkout.
5. Checkout requires a customer session. A guest is sent to login; after login the guest cart is transferred into that customer’s cart.
6. Use Register or Log in to access an account. The shared header offers search, cart and login for guests.

There is no wishlist in the current website. It is mentioned in the original Phase 1 report but no current implementation was found.

### B.2 Customer

#### Registration and login

Create an account from Register using a name, email and password that passes the form’s client-side rule. Sign in through the customer login form. The application uses Supabase Auth; the database trigger creates the customer profile. Use the Account menu for My Orders and Log out.

#### Cart and checkout

The guest basket is stored in the browser. Once signed in, each customer’s cart is stored under a separate localStorage key associated with the Supabase Auth user ID. Guest items merge into the signed-in account cart; duplicate product quantities are combined and capped by the existing cart quantity rule. Logging out switches away from that account’s cart without deleting it. A different customer sees their own cart key.

At checkout, review cart items and enter name, email, Egyptian phone number and optional notes. Submit Place Order once. The database validates the customer and items, checks stock, calculates total, creates order records and returns an order UUID/number. The site opens the saved order details. Customers collect at the bakery and pay there; the website does not process payment.

#### Orders and tracking

Open **My Orders** to view saved orders. Pending orders can be cancelled by the customer. Select **View details** for the full persistent order view; the URL contains the saved order UUID. Refreshing or reopening that URL reads the same database order and does not create another order. The details include order number, date, items, quantities, total, customer contact/pickup information and status progress. Access is scoped to the authenticated owner and RLS.

The status labels correspond to `pending`, `confirmed`, `preparing`, `ready_for_pickup`, `picked_up` and `cancelled`. The application polls active order status. Cancellation is available only while an order is pending.

#### Logout

Open Account, choose Log out and confirm. Cancelling the confirmation keeps the account signed in. A successful logout leaves that customer’s saved cart intact under their own browser key.

### B.3 Administrator

#### Admin login and dashboard

An administrator needs an Auth account associated with one active `admin_credentials` slot. Choose **Login as Admin**, enter Auth email/password and the configured Admin ID. Auth sign-in alone does not grant admin authorization; `verify_admin_login` must verify the slot and the database later uses `is_admin()` for protected actions. The admin header exposes Dashboard and Account; the customer cart and My Orders links are hidden for admins.

The dashboard contains Orders, Products, Customers, Contact messages and Newsletter subscribers tabs. Dashboard cards are loaded from `admin_dashboard_stats`. Order rows support search/status filtering, detail view and status updates. Customer, message and subscriber data are read from their database tables; messages and subscribers can be deleted through their dashboard actions.

#### Products and categories

Select **Add product** to enter the name, category, price, description and stock and choose visibility/best-seller flags. The category select includes Classic, Chocolate, Nut, Savory, Fruit and Other, plus saved categories from existing products. Edit opens the current product category. Saving resolves/creates the category and writes its ID to `products.category_id`.

For product photos, choose a main JPEG, PNG or WEBP image (maximum 5 MB) and optional gallery files. The form previews selected images. Saving uploads to the `product-images` bucket with unique names and stores public URLs in `products.image` and `products.gallery`. Existing images stay in place if no replacement is selected. If a product write fails after upload, the frontend attempts to remove the just-uploaded objects. Replaced or deleted objects are removed only after checking that no product still refers to them.

Select Edit to update a product. Product actions can also toggle storefront visibility and delete a product after confirmation. Deleting a product is a real database operation and sets historical order item `product_id` to null through the schema’s foreign key while preserving the item name and price snapshot.

#### Order status

Choose a valid status in the Orders tab. The database trigger enforces status constraints: cancelled orders cannot be reopened and picked-up orders cannot be cancelled. Cancelling a not-yet-picked-up order through the guarded status update restores stock; customer cancellation is restricted by the `cancel_my_order` RPC to pending orders.

## C. Technical Overview

### C.1 Modules

| File/group | Responsibility |
|---|---|
| `js/config.js`, `js/supabase-client.js` | Browser Supabase configuration and client initialization. |
| `js/storage.js` | Product cache, cart persistence/ownership, session refresh, logout, image URL resolution, escaping and status labels. |
| `js/components.js` | Shared role-aware header, account menu, footer/newsletter, product cards, image fallbacks and toast messages. |
| `js/home.js`, `js/shop.js`, `js/product.js` | Catalog page behavior. |
| `js/cart.js`, `js/checkout.js` | Cart UI and order submission. |
| `js/orders.js`, `js/order-details.js` | Customer order list, cancellation and persistent order detail/status display. |
| `js/auth.js`, `js/contact.js` | Customer/admin login, registration, password visibility and contact submission. |
| `js/admin.js` | Admin summary, table data, catalog/category CRUD, Storage upload and order status actions. |
| `css/*.css` | Shared tokens and shared/page-specific styling. |
| `database/velvora_database.sql` | Main schema, seed data, functions, triggers, permissions and RLS policies. |
| `database/storage_images.sql`, `database/storage_image_urls.sql` | Optional product image bucket/policies and legacy URL conversion. |

### C.2 Database and security model

The data model and all declared columns are documented in [Database Design](../database/DATABASE_DESIGN.md), with a [Mermaid ERD](../database/ERD.md). RLS is the database authorization boundary; hiding navigation controls is not the security mechanism. A public product bucket makes object URLs publicly readable, while the bucket-management operations are limited by the policies in the Storage SQL to authenticated verified admins.

The browser stores only cart IDs/quantities per owner and the Supabase SDK manages its Auth session. Product records, account profiles, orders, order items, messages and newsletter subscribers are database-backed. Product images use public URLs for display. The product reference JSON in the repository is not imported by the running application; the database catalog is what the browser loads.

### C.3 Frontend and database integration

The browser uses the Supabase client’s table query builder and RPC methods. Catalog data is fetched into a shared cache during `VelvoraStore.ready`; page scripts consume the cache. Admin product writes use table operations under RLS, while checkout uses `place_order` rather than trusting browser prices. Order details are fetched from `orders` and related `order_items` using both the order UUID and Auth user ID. Supabase RLS independently restricts the returned rows.

## D. Troubleshooting

| Symptom | Checks supported by the code/configuration |
|---|---|
| Supabase client reports it is not configured | Check `SUPABASE_URL` and publishable `SUPABASE_KEY` are set in `js/config.js`; do not use a secret key. |
| CDN/client fails to initialize | Confirm network access to the Supabase JS CDN and inspect the browser console. |
| Catalog/checkout load error | Confirm the core SQL was run successfully, project URL/key point to the same database, and public product/category SELECT policies are present. |
| Customer cannot view orders | Confirm the customer is signed in, the order `user_id` matches that Auth account and order/order-item RLS is installed. |
| Admin login succeeds but dashboard is denied | Confirm the Auth email matches an active configured slot, its Admin ID is correct, `verify_admin_login` succeeds and the current session passes `is_admin()`. |
| Product upload fails | Confirm `storage_images.sql` was run, selected file is JPEG/PNG/WEBP and at most 5 MB, and the session has verified admin access. |
| Image URL is stored but image does not show | Check that the corresponding object exists in the `product-images` bucket or that the legacy local filename is present. Review `storage_image_urls.sql`’s project URL prefix before running it. |
| Order placement is rejected | Read the visible database message; check authenticated state, required details, phone format, active product IDs and available stock. |
| Relative links/resources fail when opened from disk | Serve the repository over HTTP with Live Server rather than using `file://`. |

Some setup details are managed outside the repository, including Supabase Auth confirmation/redirect settings and the deployed schema’s correspondence to the SQL file. Check them in the target project rather than assuming a specific value.
