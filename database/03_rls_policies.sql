alter table public.profiles               enable row level security;
alter table public.categories             enable row level security;
alter table public.products               enable row level security;
alter table public.store_settings         enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.contact_messages       enable row level security;
alter table public.newsletter_subscribers enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products, public.store_settings to anon, authenticated;
grant insert, update, delete on public.products   to authenticated;
grant insert, update, delete on public.categories to authenticated;
grant update on public.store_settings to authenticated;
grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;   -- role can never change from the app
grant select on public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;               -- admin only via policy
grant insert on public.contact_messages, public.newsletter_subscribers to anon, authenticated;
grant select, update, delete on public.contact_messages to authenticated;
grant select, delete on public.newsletter_subscribers to authenticated;

-- PROFILES
create policy "profiles: read own or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- CATEGORIES
create policy "categories: public read" on public.categories for select to anon, authenticated using (true);
create policy "categories: admin write" on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- PRODUCTS
create policy "products: public read active" on public.products for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "products: admin insert" on public.products for insert to authenticated
  with check ((select public.is_admin()));
create policy "products: admin update" on public.products for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "products: admin delete" on public.products for delete to authenticated
  using ((select public.is_admin()));

-- STORE SETTINGS
create policy "settings: public read" on public.store_settings for select to anon, authenticated using (true);
create policy "settings: admin update" on public.store_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ORDERS (inserts only through place_order(); guest orders visible to admin only)
create policy "orders: read own or admin" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "orders: admin update status" on public.orders for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "order_items: read own or admin" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o
                 where o.id = order_id
                   and (o.user_id = (select auth.uid()) or (select public.is_admin()))));

-- CONTACT
create policy "contact: anyone can send" on public.contact_messages for insert to anon, authenticated
  with check (true);
create policy "contact: admin read"   on public.contact_messages for select to authenticated
  using ((select public.is_admin()));
create policy "contact: admin update" on public.contact_messages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "contact: admin delete" on public.contact_messages for delete to authenticated
  using ((select public.is_admin()));

-- NEWSLETTER
create policy "newsletter: anyone can subscribe" on public.newsletter_subscribers for insert to anon, authenticated
  with check (true);
create policy "newsletter: admin read"   on public.newsletter_subscribers for select to authenticated
  using ((select public.is_admin()));
create policy "newsletter: admin delete" on public.newsletter_subscribers for delete to authenticated
  using ((select public.is_admin()));