# Velvora — Bake Happiness

Velvora is a static bakery storefront for browsing and ordering croissants for pickup. It is the CSE211 Web Programming project at Alamein International University. The browser application uses HTML, CSS and vanilla JavaScript; Supabase provides authentication, PostgreSQL data, RPC functions and product image storage.

## Project overview

The project addresses the need for a clear, convenient way to browse a bakery catalog and prepare an order before visiting the bakery. Guests can browse and build a cart. A customer signs in to submit an order, receives a `VLV-` order number, then collects the order and pays at the bakery. Administrators manage the catalog and order status from a protected dashboard.

The original Phase 1 concept and visual direction are preserved in the design report. The current website described here follows the implemented source code.

### Objectives and target users

- Present bakery products with photographs, descriptions, prices and ingredients/allergen details.
- Support search, sorting, category and price filtering, cart management and authenticated checkout.
- Give customers persistent order records and status details.
- Give verified administrators catalog, order, message and subscriber management tools.
- Serve bakery lovers, busy individuals, online shoppers, and young adults and students, as identified in the Phase 1 report.

### Main features and roles

| Role | Current capabilities |
|---|---|
| Guest | Browse, search and filter active products; view product details; use a guest cart; register or log in; submit contact and newsletter forms. |
| Customer | All guest browsing features; user-specific cart; place a pickup order; view, refresh and cancel eligible pending orders; open persistent order details. |
| Verified admin | Sign in with an Auth account and configured admin slot; view dashboard summaries, customers, orders, messages and subscribers; manage products, categories, product images and order status. |

There is no wishlist feature in the current source, although wishlist functionality appeared in the original Phase 1 concept. The site has no delivery, shipping or online payment flow.

## Architecture

The project is a static frontend. Classic scripts call Supabase directly through the browser SDK; there is no custom application server or separately hosted REST API in this repository. PostgreSQL functions provide operations that require server-side authority, including order placement and admin verification.

```mermaid
flowchart LR
  Browser[Static HTML, CSS and vanilla JavaScript]
  CDN[Supabase JS browser SDK via CDN]
  Auth[Supabase Auth]
  DB[(Supabase PostgreSQL)]
  RPC[PostgreSQL RPC functions]
  Storage[Supabase Storage product-images bucket]
  Browser --> CDN
  CDN --> Auth
  CDN --> DB
  CDN --> RPC
  CDN --> Storage
  DB --> RLS[Row Level Security policies]
  RPC --> DB
```

`js/config.js` supplies the Supabase project URL and publishable browser key through `window.VELVORA_CONFIG`; `js/supabase-client.js` creates `window.velvoraDb`. Never place a secret/service-role key in browser configuration.

## Technologies

| Area | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript, classic `<script>` tags |
| Browser SDK | `@supabase/supabase-js` loaded from a CDN |
| Backend services | Supabase Auth, PostgreSQL, RPC functions, Row Level Security and Storage |
| Fonts | Google Fonts requested by the HTML; shared CSS tokens use Playfair Display and DM Sans |
| Local development | Visual Studio Code Live Server; no build step is required |

## Run locally

1. Create or use a Supabase project and configure its Auth settings for the project’s registration/login flow.
2. Set `SUPABASE_URL` and the **publishable** `SUPABASE_KEY` in `js/config.js`. Do not put a secret key in frontend code.
3. In the Supabase SQL Editor, run [`database/velvora_database.sql`](database/velvora_database.sql) once against an empty project.
4. For product uploads, run [`database/storage_images.sql`](database/storage_images.sql). Upload any legacy local product images that should be moved to Storage. Run [`database/storage_image_urls.sql`](database/storage_image_urls.sql) only after the bucket and matching files exist, and review its project URL prefix for the intended Supabase project.
5. Create the Auth accounts for the three staff slots and fill the empty `admin_credentials` rows manually in Supabase. Keep IDs, emails and passwords out of source control and documentation.
6. Open the project folder in VS Code, start Live Server at the repository root and visit `index.html` through the local HTTP server. Do not open HTML files with `file://`.

The consolidated database SQL is not an idempotent migration and is intended for an empty database. The two Storage scripts have their own ordering and prerequisites described in the database setup guide.

## Project structure

```text
index.html                 Home page
pages/                     Shop, product, cart, checkout, order, account and admin pages
css/                       Shared and page-specific styles
js/                        Supabase setup, storage, shared components and page logic
assets/                    Logo, static artwork, fallback and legacy local product images
database/                  Consolidated schema and optional Storage SQL scripts
docs/                      Phase reports, user guide, database docs and presentation outline
```

## Documentation

- [Documentation index](docs/README.md)
- [Phase 1 design report](docs/reports/PHASE_1_DESIGN_REPORT.md)
- [Phase 2 implementation report](docs/reports/IMPLEMENTATION_REPORT.md)
- [Final user and technical documentation](docs/reports/FINAL_DOCUMENTATION.md)
- [Database design](docs/database/DATABASE_DESIGN.md)
- [ERD](docs/database/ERD.md)
- [Database setup](docs/database/DATABASE_SETUP.md)
- [Presentation outline](docs/presentation/PRESENTATION_OUTLINE.md)

## Verification note

The documentation reflects repository source and the supplied Phase 1 report and CSE211 project description. Live Supabase behavior, deployed schema parity, account configuration and browser rendering require verification in the project’s Supabase environment and a browser.
