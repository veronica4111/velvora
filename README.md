# Velvora ? Bake Happiness

Velvora is a static bakery storefront built with HTML, CSS, and vanilla JavaScript. It uses classic script tags and Supabase for authentication and data; there is no build step.

## Phase 2 architecture

The browser uses Supabase Auth for customer and staff sessions. PostgreSQL stores the catalog, profiles, orders, order items, contact messages, and newsletter subscriptions. Row-level security (RLS) controls database access. RPC functions handle order placement (`place_order`), customer cancellation (`cancel_my_order`), dashboard totals (`admin_dashboard_stats`), and staff login verification (`verify_admin_login`). The browser config contains the project URL and publishable key only.

## Pickup flow

Customers register or sign in, place an order, and receive an order number in the `VLV-xxxx` format. They collect the order at the bakery and pay there.

## Run locally

1. Open the project root in VS Code and run it with the Live Server extension. Do not open pages with `file://`.
2. Set the Supabase project URL and publishable key in `js/config.js`.
3. In the Supabase SQL Editor, run the SQL files in `database/` in numeric order from `01` through `07`.
4. Fill the three admin slots manually in Supabase. Do not put admin IDs, emails, or passwords in this repository.

## Project layout

- `index.html` and `pages/`: storefront and account pages
- `css/`: shared and page-specific styles
- `js/`: classic-script storefront, auth, and admin behavior
- `assets/`: product photography, artwork, logo, and fallback image
- `database/`: schema, functions, policies, seed data, admin auth, pickup migration, and stock restoration SQL

Product image paths are stored in the Supabase `products` table. Keep the corresponding files in `assets/images/` or `assets/croissants/` in sync. Images marked with `data-fallback` use `assets/images/placeholder.svg` if loading fails.
