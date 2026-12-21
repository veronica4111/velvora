begin;

-- 1) remove the old delivery-based order function
drop function if exists public.place_order(text,text,text,text,text,text,public.payment_method,jsonb);

-- 2) orders: no delivery, no payment method; login required
alter table public.orders drop column if exists delivery_address;
alter table public.orders drop column if exists city;
alter table public.orders drop column if exists delivery_fee;
alter table public.orders drop column if exists subtotal;
alter table public.orders drop column if exists payment_method;

alter table public.orders drop constraint if exists orders_user_id_fkey;
alter table public.orders
  add constraint orders_user_id_fkey foreign key (user_id) references public.profiles(id) on delete cascade;
alter table public.orders alter column user_id set not null;

drop type if exists public.payment_method;

-- 3) pickup statuses
alter type public.order_status rename value 'out_for_delivery' to 'ready_for_pickup';
alter type public.order_status rename value 'delivered' to 'picked_up';

-- 4) delivery settings are no longer used
delete from public.store_settings where key in ('delivery_fee','free_delivery_threshold');

-- 5) new place_order: login required, pickup only, server-side pricing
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

commit;