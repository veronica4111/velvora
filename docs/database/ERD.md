# Velvora Entity Relationship Diagram

This diagram follows the declared tables and foreign keys in [`database/velvora_database.sql`](../../database/velvora_database.sql). `AUTH_USERS` represents the Supabase-managed `auth.users` relation referenced by `profiles`; it is not created by the Velvora SQL file. `admin_sessions.session_id` is validated in a function against Supabase Auth sessions, but no FK is declared for it.

```mermaid
erDiagram
  AUTH_USERS {
    uuid id PK
  }
  PROFILES {
    uuid id PK "FK to AUTH_USERS.id"
    text email
    text full_name
    text phone
    user_role role
    timestamptz created_at
    timestamptz updated_at
  }
  CATEGORIES {
    smallint id PK
    text name UK
    text slug UK
  }
  PRODUCTS {
    text id PK
    smallint category_id FK
    text name
    text description
    numeric price "numeric(10,2)"
    text image
    text gallery "text[]"
    text ingredients "text[]"
    text allergens
    boolean best_seller
    boolean is_active
    integer stock_quantity
    timestamptz created_at
    timestamptz updated_at
  }
  STORE_SETTINGS {
    text key PK
    numeric value
  }
  ORDERS {
    uuid id PK
    text order_number UK
    uuid user_id FK
    order_status status
    text customer_name
    text customer_phone
    text customer_email
    text notes
    numeric total "numeric(10,2)"
    timestamptz created_at
    timestamptz updated_at
  }
  ORDER_ITEMS {
    bigint id PK
    uuid order_id FK
    text product_id FK
    text product_name
    numeric unit_price "numeric(10,2)"
    integer quantity
    numeric line_total "numeric(10,2), generated from unit_price * quantity"
  }
  CONTACT_MESSAGES {
    uuid id PK
    uuid user_id FK
    text name
    text email
    text message
    message_status status
    timestamptz created_at
  }
  NEWSLETTER_SUBSCRIBERS {
    bigint id PK
    text email UK
    timestamptz created_at
  }
  ADMIN_CREDENTIALS {
    smallint slot PK
    text admin_id UK
    text email UK
    uuid user_id FK "UNIQUE"
    boolean is_active
    timestamptz updated_at
  }
  ADMIN_SESSIONS {
    uuid session_id PK
    uuid user_id FK
    smallint slot FK
    timestamptz verified_at
  }

  AUTH_USERS ||--o| PROFILES : "identity for"
  CATEGORIES ||--o{ PRODUCTS : categorizes
  PROFILES ||--o{ ORDERS : places
  ORDERS ||--o{ ORDER_ITEMS : contains
  PRODUCTS o|--o{ ORDER_ITEMS : "optional product reference"
  PROFILES o|--o{ CONTACT_MESSAGES : submits
  PROFILES o|--o| ADMIN_CREDENTIALS : "may occupy one slot"
  PROFILES ||--o{ ADMIN_SESSIONS : verifies
  ADMIN_CREDENTIALS ||--o{ ADMIN_SESSIONS : authorizes
```

## Relationship notes

- An Auth user can have zero or one `profiles` row under the declared PK/FK, and the Auth trigger creates a profile on new-user insertion.
- `orders.user_id` is required; a profile can own multiple orders.
- Each order item must belong to an order. `product_id` is nullable and uses `ON DELETE SET NULL`; item name and unit price are snapshots.
- Contact messages can be anonymous; their profile reference is nullable and becomes null on profile deletion.
- The unique nullable `admin_credentials.user_id` permits a profile to be associated with at most one slot. Three slots are seeded.
- `store_settings` and `newsletter_subscribers` do not have FKs in this schema.
