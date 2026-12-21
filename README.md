# Velvora â€” Bake Happiness

Velvora is a static, frontend-only storefront for a croissant bakery. It is built with HTML, CSS, and vanilla JavaScript, with no package manager, build step, or server-side code.

## Run locally

Run locally with VS Code Live Server (`http://127.0.0.1:5500`), not `file://`. Start Live Server from the project root so the pages can load their scripts and assets correctly. Google Fonts are loaded from Google Fonts when internet access is available; the stylesheets provide local fallback fonts.

## Storefront features

- Home page with featured products and links to the shop.
- Product catalog with category, text, and maximum-price filters, plus sorting by price or name.
- Individual product pages with product details and quantity selection.
- Cart with quantity controls, removal, and Supabase-configured delivery pricing.
- Checkout form that validates delivery details and records a simulated order.
- Demo registration, login, and logout flows.
- About and contact pages. The contact form displays a local confirmation; it does not send a message to a server.
- Shared header/footer, responsive navigation, toast notifications, and fallback product images.

## Admin demo

The admin dashboard is available at `pages/admin.html` to Supabase accounts with an admin profile role that pass the database admin verification check. Customer registration cannot create admin accounts.

## Project layout

```text
index.html                 Home page
pages/                     Shop, product, cart, checkout, login, registration, about, and contact pages
css/                       Global, shared component, and page-specific styles
js/components.js           Shared header/footer, product cards, notifications, and UI behavior
js/storage.js              Shared storefront data boundary, cart/session storage, and Supabase product/settings cache
js/                         Page-specific behavior (shop, cart, checkout, auth, etc.)
assets/images/             Product photography, artwork, logo, and fallback image
assets/croissants/         Plain-croissant gallery images
assets/icons/              Interface icons
products-reference.json    Product reference data
database/                  Supabase PostgreSQL schema, functions, RLS policies, seed data, and setup notes
```

Product catalog data and delivery settings load from the Supabase `products`, `categories`, and `store_settings` tables. See `database/README.md` for the SQL setup order.

## Browser data and limitations

Cart contents and simulated orders are stored in the browser's `localStorage` under `velvora_*` keys. Supabase Auth manages signed-in sessions. Clearing site data removes local cart and order data.

Checkout does not charge a payment method or submit an order to a bakery; card fields are for interface demonstration only. The newsletter and contact forms currently store data locally and do not transmit it to the database.

## Product images

Product image paths are stored in the Supabase `products` table. Replace the corresponding files in `assets/images/` or `assets/croissants/`, keeping the stored paths in sync. Images marked with `data-fallback` use `assets/images/placeholder.svg` if loading fails.
