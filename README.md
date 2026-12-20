# Velvora — Bake Happiness

Velvora is a static, frontend-only storefront for a croissant bakery. It is built with HTML, CSS, and vanilla JavaScript, with no package manager, build step, or server-side code.

## Run locally

Open `index.html` in a modern browser. The site can also be served from this folder with any static web server. Google Fonts are loaded from Google Fonts when internet access is available; the stylesheets provide local fallback fonts.

## Storefront features

- Home page with featured products and links to the shop.
- Product catalog with category, text, and maximum-price filters, plus sorting by price or name.
- Individual product pages with product details and quantity selection.
- Cart with quantity controls, removal, and a free-delivery threshold for orders over 500 EGP.
- Checkout form that validates delivery details and records a simulated order.
- Demo registration, login, and logout flows.
- About and contact pages. The contact form displays a local confirmation; it does not send a message to a server.
- Shared header/footer, responsive navigation, toast notifications, and fallback product images.

## Admin demo

The demo admin dashboard is available at `pages/admin.html` after registering or logging in with the Admin account type. Demo Admin IDs are `VLV-ADMIN-001` and `VLV-ADMIN-002`. Role checks and dashboard data use browser localStorage only; this is a demonstration and does not provide real access security.

## Project layout

```text
index.html                 Home page
pages/                     Shop, product, cart, checkout, login, registration, about, and contact pages
css/                       Global, shared component, and page-specific styles
js/components.js           Shared header/footer, product cards, notifications, and UI behavior
js/storage.js              Browser storage for cart, demo accounts/session, and orders
js/data/products.js        Product catalog used by the home page and product details
js/                         Page-specific behavior (shop, cart, checkout, auth, etc.)
assets/images/             Product photography, artwork, logo, and fallback image
assets/croissants/         Plain-croissant gallery images
assets/icons/              Interface icons
products-reference.json    Product reference data
database/                  SQLite schema, seed data, ERD, and documentation
```

The product grid on `pages/shop.html` is currently written directly into that page; its category counts and product entries should be kept in sync with `js/data/products.js` when the catalog changes.

## Browser data and limitations

Cart contents, demo users, the signed-in session, and simulated orders are stored in the browser's `localStorage` under `velvora_*` keys. Data is local to that browser and is not shared with a business or other devices. Clearing site data removes it.

This project has no backend. Checkout does not charge a payment method or submit an order to a bakery; card fields are for interface demonstration only. Demo passwords are stored as plain text in local storage, so do not use real credentials. The newsletter and contact forms also do not transmit data. Add a secure backend and payment integration before using the site for real transactions.

## Product images

Product image paths are defined in `js/data/products.js`; the shop page also has image paths in its static product cards. Replace the corresponding files in `assets/images/` or `assets/croissants/`, keeping filenames or updating both references. Images marked with `data-fallback` use `assets/images/placeholder.svg` if loading fails.
