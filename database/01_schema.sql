create type public.user_role      as enum ('customer', 'admin');
create type public.order_status   as enum ('pending','confirmed','preparing','out_for_delivery','delivered','cancelled');
create type public.payment_method as enum ('cash_on_delivery', 'card_ui_only', 'mobile_wallet');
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

create table public.store_settings (
  key   text primary key,
  value numeric not null
);

create sequence public.order_number_seq start 1001;

create table public.orders (
  id               uuid primary key default gen_random_uuid(),
  order_number     text not null unique default ('VLV-' || nextval('public.order_number_seq')::text),
  user_id          uuid references public.profiles(id) on delete set null,   -- NULL = guest order
  status           public.order_status not null default 'pending',
  customer_name    text not null,
  customer_phone   text not null,
  customer_email   text,
  delivery_address text not null,
  city             text not null,
  notes            text,
  payment_method   public.payment_method not null default 'cash_on_delivery',
  subtotal         numeric(10,2) not null default 0 check (subtotal >= 0),
  delivery_fee     numeric(10,2) not null default 0 check (delivery_fee >= 0),
  total            numeric(10,2) not null default 0 check (total >= 0),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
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