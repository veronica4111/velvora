create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_products_updated before update on public.products
  for each row execute function public.set_updated_at();
create trigger trg_orders_updated   before update on public.orders
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
grant execute on function public.is_admin() to anon, authenticated;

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

-- PLACE ORDER: server-side pricing + stock, atomic, guests allowed
create or replace function public.place_order(
  p_customer_name  text,
  p_customer_phone text,
  p_customer_email text,
  p_address        text,
  p_city           text,
  p_notes          text,
  p_payment_method public.payment_method,
  p_items          jsonb   -- [{"product_id":"classic-butter","quantity":2}]
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user        uuid := auth.uid();      -- NULL for guests
  v_order_id    uuid;
  v_number      text;
  v_subtotal    numeric(10,2) := 0;
  v_threshold   numeric;
  v_fee_setting numeric;
  v_fee         numeric(10,2);
  v_item        jsonb;
  v_product     public.products%rowtype;
  v_qty         integer;
  v_phone       text := regexp_replace(coalesce(p_customer_phone,''), '[\s-]', '', 'g');
begin
  if coalesce(trim(p_customer_name),'') = '' or coalesce(trim(p_address),'') = ''
     or coalesce(trim(p_city),'') = '' then
    raise exception 'Missing delivery details.';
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

  insert into public.orders (user_id, customer_name, customer_phone, customer_email,
                             delivery_address, city, notes, payment_method)
  values (v_user, trim(p_customer_name), trim(p_customer_phone), trim(p_customer_email),
          trim(p_address), trim(p_city), nullif(trim(p_notes),''), p_payment_method)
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
    v_subtotal := v_subtotal + v_product.price * v_qty;
  end loop;

  select value into v_threshold   from public.store_settings where key = 'free_delivery_threshold';
  select value into v_fee_setting from public.store_settings where key = 'delivery_fee';
  v_fee := case when v_subtotal > coalesce(v_threshold, 500) then 0
                else coalesce(v_fee_setting, 50) end;

  update public.orders
     set subtotal = v_subtotal, delivery_fee = v_fee, total = v_subtotal + v_fee
   where id = v_order_id;

  return jsonb_build_object('id', v_order_id, 'order_number', v_number,
         'subtotal', v_subtotal, 'delivery_fee', v_fee, 'total', v_subtotal + v_fee);
end $$;

revoke execute on function public.place_order(text,text,text,text,text,text,public.payment_method,jsonb) from public;
grant  execute on function public.place_order(text,text,text,text,text,text,public.payment_method,jsonb) to anon, authenticated;

-- cancel a pending order (signed-in owner only), restores stock
create or replace function public.cancel_my_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype;
begin
  select * into v_order from public.orders
   where id = p_order_id and user_id = auth.uid() for update;
  if not found then raise exception 'Order not found.'; end if;
  if v_order.status <> 'pending' then
    raise exception 'Only pending orders can be cancelled.';
  end if;
  update public.products p set stock_quantity = p.stock_quantity + oi.quantity
    from public.order_items oi
   where oi.order_id = p_order_id and oi.product_id = p.id;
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