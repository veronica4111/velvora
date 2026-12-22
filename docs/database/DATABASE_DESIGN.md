# Velvora Database Design

## 1. Database platform and source

The application uses Supabase PostgreSQL. The schema source is [`database/velvora_database.sql`](../../database/velvora_database.sql). It defines application tables, enums, sequence, constraints, indexes, triggers, stored functions, grants and RLS. Product image bucket policies are separately defined in [`database/storage_images.sql`](../../database/storage_images.sql); legacy URL conversion is in [`database/storage_image_urls.sql`](../../database/storage_image_urls.sql).

The schema file runs inside a transaction and inserts starting categories/products and any Auth users’ missing profiles. It is intended to run once against an empty project; it is not an in-place upgrade script.

## 2. Tables and columns

Types below use PostgreSQL names. `NULL` means nullable; defaults are given where relevant.

### `profiles`

| Column | Type | Key / constraint |
|---|---|---|
| `id` | uuid | PK; FK to `auth.users(id)` with `ON DELETE CASCADE` |
| `email` | text | Nullable |
| `full_name` | text | NOT NULL, default empty string |
| `phone` | text | Nullable |
| `role` | `user_role` | NOT NULL, default `customer` |
| `created_at` | timestamptz | NOT NULL, default `now()` |
| `updated_at` | timestamptz | NOT NULL, default `now()`; maintained by trigger |

`user_role` values are `customer` and `admin`. New Auth users receive a profile with the customer role through a trigger.

### `categories`

| Column | Type | Key / constraint |
|---|---|---|
| `id` | smallint | PK, generated identity |
| `name` | text | NOT NULL, UNIQUE |
| `slug` | text | NOT NULL, UNIQUE |

### `products`

| Column | Type | Key / constraint |
|---|---|---|
| `id` | text | PK; check `^[a-z0-9-]+$` |
| `category_id` | smallint | NOT NULL; FK to `categories(id)` |
| `name` | text | NOT NULL |
| `description` | text | NOT NULL, default empty string |
| `price` | numeric(10,2) | NOT NULL, check non-negative |
| `image` | text | NOT NULL, default `placeholder.svg` |
| `gallery` | text[] | NOT NULL, default empty array |
| `ingredients` | text[] | NOT NULL, default empty array |
| `allergens` | text | NOT NULL, default empty string |
| `best_seller` | boolean | NOT NULL, default false |
| `is_active` | boolean | NOT NULL, default true |
| `stock_quantity` | integer | NOT NULL, default 100, check non-negative |
| `created_at` | timestamptz | NOT NULL, default `now()` |
| `updated_at` | timestamptz | NOT NULL, default `now()`; maintained by trigger |

### `store_settings`

| Column | Type | Key / constraint |
|---|---|---|
| `key` | text | PK |
| `value` | numeric | NOT NULL |

This generic numeric settings table exists in SQL but is not queried by current frontend code.

### `orders`

| Column | Type | Key / constraint |
|---|---|---|
| `id` | uuid | PK, default `gen_random_uuid()` |
| `order_number` | text | NOT NULL, UNIQUE; default `VLV-` plus `order_number_seq` |
| `user_id` | uuid | NOT NULL; FK to `profiles(id)` with `ON DELETE CASCADE` |
| `status` | `order_status` | NOT NULL, default `pending` |
| `customer_name` | text | NOT NULL |
| `customer_phone` | text | NOT NULL |
| `customer_email` | text | Nullable |
| `notes` | text | Nullable |
| `total` | numeric(10,2) | NOT NULL, default 0, check non-negative |
| `created_at` | timestamptz | NOT NULL, default `now()` |
| `updated_at` | timestamptz | NOT NULL, default `now()`; maintained by trigger |

`order_status` values are `pending`, `confirmed`, `preparing`, `ready_for_pickup`, `picked_up` and `cancelled`.

### `order_items`

| Column | Type | Key / constraint |
|---|---|---|
| `id` | bigint | PK, generated identity |
| `order_id` | uuid | NOT NULL; FK to `orders(id)` with `ON DELETE CASCADE` |
| `product_id` | text | Nullable; FK to `products(id)` with `ON DELETE SET NULL` |
| `product_name` | text | NOT NULL; order-time name snapshot |
| `unit_price` | numeric(10,2) | NOT NULL, check non-negative; order-time price snapshot |
| `quantity` | integer | NOT NULL, check from 1 through 10 |
| `line_total` | numeric(10,2) | Generated as `unit_price * quantity` |

### `contact_messages`

| Column | Type | Key / constraint |
|---|---|---|
| `id` | uuid | PK, default `gen_random_uuid()` |
| `user_id` | uuid | Nullable; FK to `profiles(id)` with `ON DELETE SET NULL` |
| `name` | text | NOT NULL; length 1–120 characters |
| `email` | text | NOT NULL; email-shaped regex check |
| `message` | text | NOT NULL; length 1–2000 characters |
| `status` | `message_status` | NOT NULL, default `new` |
| `created_at` | timestamptz | NOT NULL, default `now()` |

`message_status` values are `new`, `read` and `replied`.

### `newsletter_subscribers`

| Column | Type | Key / constraint |
|---|---|---|
| `id` | bigint | PK, generated identity |
| `email` | text | NOT NULL, UNIQUE; email-shaped regex check |
| `created_at` | timestamptz | NOT NULL, default `now()` |

### `admin_credentials`

| Column | Type | Key / constraint |
|---|---|---|
| `slot` | smallint | PK; check from 1 through 3 |
| `admin_id` | text | Nullable, UNIQUE; when set length 3–64 |
| `email` | text | Nullable, UNIQUE |
| `user_id` | uuid | Nullable, UNIQUE; FK to `profiles(id)` with `ON DELETE SET NULL` |
| `is_active` | boolean | NOT NULL, default true |
| `updated_at` | timestamptz | NOT NULL, default `now()` |

Three empty slots are inserted by the schema. A trigger resolves a configured email to an existing profile and updates that profile’s role. Slot rows cannot be deleted by the trigger rule.

### `admin_sessions`

| Column | Type | Key / constraint |
|---|---|---|
| `session_id` | uuid | PK; stores the verified Supabase Auth session ID |
| `user_id` | uuid | NOT NULL; FK to `profiles(id)` with `ON DELETE CASCADE` |
| `slot` | smallint | NOT NULL; FK to `admin_credentials(slot)` with `ON DELETE CASCADE` |
| `verified_at` | timestamptz | NOT NULL, default `now()` |

## 3. Relationships

- Supabase Auth user 1 — 0..1 profile, joined by profile primary key.
- Category 1 — many products.
- Profile 1 — many orders.
- Order 1 — many order items.
- Product 1 — 0..many order items; deleting a product nulls the reference while preserving order-time name and unit price.
- Profile 1 — 0..many contact messages; deleting a profile nulls the optional reference.
- Profile 1 — 0..1 admin credential slot through the unique nullable `user_id`.
- Profile 1 — many admin sessions; admin slot 1 — many admin sessions.

`store_settings` and `newsletter_subscribers` have no foreign-key relationships. `admin_sessions.session_id` is checked against Supabase’s `auth.sessions` by `is_admin()`; the declared table does not itself define a foreign key to that managed table.

## 4. Indexes and sequence

| Object | Definition / use |
|---|---|
| `products_category_idx` | Index on `products(category_id)` |
| `orders_user_idx` | Index on `orders(user_id)` |
| `orders_status_idx` | Index on `orders(status)` |
| `order_items_order_idx` | Index on `order_items(order_id)` |
| `order_number_seq` | Starts at 1001; generates the numeric suffix in order numbers |

Primary-key and unique constraints also create their normal supporting indexes.

## 5. Functions and triggers

| Function / trigger | Purpose |
|---|---|
| `set_updated_at()` and `trg_profiles_updated`, `trg_products_updated`, `trg_orders_updated` | Set `updated_at` to the current time before row updates. |
| `handle_new_user()` and `on_auth_user_created` | Create a customer profile after an Auth user is inserted. |
| `admin_credentials_before()` / `trg_admin_cred_before` | Normalize admin ID/email, resolve the email to an existing profile and reject unknown emails. |
| `admin_credentials_after()` / `trg_admin_cred_after` | Set or restore profile role when a slot changes. |
| `admin_credentials_no_delete()` / `trg_admin_cred_nodel` | Refuse deletion of admin slots. |
| `is_admin()` | Return true only for the active, verified admin Auth session/slot. Used by admin RLS and dashboard RPC. |
| `verify_admin_login(p_admin_id text)` | Validate the signed-in Auth user against a configured active slot and record the session. |
| `place_order(p_customer_name, p_customer_phone, p_customer_email, p_notes, p_items)` | Validate customer/items, use database prices, lock/check stock, reduce stock and create order plus line items atomically. Returns JSON with order `id`, `order_number` and `total`. |
| `orders_status_guard()` / `trg_orders_status_guard` | Prevent reopening cancelled orders and cancelling picked-up orders; restore stock when a status changes to cancelled. |
| `cancel_my_order(p_order_id uuid)` | Allow the current customer to cancel their own pending order. |
| `admin_dashboard_stats()` | Return totals only to a verified admin. |

## 6. Grants and Row Level Security

RLS is enabled on all ten application tables. Table grants and policies work together: a grant alone does not bypass RLS.

| Table | Policies / effective purpose from SQL |
|---|---|
| `profiles` | Authenticated select own profile or admin; update own profile only. Column grants permit `full_name` and `phone`, not role changes. |
| `categories` | Public read; verified admin has write access. |
| `products` | Public/authenticated read of active products (admins can read all); verified admin insert/update/delete. |
| `store_settings` | Public read; verified admin update. |
| `orders` | Authenticated owner or admin select; verified admin update. Direct insert is not granted; creation is through `place_order`. |
| `order_items` | Authenticated select when the related order is owned by the user or accessible to an admin. No direct insert grant. |
| `contact_messages` | Anyone can insert; only verified admin can select/update/delete. |
| `newsletter_subscribers` | Anyone can insert; only verified admin can select/delete. |
| `admin_credentials` | No browser grants or policies. |
| `admin_sessions` | No browser grants or policies. |

### Storage policies

`storage_images.sql` creates a **public** `product-images` bucket with maximum file size 5,242,880 bytes and allowed MIME types `image/jpeg`, `image/png`, `image/webp`. Its Storage object select/insert/update/delete policies require the bucket ID and `public.is_admin()`. Public bucket URLs are intended for product display, so public URL delivery should not be confused with private object management. The frontend’s live Storage permissions were not independently tested.

## 7. Database support for application features

- Catalog reads use `products` joined to `categories`; the client caches the rows after `VelvoraStore.ready`.
- Admin CRUD writes products and category rows under `is_admin()` policies.
- Auth profiles connect Supabase Auth identities to application roles.
- Order RPC functions centralize validation, totals, stock changes, cancellation and status constraints.
- Order snapshots keep item name/price available if a catalog product is later deleted.
- Contact and newsletter forms insert into their respective tables; admin views are RLS-protected.
- Supabase Storage stores uploaded product image objects; PostgreSQL stores their URLs in product image columns.

For execution order and manual configuration, see [DATABASE_SETUP.md](DATABASE_SETUP.md). The [ERD](ERD.md) visualizes the relationships.
