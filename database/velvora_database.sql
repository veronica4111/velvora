-- Velvora bakery: complete Supabase database (pickup only, no delivery, no online payment)
-- Run this whole file once in the Supabase SQL Editor, on an empty database.
-- To rebuild an existing project, run velvora_reset.sql first.

begin;

-- ======================================================================
-- 1. Types and tables
-- ======================================================================

create type public.user_role      as enum ('customer', 'admin');
create type public.order_status   as enum ('pending', 'confirmed', 'preparing', 'ready_for_pickup', 'picked_up', 'cancelled');
create type public.message_status as enum ('new', 'read', 'replied');

create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  full_name  text not null default '',
  phone      text,
  role       public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id   smallint generated always as identity primary key,
  name text not null unique,
  slug text not null unique
);

create table public.products (
  id             text primary key check (id ~ '^[a-z0-9-]+$'),
  category_id    smallint not null references public.categories(id),
  name           text not null,
  description    text not null default '',
  price          numeric(10,2) not null check (price >= 0),
  image          text not null default 'placeholder.svg',
  gallery        text[] not null default '{}',
  ingredients    text[] not null default '{}',
  allergens      text not null default '',
  best_seller    boolean not null default false,
  is_active      boolean not null default true,
  stock_quantity integer not null default 100 check (stock_quantity >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);

-- Generic numeric settings. Currently empty (the delivery settings were removed).
create table public.store_settings (
  key   text primary key,
  value numeric not null
);

create sequence public.order_number_seq start 1001;

-- Pickup only: the customer must be logged in and pays at the bakery
create table public.orders (
  id             uuid primary key default gen_random_uuid(),
  order_number   text not null unique default ('VLV-' || nextval('public.order_number_seq')::text),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  status         public.order_status not null default 'pending',
  customer_name  text not null,
  customer_phone text not null,
  customer_email text,
  notes          text,
  total          numeric(10,2) not null default 0 check (total >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index orders_user_idx   on public.orders(user_id);
create index orders_status_idx on public.orders(status);

create table public.order_items (
  id           bigint generated always as identity primary key,
  order_id     uuid not null references public.orders(id) on delete cascade,
  product_id   text references public.products(id) on delete set null,
  product_name text not null,
  unit_price   numeric(10,2) not null check (unit_price >= 0),
  quantity     integer not null check (quantity between 1 and 10),
  line_total   numeric(10,2) generated always as (unit_price * quantity) stored
);
create index order_items_order_idx on public.order_items(order_id);

create table public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles(id) on delete set null,
  name       text not null check (char_length(name) between 1 and 120),
  email      text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  message    text not null check (char_length(message) between 1 and 2000),
  status     public.message_status not null default 'new',
  created_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  id         bigint generated always as identity primary key,
  email      text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);

-- Exactly 3 admin slots, filled in manually from the Table Editor
create table public.admin_credentials (
  slot       smallint primary key check (slot between 1 and 3),
  admin_id   text unique check (admin_id is null or char_length(admin_id) between 3 and 64),
  email      text unique,
  user_id    uuid unique references public.profiles(id) on delete set null,  -- filled automatically
  is_active  boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.admin_credentials (slot) values (1), (2), (3);

-- Which login sessions passed Admin ID verification
create table public.admin_sessions (
  session_id  uuid primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  slot        smallint not null references public.admin_credentials(slot) on delete cascade,
  verified_at timestamptz not null default now()
);

-- ======================================================================
-- 2. Accounts and timestamps
-- ======================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_products_updated before update on public.products
  for each row execute function public.set_updated_at();
create trigger trg_orders_updated   before update on public.orders
  for each row execute function public.set_updated_at();

-- every new auth user gets a profile; role is ALWAYS customer
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          new.raw_user_meta_data->>'phone');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ======================================================================
-- 3. Admin login
-- ======================================================================

create or replace function public.admin_credentials_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.admin_id   := nullif(upper(trim(coalesce(new.admin_id, ''))), '');
  new.email      := nullif(lower(trim(coalesce(new.email, ''))), '');
  new.updated_at := now();

  if new.email is null then
    new.user_id := null;
  elsif tg_op = 'INSERT' or new.email is distinct from old.email or new.user_id is not null then
    select id into new.user_id from public.profiles where lower(email) = new.email;
    if new.user_id is null then
      raise exception 'No Auth account exists for email %. Create the user in Authentication > Users first.', new.email;
    end if;
  end if;
  return new;
end $$;

create or replace function public.admin_credentials_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.user_id is not null and old.user_id is distinct from new.user_id then
    update public.profiles set role = 'customer'
     where id = old.user_id
       and not exists (select 1 from public.admin_credentials where user_id = old.user_id);
  end if;
  if new.user_id is not null then
    update public.profiles
       set role = case when new.admin_id is not null and new.is_active
                       then 'admin'::public.user_role else 'customer'::public.user_role end
     where id = new.user_id;
  end if;
  return new;
end $$;

create or replace function public.admin_credentials_no_delete()
returns trigger language plpgsql as $$
begin
  raise exception 'Do not delete admin slots. Clear the admin_id and email cells instead.';
end $$;

create trigger trg_admin_cred_before  before insert or update on public.admin_credentials
  for each row execute function public.admin_credentials_before();
create trigger trg_admin_cred_after   after  insert or update on public.admin_credentials
  for each row execute function public.admin_credentials_after();
create trigger trg_admin_cred_nodel   before delete on public.admin_credentials
  for each row execute function public.admin_credentials_no_delete();

-- is_admin(): true ONLY for a verified admin session (used by every admin RLS policy)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.admin_sessions s
      join public.admin_credentials c on c.slot = s.slot and c.user_id = s.user_id
      join public.profiles p          on p.id = s.user_id
     where s.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
       and s.user_id    = auth.uid()
       and c.is_active
       and c.admin_id is not null
       and p.role = 'admin'
       and exists (select 1 from auth.sessions a where a.id = s.session_id and a.user_id = s.user_id)
  );
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- verify_admin_login(): called right after email/password sign-in
create or replace function public.verify_admin_login(p_admin_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_sid   uuid;
  v_slot  smallint;
  v_admin text := upper(trim(coalesce(p_admin_id, '')));
begin
  if v_uid is null or v_admin = '' then return false; end if;
  begin
    v_sid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  exception when others then
    return false;
  end;
  if v_sid is null then return false; end if;

  select c.slot into v_slot
    from public.admin_credentials c
    join public.profiles p on p.id = c.user_id
   where c.admin_id = v_admin and c.user_id = v_uid
     and c.is_active and p.role = 'admin';
  if v_slot is null then return false; end if;

  insert into public.admin_sessions (session_id, user_id, slot)
  values (v_sid, v_uid, v_slot)
  on conflict (session_id) do update set slot = excluded.slot, verified_at = now();

  delete from public.admin_sessions s
   where not exists (select 1 from auth.sessions a where a.id = s.session_id);
  return true;
end $$;
revoke execute on function public.verify_admin_login(text) from public, anon;
grant  execute on function public.verify_admin_login(text) to authenticated;

-- ======================================================================
-- 4. Orders and dashboard
-- ======================================================================

-- Server-side pricing and stock, atomic, logged-in customers only
create or replace function public.place_order(
  p_customer_name  text,
  p_customer_phone text,
  p_customer_email text,
  p_notes          text,
  p_items          jsonb      -- [{"product_id":"classic-butter","quantity":2}]
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user     uuid := auth.uid();
  v_order_id uuid;
  v_number   text;
  v_total    numeric(10,2) := 0;
  v_item     jsonb;
  v_product  public.products%rowtype;
  v_qty      integer;
  v_phone    text := regexp_replace(coalesce(p_customer_phone,''), '[\s-]', '', 'g');
begin
  if v_user is null then
    raise exception 'Please log in to place an order.';
  end if;
  if coalesce(trim(p_customer_name),'') = '' then
    raise exception 'Please enter your name.';
  end if;
  if v_phone !~ '^(\+?20|0)?1[0125][0-9]{8}$' then
    raise exception 'Enter a valid Egyptian mobile number.';
  end if;
  if coalesce(p_customer_email,'') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;

  insert into public.orders (user_id, customer_name, customer_phone, customer_email, notes)
  values (v_user, trim(p_customer_name), trim(p_customer_phone), trim(p_customer_email), nullif(trim(p_notes),''))
  returning id, order_number into v_order_id, v_number;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 10 then
      raise exception 'Invalid quantity.';
    end if;

    select * into v_product from public.products
     where id = v_item->>'product_id' and is_active for update;
    if not found then
      raise exception 'Product % is not available.', v_item->>'product_id';
    end if;
    if v_product.stock_quantity < v_qty then
      raise exception 'Not enough stock for %.', v_product.name;
    end if;

    update public.products set stock_quantity = stock_quantity - v_qty where id = v_product.id;
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
    values (v_order_id, v_product.id, v_product.name, v_product.price, v_qty);
    v_total := v_total + v_product.price * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order_id;

  return jsonb_build_object('id', v_order_id, 'order_number', v_number, 'total', v_total);
end $$;

revoke execute on function public.place_order(text,text,text,text,jsonb) from public, anon;
grant  execute on function public.place_order(text,text,text,text,jsonb) to authenticated;

-- Blocks invalid status changes and restores stock when an order is cancelled
create or replace function public.orders_status_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if old.status = 'cancelled' then
    raise exception 'A cancelled order cannot be reopened. Ask the customer to place a new order.';
  end if;

  if new.status = 'cancelled' then
    if old.status = 'picked_up' then
      raise exception 'A picked-up order cannot be cancelled.';
    end if;

    update public.products p
       set stock_quantity = p.stock_quantity + t.qty
      from (select product_id, sum(quantity)::integer as qty
              from public.order_items
             where order_id = old.id and product_id is not null
             group by product_id) t
     where p.id = t.product_id;
  end if;

  return new;
end $$;

create trigger trg_orders_status_guard
  before update of status on public.orders
  for each row execute function public.orders_status_guard();

-- Customer cancels own pending order (the trigger above restores the stock)
create or replace function public.cancel_my_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype;
begin
  select * into v_order from public.orders
   where id = p_order_id and user_id = auth.uid() for update;
  if not found then
    raise exception 'Order not found.';
  end if;
  if v_order.status <> 'pending' then
    raise exception 'Only pending orders can be cancelled.';
  end if;
  update public.orders set status = 'cancelled' where id = p_order_id;
end $$;

revoke execute on function public.cancel_my_order(uuid) from public, anon;
grant  execute on function public.cancel_my_order(uuid) to authenticated;

-- admin dashboard cards
create or replace function public.admin_dashboard_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return jsonb_build_object(
    'total_orders',   (select count(*) from public.orders),
    'pending_orders', (select count(*) from public.orders where status = 'pending'),
    'revenue',        coalesce((select sum(total) from public.orders where status <> 'cancelled'), 0),
    'products',       (select count(*) from public.products),
    'customers',      (select count(*) from public.profiles where role = 'customer'),
    'messages',       (select count(*) from public.contact_messages),
    'subscribers',    (select count(*) from public.newsletter_subscribers));
end $$;
revoke execute on function public.admin_dashboard_stats() from public, anon;
grant  execute on function public.admin_dashboard_stats() to authenticated;

-- ======================================================================
-- 5. Permissions and row level security
-- ======================================================================

alter table public.profiles               enable row level security;
alter table public.categories             enable row level security;
alter table public.products               enable row level security;
alter table public.store_settings         enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.contact_messages       enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.admin_credentials      enable row level security;
alter table public.admin_sessions         enable row level security;

-- Supabase grants everything to anon/authenticated by default: remove it, then grant only what is needed
revoke all on all tables in schema public from anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products, public.store_settings to anon, authenticated;
grant insert, update, delete on public.products   to authenticated;
grant insert, update, delete on public.categories to authenticated;
grant update on public.store_settings to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;   -- role can never change from the app
grant select on public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;               -- admin only via policy
grant insert on public.contact_messages, public.newsletter_subscribers to anon, authenticated;
grant select, update, delete on public.contact_messages to authenticated;
grant select, delete on public.newsletter_subscribers to authenticated;

-- admin_credentials and admin_sessions: no grants and no policies on purpose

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

-- ORDERS (inserts only through place_order())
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

-- ======================================================================
-- 6. Starting data
-- ======================================================================

insert into public.categories (name, slug) values
  ('Classic','classic'), ('Chocolate','chocolate'), ('Nut','nut'), ('Savory','savory'), ('Fruit','fruit')
on conflict do nothing;

insert into public.products (id, category_id, name, description, price, image, gallery, ingredients, allergens, best_seller) values
('classic-butter', (select id from public.categories where slug='classic'), 'Classic Butter Croissant',
 'Golden, delicate layers with rich cultured butter and a tender honeycomb centre.', 150, 'classic-butter.jpg', '{}',
 array['Wheat flour','Cultured butter','Milk','Yeast','Sea salt'], 'gluten (wheat) and milk', true),
('chocolate', (select id from public.categories where slug='chocolate'), 'Chocolate Croissant',
 'Our flaky signature pastry wrapped around silky dark chocolate.', 180, 'chocolate.jpg', '{}',
 array['Wheat flour','Butter','Dark chocolate','Milk','Yeast'], 'gluten (wheat) and milk', true),
('almond', (select id from public.categories where slug='nut'), 'Almond Croissant',
 'Twice-baked with fragrant almond cream and toasted almond flakes.', 200, 'almond.jpg', '{}',
 array['Wheat flour','Butter','Almond','Egg','Sugar'], 'gluten (wheat), milk, eggs and tree nuts (almond)', true),
('pistachio', (select id from public.categories where slug='nut'), 'Pistachio Croissant',
 'A generous pistachio cream filling in crisp, buttery layers.', 220, 'pistachio.jpg', '{}',
 array['Wheat flour','Butter','Pistachio','Milk','Sugar'], 'gluten (wheat), milk and tree nuts (pistachio)', true),
('cheese', (select id from public.categories where slug='savory'), 'Three Cheese Croissant',
 'A savoury, golden croissant filled with a mellow blend of cheeses.', 190, 'cheese.jpg', '{}',
 array['Wheat flour','Butter','Cheddar','Mozzarella','Thyme'], 'gluten (wheat) and milk', false),
('zaatar', (select id from public.categories where slug='savory'), 'Zaatar Croissant',
 'A fragrant Levantine zaatar and olive oil twist on a French classic.', 170, 'zaatar.webp', '{}',
 array['Wheat flour','Butter','Zaatar','Olive oil','Sesame'], 'gluten (wheat), milk and sesame', false),
('hazelnut', (select id from public.categories where slug='chocolate'), 'Hazelnut Praline Croissant',
 'Roasted hazelnut praline and chocolate nestled in flaky pastry.', 210, 'hazelnut.jpg', '{}',
 array['Wheat flour','Butter','Hazelnut','Chocolate','Milk'], 'gluten (wheat), milk and tree nuts (hazelnut)', false),
('strawberry', (select id from public.categories where slug='fruit'), 'Strawberry Cream Croissant',
 'Filled with vanilla cream and bright strawberry preserve.', 195, 'strawberry.jpg', '{}',
 array['Wheat flour','Butter','Strawberry','Cream','Vanilla'], 'gluten (wheat) and milk', false),
('mini-box', (select id from public.categories where slug='classic'), 'Mini Croissant Box (6)',
 'Six bite-sized butter croissants, made for sharing.', 360, 'mini-box.jpg', '{}',
 array['Wheat flour','Butter','Milk','Yeast','Sea salt'], 'gluten (wheat) and milk', false),
('cinnamon', (select id from public.categories where slug='classic'), 'Cinnamon Sugar Croissant',
 'A crisp, fragrant croissant finished with cinnamon sugar.', 165, 'cinnamon.webp', '{}',
 array['Wheat flour','Butter','Cinnamon','Sugar','Milk'], 'gluten (wheat) and milk', false),
('plain', (select id from public.categories where slug='classic'), 'Plain Croissant',
 'Our simplest croissant: crisp, golden outside and soft, buttery layers inside. Baked fresh every morning.', 50,
 '../croissants/croissant-3.webp',
 array['../croissants/croissant-3.webp','../croissants/croissant-2.webp','../croissants/croissant-1.webp'],
 array['Wheat flour','Butter','Milk','Sugar','Yeast','Salt'], 'gluten (wheat) and milk', false)
on conflict (id) do nothing;

-- Create profiles for accounts that already exist in Authentication (needed after a reset)
insert into public.profiles (id, email, full_name, phone)
select id, email, coalesce(raw_user_meta_data->>'full_name', ''), raw_user_meta_data->>'phone'
  from auth.users
on conflict (id) do nothing;

commit;