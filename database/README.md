# Database setup files

Run the SQL files in order in the Supabase SQL Editor after creating a Supabase project:

1. `01_schema.sql` creates the application's PostgreSQL enums and tables, including profiles, catalog data, orders, order items, and contact messages.
2. `02_functions_triggers.sql` adds database functions and triggers for maintaining timestamps and handling profile/order-related updates.
3. `03_rls_policies.sql` enables row-level security and defines policies for the application tables.
4. `04_seed.sql` inserts the initial product categories, store settings, and bakery products.

Review the SQL and adjust seed/catalog content for your deployment before applying it. The browser app should use only the Supabase project URL and publishable (or anon) key. Never put a service role key in frontend code.
