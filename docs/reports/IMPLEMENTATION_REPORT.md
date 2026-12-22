# Velvora Phase 2 Implementation Report

**Course:** CSE211 Web Programming  
**Institution:** Alamein International University  
**Project:** Velvora — Bake Happiness

## 1. Introduction

Velvora is a bakery storefront for browsing croissants and placing pickup orders. Phase 2 integrates the Phase 1 HTML/CSS/JavaScript interface with Supabase Auth, PostgreSQL, RPC functions, RLS and Storage. The source of truth for current behavior is the repository, especially its page scripts and [`database/velvora_database.sql`](../../database/velvora_database.sql).

The initial design was refined during implementation to improve usability and accommodate the project’s evolving requirements. The original Phase 1 design and team record are preserved separately in the [Phase 1 Design Report](PHASE_1_DESIGN_REPORT.md).

## 2. System Architecture

### 2.1 Overall architecture

The browser serves static HTML and CSS and runs vanilla JavaScript with classic script tags. Each page loads the Supabase JavaScript SDK from a CDN, configuration from `js/config.js`, the client initializer from `js/supabase-client.js`, the shared store from `js/storage.js`, shared UI from `js/components.js`, and any page-specific script. The browser communicates directly with Supabase; the repository contains no custom backend server or application REST API.

```mermaid
flowchart TD
  subgraph Client[Browser: static frontend]
    Pages[HTML pages]
    Styles[Shared and page CSS]
    Shared[storage.js and components.js]
    Feature[Auth, catalog, cart, checkout, orders and admin scripts]
    Config[SUPABASE_URL and publishable SUPABASE_KEY]
    Pages --> Shared
    Pages --> Feature
    Pages --> Styles
    Config --> SDK
  end
  SDK[Supabase JS CDN client]
  SDK --> Auth[Supabase Auth]
  SDK --> Postgres[(PostgreSQL with RLS)]
  SDK --> Functions[PostgreSQL RPC functions]
  SDK --> Bucket[product-images Storage]
  Functions --> Postgres
```

### 2.2 Frontend architecture

`index.html` is the home page. `pages/` contains shop, product detail, cart, checkout, orders, persistent order detail, login, registration, contact, about and admin pages. `css/global.css` defines design tokens, global elements and shared message behavior; `css/components.css` styles the shared header/footer and product cards. Other CSS files are scoped to page families. `js/components.js` builds the shared role-aware header, footer, product cards, toast messages and newsletter handler. Page scripts are separate classic JavaScript files.

The navigation uses ordinary relative links and query parameters, not a client-side router. Examples include `product.html?id=<product-id>` and `order.html?id=<order-uuid>`.

### 2.3 Authentication and authorization flow

Customer registration calls Supabase Auth `signUp`; a PostgreSQL trigger creates the matching `profiles` row and defaults its role to `customer`. Customer login uses `signInWithPassword`, reads the profile role, and refreshes the shared session cache. The admin form signs in through Auth and then calls `verify_admin_login(p_admin_id)`. That RPC associates the authenticated session with one configured admin slot. `is_admin()` verifies the live session and slot; admin RLS policies call this function. The `admin_credentials` and `admin_sessions` tables have no direct grants or RLS policies for browser roles.

### 2.4 Frontend–backend communication

`js/supabase-client.js` reads `window.VELVORA_CONFIG`, checks that the URL and publishable key are configured, and creates `window.velvoraDb`. Feature scripts use Supabase’s `.from(...)`, `.rpc(...)`, `.auth` and `.storage` interfaces. There is no separately implemented REST endpoint layer. User-facing database operations check returned errors and render notices or feedback.

## 3. Database Design

### 3.1 Database overview

The consolidated SQL defines PostgreSQL enums, ten application tables, a sequence, indexes, triggers, functions, grants and RLS policies. The main catalog relationships are category-to-products and orders-to-order-items. Profiles connect Auth users to application roles.

| Table | Responsibility and main relationships |
|---|---|
| `profiles` | Application profile linked one-to-one to `auth.users`; stores email, name, phone and role. |
| `categories` | Unique category names and slugs; referenced by products. |
| `products` | Catalog data, price, stock, images, gallery, ingredients, allergens and visibility. |
| `store_settings` | Generic numeric settings table; currently unused by the storefront. |
| `orders` | Customer-owned order header, order number, status, pickup customer information, notes and total. |
| `order_items` | Product-name/price snapshots and quantities belonging to an order. Product reference becomes null if a product is deleted. |
| `contact_messages` | Contact form submissions and message state. Optional profile reference becomes null when the profile is removed. |
| `newsletter_subscribers` | Unique email subscriptions. |
| `admin_credentials` | Three manually configured admin slots. Triggers map credentials to Auth profiles and prevent deleting slots. |
| `admin_sessions` | Records which Auth sessions passed admin-ID verification. |

### 3.2 Integrity, functions and access control

Constraints enforce unique category names/slugs, non-negative prices and stock, quantity from 1 to 10, valid contact/newsletter emails, order totals and product ID format. `place_order` uses the signed-in user, validates submitted customer details/items, locks active products, checks stock, decrements stock and inserts the order and item snapshots in one database function. The order number is generated from `order_number_seq` with the `VLV-` prefix.

`cancel_my_order(p_order_id)` allows the owner to cancel only a pending order. The `orders_status_guard` trigger blocks reopening cancelled orders and cancelling picked-up orders; cancellation restores stock. `admin_dashboard_stats()` returns dashboard aggregates only after `is_admin()` succeeds. `set_updated_at()` supports timestamps on profiles, products and orders. Auth user creation is handled by `handle_new_user()`.

RLS is enabled for every application table. Public users can read categories and active products and submit contact/newsletter records. Authenticated users can read their own profile, orders and order items. Admin policies control catalog writes, all-order access/status updates, message/subscriber administration and settings updates. The exact policies and grants are listed in the [Database Design](../database/DATABASE_DESIGN.md).

### 3.3 Entity relationships

`profiles.id` references Supabase-managed `auth.users.id`. A profile may own many orders and contact messages. A category has many products. An order has many order items. An order item may refer to a product; deleting the product sets that reference to null while the saved product name and price remain. An admin slot can be linked to an Auth profile and can have verified admin sessions. The full diagram is in [ERD.md](../database/ERD.md).

## 4. Technologies Used

| Layer | Implemented technology |
|---|---|
| Markup and interface | HTML5, semantic page markup, forms and native dialog on the admin page |
| Styling | CSS3, CSS custom properties, grid/flex layouts and media queries |
| Client logic | Vanilla JavaScript with classic scripts and browser APIs; no frontend framework or bundler |
| Browser database client | Supabase JS SDK `2.120.1` loaded by CDN script tags |
| Authentication | Supabase Auth email/password methods and session APIs |
| Database | Supabase PostgreSQL with enums, constraints, indexes, triggers, functions and RLS |
| Object storage | Supabase Storage bucket `product-images` for uploaded product images |
| Fonts | Google Fonts stylesheet links; shared CSS tokens name Playfair Display and DM Sans |
| Local development | VS Code Live Server is documented as the local HTTP serving method; no build command is defined |

## 5. Frontend Implementation

### 5.1 Pages and user interactions

- **Home (`index.html`, `js/home.js`)** loads active best sellers into reusable product cards.
- **Shop (`pages/shop.html`, `js/shop.js`)** renders active products and category buttons, search, sorting and a price ceiling. The filter categories derive from catalog data and include “Other”.
- **Product (`pages/product.html`, `js/product.js`)** displays product description, category, price, image gallery, quantity controls, related products and Add to Cart.
- **Cart (`pages/cart.html`, `js/cart.js`)** renders selected items, quantity controls, removal, clear-cart action and subtotal.
- **Checkout (`pages/checkout.html`, `js/checkout.js`)** validates customer name/email/phone and calls `place_order`; it is pickup-only and states that the customer collects and pays at the bakery.
- **Orders (`pages/orders.html`, `js/orders.js`)** lists the signed-in customer’s saved orders, supports refresh and pending-order cancellation, and links to details.
- **Order details (`pages/order.html`, `js/order-details.js`)** reloads an order by UUID and current user, displays items/customer/pickup details, and refreshes status.
- **Login and registration (`pages/login.html`, `pages/register.html`, `js/auth.js`)** handle customer account access and admin sign-in verification.
- **Admin (`pages/admin.html`, `js/admin.js`)** displays order/product/customer/message/subscriber views and permits protected admin actions.
- **Contact/About and shared footer** provide brand content, contact submission and newsletter subscription.

### 5.2 Responsive interface and validation

Shared and page-level CSS use media queries for compact layouts, including the hamburger navigation, responsive product grids/forms, and scrollable admin tables. JavaScript validates checkout/contact/auth inputs and admin product fields. HTML native validation remains in places such as the admin product form and newsletter form. The CSS provides shared error and success states. Source-level responsive rules were inspected; a browser/device matrix was not run as part of preparing this report.

The original report included a wishlist, but no current HTML/JS implementation or wishlist persistence was found. It is not documented as a Phase 2 feature.

## 6. Backend Implementation

### 6.1 Supabase integration and catalog CRUD

`storage.js` loads `products` joined to `categories(name)` once into a browser cache. `getProducts()` returns a synchronous clone after `VelvoraStore.ready` completes. Public RLS exposes active products; verified admins can access/manage the catalog. Admin product creation/updating upserts a category and writes product columns. Visibility changes update `is_active`; deletion removes the product and attempts image cleanup only for Storage objects no remaining product references.

### 6.2 Cart management

Cart contents are browser-local rather than stored in a database table. The guest cart uses a guest localStorage key; authenticated carts use separate keys incorporating the Supabase Auth user ID. A guest cart is merged into the account cart at the guest-to-authenticated transition and then cleared. Product and price data are resolved against the current Supabase catalog, not trusted from cart storage. On an already-authenticated startup, legacy global cart data with no trustworthy owner is quarantined rather than assigned to that account.

### 6.3 Orders

Checkout sends product IDs and quantities to `place_order`; server-side SQL calculates prices and totals and handles stock. On success, the client navigates to a persistent detail URL based on the returned order UUID. The detail script checks the current Auth user, filters the order query by both UUID and `user_id`, and is additionally constrained by RLS. Refresh does not call `place_order` and therefore does not recreate the order. Customer cancellation uses `cancel_my_order`; administrators can change status under an admin-only update policy.

### 6.4 Product image storage

`storage_images.sql` creates/updates the `product-images` bucket with a 5 MiB limit and JPEG, PNG and WEBP MIME restrictions. The bucket is public for public product URL delivery; the SQL policies restrict authenticated select/insert/update/delete object operations to `is_admin()`. The admin form validates files, shows previews, uploads to unique product-scoped paths and stores returned full public URLs in `products.image` and `products.gallery`. New uploads are removed if product saving fails. Replaced/deleted image objects are removed only when no product row refers to their URL. Existing local filenames and `../croissants/` paths remain resolvable by the shared helper. `storage_image_urls.sql` can update matching legacy file references after the corresponding objects have been uploaded; its project URL prefix must match the intended Supabase project.

## 7. Frontend–Backend Integration

The sequence below shows the principal data flow:

1. A page loads the Supabase CDN SDK and client configuration, then `VelvoraStore.ready` fetches active catalog data and checks the current Auth session/profile/admin status.
2. Product cards and details render the cached database product fields. Cart state stores IDs and quantities in the browser; the catalog supplies current names, prices and images.
3. The customer authenticates and submits checkout. `js/checkout.js` calls the database `place_order` RPC with customer details and item IDs/quantities.
4. The RPC verifies Auth, validates items/stock, creates `orders` and `order_items`, and returns the order UUID, generated order number and total.
5. The persistent order page reads the saved row under owner-filter and RLS, then displays the persisted order details and polls the status while the order is active.
6. Admin CRUD and uploads require the browser session to satisfy `is_admin()`-based RLS/storage policies. UI role gating is supplemented by database enforcement.

## 8. Conclusion

Phase 2 turns the Phase 1 bakery interface into a static client integrated with Supabase-hosted identity, data, order processing, authorization and product image storage. The main academic implementation deliverables—architecture, schema, technologies and integration—are covered here, with operational steps in the [Final Documentation](FINAL_DOCUMENTATION.md) and exact schema detail in the database documents. Runtime behavior, live project configuration and deployed RLS behavior still require verification in the target Supabase project.
