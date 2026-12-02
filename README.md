# Velvora — Bake Happiness

A frontend-only croissant shop built with HTML, CSS, and vanilla JavaScript. Open `index.html` directly in a browser; no server or build step is required. Google Fonts load when internet access is available; local system font fallbacks are provided.

## Structure

- `index.html`: home page
- `pages/`: shop, one page per product (`product-<id>.html`), cart, checkout, login, registration, about, and contact
- `css/`: shared design tokens/components and page styles
- `js/data/products.js`: single product catalog (`products-reference.json` is a read-only copy for reference)
- `js/storage.js`: localStorage cart, wishlist, simulated users/session, and orders
- `js/components.js`: shared header, footer, product cards, notifications
- `assets/images/`: local branded SVG product artwork and fallback
- `assets/icons/`: reserved for additional icons

## How the pages connect

The shared header and footer are injected on every page. Product actions update localStorage, so the cart count, cart, checkout, wishlist, and order confirmation work in the same browser. Checkout is a UI simulation and does not process payment. Account passwords are also stored locally for this frontend demonstration only; use a secure backend for a real store.

## Replacing artwork

Replace the matching files in `assets/images/` while keeping their names (`classic-butter.svg`, `chocolate.svg`, `almond.svg`, `pistachio.svg`, `cheese.svg`, `zaatar.svg`, `hazelnut.svg`, `strawberry.svg`, `mini-box.svg`, `cinnamon.svg`). Product photos work best at 4:3, such as 1200×900. The shared image fallback handles a missing photo. The SVG artwork is editable in any text editor.

Contact details in the footer are marked as placeholders and should be replaced with your own business contact details before launch.

## Photo credits

Product photos come from Wikimedia Commons. All are CC0 except `mini-box.jpg` ("Mini Croissants.JPG" by Ceeseven, CC BY-SA 4.0). `zaatar` and `cinnamon` still use the local SVG artwork.
