-- Business rules. Stock, prices, coupons and order status only change through these.

create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                  where id = (select auth.uid()) and role in ('staff', 'admin'))
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                  where id = (select auth.uid()) and role = 'admin')
$$;

-- ---------------------------------------------------------------- pricing
-- The only place an order total is calculated. Checkout shows this quote, and
-- place_order re-runs it under lock, so the browser never supplies a price.
create function public.quote_order(
  p_items jsonb, p_district text, p_coupon text default null, p_phone text default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_set       public.store_settings;
  v_lines     jsonb;
  v_subtotal  bigint;
  v_discount  bigint := 0;
  v_shipping  int;
  v_coupon    public.coupons;
  v_code      text := nullif(upper(trim(coalesce(p_coupon, ''))), '');
  v_error     text;
begin
  select * into v_set from public.store_settings where id = 1;

  select coalesce(jsonb_agg(jsonb_build_object(
           'variant_id', v.id, 'product_id', p.id, 'name', p.name, 'slug', p.slug,
           'sku', v.sku, 'color', v.color, 'size', v.size,
           'unit_price', coalesce(v.price, p.price), 'quantity', i.quantity,
           'available', v.stock,
           'image_url', (select m.url from public.product_images m
                          where m.product_id = p.id and (m.color = v.color or m.color is null)
                          order by (m.color is null), m.position limit 1)
         ) order by i.ord), '[]'::jsonb),
         coalesce(sum(coalesce(v.price, p.price)::bigint * i.quantity), 0)
    into v_lines, v_subtotal
    from (select (e.value ->> 'variant_id')::uuid as variant_id,
                 sum((e.value ->> 'quantity')::int)::int as quantity,
                 min(e.ordinality) as ord
            from jsonb_array_elements(p_items) with ordinality e
           group by 1) i
    join public.product_variants v on v.id = i.variant_id
    join public.products p on p.id = v.product_id and p.status = 'active';

  if v_code is not null then
    select * into v_coupon from public.coupons where code = v_code;
    if not found or not v_coupon.is_active
       or (v_coupon.starts_at is not null and v_coupon.starts_at > now()) then
      v_error := 'That code isn''t valid.';
    elsif v_coupon.ends_at is not null and v_coupon.ends_at <= now() then
      v_error := 'That code has expired.';
    elsif v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then
      v_error := 'That code has been fully used.';
    elsif v_subtotal < v_coupon.min_subtotal then
      v_error := 'Spend at least ৳' || v_coupon.min_subtotal || ' to use that code.';
    elsif v_coupon.per_customer is not null and p_phone is not null
          and (select count(*) from public.orders o
                where o.phone = p_phone and o.coupon_code = v_code
                  and o.status <> 'cancelled') >= v_coupon.per_customer then
      v_error := 'You''ve already used that code.';
    elsif v_coupon.kind = 'percent' then
      v_discount := least(floor(v_subtotal * v_coupon.value / 100.0)::bigint,
                          coalesce(v_coupon.max_discount, 2147483647));
    else
      v_discount := least(v_coupon.value, v_subtotal);
    end if;
  end if;

  v_shipping := case
    when v_set.free_shipping_over is not null
         and v_subtotal - v_discount >= v_set.free_shipping_over then 0
    when p_district = 'Dhaka' then v_set.shipping_inside
    else v_set.shipping_outside end;

  return jsonb_build_object(
    'lines', v_lines, 'subtotal', v_subtotal, 'discount', v_discount,
    'shipping_fee', v_shipping, 'total', v_subtotal - v_discount + v_shipping,
    'coupon_code', case when v_error is null then v_code end,
    'coupon_error', v_error);
end $$;

-- ---------------------------------------------------------------- placing an order
create function public.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_key      uuid := (p ->> 'idempotency_key')::uuid;
  v_phone    text := p ->> 'phone';
  v_method   public.payment_method := (p ->> 'payment_method')::public.payment_method;
  v_set      public.store_settings;
  v_order    public.orders;
  v_quote    jsonb;
  v_line     jsonb;
  v_wanted   int;
  v_number   text;
begin
  -- A double click or a retried request returns the order it already made.
  perform pg_advisory_xact_lock(hashtextextended(v_key::text, 1));
  select * into v_order from public.orders where idempotency_key = v_key;
  if found then
    return jsonb_build_object('id', v_order.id, 'number', v_order.number,
                              'access_token', v_order.access_token, 'total', v_order.total);
  end if;

  if jsonb_array_length(p -> 'items') not between 1 and 50 then
    raise exception using message = 'EMPTY_CART';
  end if;
  if exists (select 1 from jsonb_array_elements(p -> 'items') e
              where (e.value ->> 'quantity')::int not between 1 and 20) then
    raise exception using message = 'BAD_QUANTITY';
  end if;

  select * into v_set from public.store_settings where id = 1;
  if (v_method = 'cod' and not v_set.cod_enabled)
     or (v_method = 'sslcommerz' and not v_set.online_enabled) then
    raise exception using message = 'PAYMENT_METHOD_OFF';
  end if;

  -- Serialises per phone, so the open-order cap and per-customer coupons can't be raced.
  perform pg_advisory_xact_lock(hashtextextended(v_phone, 2));
  if (select count(*) from public.orders
       where phone = v_phone and status = 'pending') >= 3 then
    raise exception using message = 'TOO_MANY_PENDING';
  end if;

  -- Lock coupon and stock rows in a fixed order so concurrent checkouts can't deadlock or oversell.
  if nullif(trim(coalesce(p ->> 'coupon_code', '')), '') is not null then
    perform 1 from public.coupons where code = upper(trim(p ->> 'coupon_code')) for update;
  end if;
  perform 1 from public.product_variants
    where id in (select (e.value ->> 'variant_id')::uuid from jsonb_array_elements(p -> 'items') e)
    order by id for update;

  -- quote_order is STABLE, so called directly from here it would reuse this statement's
  -- snapshot; as its own statement it sees the rows as they are after the locks above.
  v_quote := public.quote_order(p -> 'items', p ->> 'district', p ->> 'coupon_code', v_phone);

  select count(distinct e.value ->> 'variant_id') into v_wanted
    from jsonb_array_elements(p -> 'items') e;
  if jsonb_array_length(v_quote -> 'lines') <> v_wanted then
    raise exception using message = 'ITEM_UNAVAILABLE';
  end if;
  for v_line in select * from jsonb_array_elements(v_quote -> 'lines') loop
    if (v_line ->> 'available')::int < (v_line ->> 'quantity')::int then
      raise exception using message = 'OUT_OF_STOCK', detail = v_line::text;
    end if;
    -- The same variant split over several lines still can't exceed the per-item cap.
    if (v_line ->> 'quantity')::int > 20 then
      raise exception using message = 'BAD_QUANTITY';
    end if;
  end loop;
  if v_quote ->> 'coupon_error' is not null then
    raise exception using message = 'COUPON', detail = v_quote ->> 'coupon_error';
  end if;
  if (p ->> 'expected_total')::int is distinct from (v_quote ->> 'total')::int then
    raise exception using message = 'PRICE_CHANGED';
  end if;

  loop
    v_number := 'CL-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
    exit when not exists (select 1 from public.orders where number = v_number);
  end loop;

  insert into public.orders (
    number, idempotency_key, user_id, name, phone, email, division, district, area, address, note,
    payment_method, payment_expires_at, subtotal, discount, shipping_fee, total, coupon_code)
  values (
    v_number, v_key, (p ->> 'user_id')::uuid, p ->> 'name', v_phone, nullif(p ->> 'email', ''),
    p ->> 'division', p ->> 'district', p ->> 'area', p ->> 'address', coalesce(p ->> 'note', ''),
    v_method, case when v_method = 'sslcommerz' then now() + interval '30 minutes' end,
    (v_quote ->> 'subtotal')::int, (v_quote ->> 'discount')::int,
    (v_quote ->> 'shipping_fee')::int, (v_quote ->> 'total')::int, v_quote ->> 'coupon_code')
  returning * into v_order;

  for v_line in select * from jsonb_array_elements(v_quote -> 'lines') loop
    insert into public.order_items
      (order_id, product_id, variant_id, name, sku, color, size, image_url, unit_price, quantity)
    values (v_order.id, (v_line ->> 'product_id')::uuid, (v_line ->> 'variant_id')::uuid,
      v_line ->> 'name', v_line ->> 'sku', v_line ->> 'color', v_line ->> 'size',
      v_line ->> 'image_url', (v_line ->> 'unit_price')::int, (v_line ->> 'quantity')::int);
    update public.product_variants set stock = stock - (v_line ->> 'quantity')::int
     where id = (v_line ->> 'variant_id')::uuid;
    insert into public.stock_movements (variant_id, delta, reason, order_id)
    values ((v_line ->> 'variant_id')::uuid, -(v_line ->> 'quantity')::int, 'Order placed', v_order.id);
  end loop;

  if v_order.coupon_code is not null then
    update public.coupons set used_count = used_count + 1 where code = v_order.coupon_code;
  end if;
  insert into public.order_events (order_id, status, message)
  values (v_order.id, 'pending', 'Order placed');

  return jsonb_build_object('id', v_order.id, 'number', v_order.number,
                            'access_token', v_order.access_token, 'total', v_order.total);
end $$;

-- Puts an order's held stock back. Caller must hold the order row lock.
create function public.release_stock(p_order public.orders, p_reason text, p_actor uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if not p_order.stock_held then return; end if;
  for r in select variant_id, sum(quantity)::int as quantity from public.order_items
            where order_id = p_order.id and variant_id is not null
            group by variant_id order by variant_id loop
    update public.product_variants set stock = stock + r.quantity where id = r.variant_id;
    insert into public.stock_movements (variant_id, delta, reason, order_id, actor_id)
    values (r.variant_id, r.quantity, p_reason, p_order.id, p_actor);
  end loop;
  update public.orders set stock_held = false where id = p_order.id;
end $$;

create function public.cancel_locked_order(p_order public.orders, p_message text, p_actor uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Coupon before stock, matching place_order's lock order.
  if p_order.coupon_code is not null then
    update public.coupons set used_count = greatest(used_count - 1, 0) where code = p_order.coupon_code;
  end if;
  perform public.release_stock(p_order, 'Order cancelled', p_actor);
  update public.orders
     set status = 'cancelled',
         attention = case when payment_status = 'paid'
                          then 'Cancelled after payment. Refund the customer.' else attention end
   where id = p_order.id;
  insert into public.order_events (order_id, actor_id, status, message)
  values (p_order.id, p_actor, 'cancelled', p_message);
end $$;

-- ---------------------------------------------------------------- staff: order lifecycle
create function public.set_order_status(
  p_order uuid, p_status public.order_status, p_note text default '',
  p_courier text default null, p_tracking text default null, p_restock boolean default true
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o       public.orders;
  v_ok    boolean;
  v_note  text := nullif(trim(coalesce(p_note, '')), '');
begin
  if not public.is_staff() then raise exception using message = 'FORBIDDEN', errcode = '42501'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception using message = 'ORDER_NOT_FOUND'; end if;

  v_ok := case o.status
    when 'pending'    then p_status in ('confirmed', 'cancelled')
    when 'confirmed'  then p_status in ('processing', 'cancelled')
    when 'processing' then p_status in ('shipped', 'cancelled')
    when 'shipped'    then p_status in ('delivered', 'returned')
    when 'delivered'  then p_status = 'returned'
    else false end;
  if not v_ok then
    raise exception using message = 'BAD_TRANSITION',
      detail = format('An order that is %s can''t become %s.', o.status, p_status);
  end if;
  if o.payment_method = 'sslcommerz' and o.payment_status = 'unpaid' and p_status <> 'cancelled' then
    raise exception using message = 'NOT_PAID', detail = 'This order hasn''t been paid yet.';
  end if;

  if p_status = 'cancelled' then
    perform public.cancel_locked_order(o, coalesce('Cancelled: ' || v_note, 'Cancelled by the store'), (select auth.uid()));
    return;
  end if;

  if p_status = 'returned' then
    if p_restock then perform public.release_stock(o, 'Order returned', (select auth.uid())); end if;
    update public.orders set attention = case when o.payment_status = 'paid'
      then 'Returned after payment. Refund the customer if it''s due.' else attention end where id = o.id;
  end if;

  update public.orders set
    status = p_status,
    courier = coalesce(nullif(trim(p_courier), ''), courier),
    tracking_code = coalesce(nullif(trim(p_tracking), ''), tracking_code),
    -- Cash on delivery is collected at the door.
    payment_status = case when p_status = 'delivered' and payment_method = 'cod'
                          then 'paid'::public.payment_state else payment_status end
  where id = o.id;
  insert into public.order_events (order_id, actor_id, status, message)
  values (o.id, (select auth.uid()), p_status,
          initcap(p_status::text) || coalesce(': ' || v_note, ''));
end $$;

create function public.mark_refunded(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception using message = 'FORBIDDEN', errcode = '42501'; end if;
  update public.orders set payment_status = 'refunded', attention = null
   where id = p_order and payment_status = 'paid' and status in ('cancelled', 'returned');
  if not found then
    raise exception using message = 'BAD_TRANSITION',
      detail = 'Only a paid order that was cancelled or returned can be refunded.';
  end if;
  insert into public.order_events (order_id, actor_id, message)
  values (p_order, (select auth.uid()), 'Marked as refunded');
end $$;

create function public.resolve_attention(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  if not public.is_staff() then raise exception using message = 'FORBIDDEN', errcode = '42501'; end if;
  select attention into v from public.orders where id = p_order for update;
  if v is null then return; end if;
  update public.orders set attention = null where id = p_order;
  insert into public.order_events (order_id, actor_id, message)
  values (p_order, (select auth.uid()), 'Resolved: ' || v);
end $$;

-- ---------------------------------------------------------------- customers
create function public.cancel_my_order(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders
   where id = p_order and user_id = (select auth.uid()) for update;
  if not found then raise exception using message = 'ORDER_NOT_FOUND'; end if;
  -- An online order mid-payment is left to expire, so a payment can't land on a cancelled order.
  if o.status not in ('pending', 'confirmed') or o.payment_method <> 'cod' then
    raise exception using message = 'BAD_TRANSITION',
      detail = 'This order can''t be cancelled online. Please contact us.';
  end if;
  perform public.cancel_locked_order(o, 'Cancelled by the customer', (select auth.uid()));
end $$;

-- ---------------------------------------------------------------- payments (server only)
create function public.start_payment(p_order uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_tran text;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.payment_method <> 'sslcommerz' or o.payment_status <> 'unpaid' or o.status <> 'pending' then
    raise exception using message = 'NOT_PAYABLE';
  end if;
  v_tran := left(replace(gen_random_uuid()::text, '-', ''), 30);
  insert into public.payments (order_id, tran_id, amount) values (o.id, v_tran, o.total);
  update public.orders set payment_expires_at = now() + interval '30 minutes' where id = o.id;
  return jsonb_build_object('tran_id', v_tran, 'amount', o.total);
end $$;

-- Called only after the gateway's validation API has confirmed the payment.
-- Safe to call repeatedly: the browser return and the IPN both end up here.
create function public.record_payment(
  p_tran_id text, p_val_id text, p_amount numeric, p_currency text, p_risky boolean, p_raw jsonb
) returns text
language plpgsql security definer set search_path = '' as $$
declare pay public.payments; o public.orders;
begin
  -- Lock the order first, like every other path, then the payment.
  select ord.* into o from public.orders ord
    join public.payments x on x.order_id = ord.id where x.tran_id = p_tran_id for update of ord;
  if not found then return 'unknown'; end if;
  select * into pay from public.payments where tran_id = p_tran_id for update;
  if pay.status = 'paid' then return 'paid'; end if;

  if p_amount is distinct from pay.amount::numeric or p_currency is distinct from 'BDT' then
    update public.payments set status = 'mismatch', val_id = p_val_id, raw = p_raw where id = pay.id;
    update public.orders set attention =
      format('Gateway reported %s %s but ৳%s was due.', p_amount, p_currency, pay.amount) where id = o.id;
    insert into public.order_events (order_id, message) values (o.id, 'Payment amount did not match');
    return 'mismatch';
  end if;

  update public.payments set status = 'paid', val_id = p_val_id, raw = p_raw where id = pay.id;

  if o.payment_status <> 'unpaid' then
    update public.orders set attention = 'Paid twice. Refund one of the payments.' where id = o.id;
    insert into public.order_events (order_id, message) values (o.id, 'Duplicate payment received');
    return 'duplicate';
  end if;

  if o.status = 'cancelled' then
    update public.orders set payment_status = 'paid',
      attention = 'Payment arrived after the order was cancelled. Refund the customer.' where id = o.id;
    insert into public.order_events (order_id, message) values (o.id, 'Payment received after cancellation');
    return 'late';
  end if;

  update public.orders set
    payment_status = 'paid', payment_expires_at = null,
    status = case when p_risky then status else 'confirmed'::public.order_status end,
    attention = case when p_risky then 'The gateway flagged this payment as high risk. Check it before shipping.'
                     else attention end
  where id = o.id;
  insert into public.order_events (order_id, status, message)
  values (o.id, case when p_risky then null else 'confirmed'::public.order_status end,
          case when p_risky then 'Payment received (high risk)' else 'Payment received' end);
  return 'paid';
end $$;

create function public.expire_order(p_order uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.status <> 'pending' or o.payment_status <> 'unpaid'
     or o.payment_expires_at is null or o.payment_expires_at > now() then
    return false;
  end if;
  perform public.cancel_locked_order(o, 'Cancelled: payment was not completed in time', null);
  return true;
end $$;

-- ---------------------------------------------------------------- staff: catalogue
create function public.save_product(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id  uuid := (p ->> 'id')::uuid;
  v     jsonb;
  v_vid uuid;
begin
  if not public.is_staff() then raise exception using message = 'FORBIDDEN', errcode = '42501'; end if;
  if jsonb_array_length(p -> 'variants') = 0 and p ->> 'status' = 'active' then
    raise exception using message = 'NO_VARIANTS', detail = 'Add at least one colour and size before publishing.';
  end if;

  if v_id is null then
    insert into public.products (category_id, name, slug, description, department, fabric, fit, care,
                                 price, compare_at_price, status, is_featured)
    values ((p ->> 'category_id')::uuid, p ->> 'name', p ->> 'slug', p ->> 'description',
            (p ->> 'department')::public.department, p ->> 'fabric', p ->> 'fit', p ->> 'care',
            (p ->> 'price')::int, (p ->> 'compare_at_price')::int,
            (p ->> 'status')::public.product_status, (p ->> 'is_featured')::boolean)
    returning id into v_id;
  else
    update public.products set
      category_id = (p ->> 'category_id')::uuid, name = p ->> 'name', slug = p ->> 'slug',
      description = p ->> 'description', department = (p ->> 'department')::public.department,
      fabric = p ->> 'fabric', fit = p ->> 'fit', care = p ->> 'care', price = (p ->> 'price')::int,
      compare_at_price = (p ->> 'compare_at_price')::int,
      status = (p ->> 'status')::public.product_status, is_featured = (p ->> 'is_featured')::boolean
    where id = v_id;
    if not found then raise exception using message = 'PRODUCT_NOT_FOUND'; end if;
  end if;

  delete from public.product_variants where product_id = v_id
     and id not in (select (e ->> 'id')::uuid from jsonb_array_elements(p -> 'variants') e
                     where e ->> 'id' is not null);

  for v in select e.value || jsonb_build_object('position', e.ordinality)
             from jsonb_array_elements(p -> 'variants') with ordinality e loop
    if v ->> 'id' is not null then
      -- Stock is left alone here: a form opened before an order came in must not undo the sale.
      update public.product_variants set sku = v ->> 'sku', color = v ->> 'color',
        color_hex = v ->> 'color_hex', size = v ->> 'size', price = (v ->> 'price')::int,
        position = (v ->> 'position')::int
      where id = (v ->> 'id')::uuid and product_id = v_id;
    else
      insert into public.product_variants (product_id, sku, color, color_hex, size, price, stock, position)
      values (v_id, v ->> 'sku', v ->> 'color', v ->> 'color_hex', v ->> 'size', (v ->> 'price')::int,
              coalesce((v ->> 'stock')::int, 0), (v ->> 'position')::int)
      returning id into v_vid;
      if coalesce((v ->> 'stock')::int, 0) > 0 then
        insert into public.stock_movements (variant_id, delta, reason, actor_id)
        values (v_vid, (v ->> 'stock')::int, 'Opening stock', (select auth.uid()));
      end if;
    end if;
  end loop;

  delete from public.product_images where product_id = v_id;
  insert into public.product_images (product_id, url, alt, color, position)
  select v_id, e.value ->> 'url', coalesce(e.value ->> 'alt', ''), nullif(e.value ->> 'color', ''), e.ordinality
    from jsonb_array_elements(p -> 'images') with ordinality e;
  return v_id;
end $$;

create function public.adjust_stock(p_variant uuid, p_delta int, p_reason text) returns int
language plpgsql security definer set search_path = '' as $$
declare v_stock int;
begin
  if not public.is_staff() then raise exception using message = 'FORBIDDEN', errcode = '42501'; end if;
  select stock into v_stock from public.product_variants where id = p_variant for update;
  if not found then raise exception using message = 'VARIANT_NOT_FOUND'; end if;
  if v_stock + p_delta < 0 then
    raise exception using message = 'NEGATIVE_STOCK', detail = format('Only %s in stock.', v_stock);
  end if;
  update public.product_variants set stock = stock + p_delta where id = p_variant;
  insert into public.stock_movements (variant_id, delta, reason, actor_id)
  values (p_variant, p_delta, coalesce(nullif(trim(p_reason), ''), 'Adjustment'), (select auth.uid()));
  return v_stock + p_delta;
end $$;

create function public.set_user_role(p_user uuid, p_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception using message = 'FORBIDDEN', errcode = '42501'; end if;
  -- Can't demote yourself, so there is always at least one admin.
  if p_user = (select auth.uid()) then
    raise exception using message = 'SELF_ROLE', detail = 'You can''t change your own role.';
  end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception using message = 'USER_NOT_FOUND'; end if;
end $$;

-- ---------------------------------------------------------------- storefront reads
create function public.search_products(
  p_department text default null, p_category text default null, p_query text default null,
  p_colors text[] default null, p_sizes text[] default null,
  p_min int default null, p_max int default null, p_sale boolean default false,
  p_featured boolean default false, p_sort text default 'newest',
  p_limit int default 24, p_offset int default 0
) returns jsonb
language sql stable set search_path = '' as $$
  with hits as (
    select p.*, c.name as category_name
      from public.products p
      left join public.categories c on c.id = p.category_id
     where p.status = 'active'
       and (p_department is null or p.department::text = p_department or p.department = 'unisex')
       and (p_category is null or c.slug = p_category)
       and (p_query is null or not exists (
             select 1 from unnest(string_to_array(lower(trim(p_query)), ' ')) w
              where position(w in lower(concat_ws(' ', p.name, c.name, p.fabric, p.description,
                (select string_agg(distinct x.color, ' ') from public.product_variants x where x.product_id = p.id)))) = 0))
       and ((p_colors is null and p_sizes is null) or exists (
             select 1 from public.product_variants v
              where v.product_id = p.id and v.stock > 0
                and (p_colors is null or v.color = any (p_colors))
                and (p_sizes is null or v.size = any (p_sizes))))
       and (p_min is null or p.price >= p_min)
       and (p_max is null or p.price <= p_max)
       and (not p_sale or p.compare_at_price is not null)
       and (not p_featured or p.is_featured)
  ), page as (
    select * from hits
     order by case when p_sort = 'price-asc' then price end asc,
              case when p_sort = 'price-desc' then price end desc,
              created_at desc, id
     limit least(p_limit, 60) offset p_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from hits),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'slug', p.slug, 'name', p.name, 'department', p.department,
      'category', p.category_name, 'price', p.price, 'compare_at_price', p.compare_at_price,
      'created_at', p.created_at,
      'in_stock', exists (select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0),
      'colors', coalesce((select jsonb_agg(jsonb_build_object('name', g.color, 'hex', g.hex, 'image',
                  (select m.url from public.product_images m where m.product_id = p.id and m.color = g.color
                    order by m.position limit 1)) order by g.pos)
                from (select v.color, min(v.color_hex) as hex, min(v.position) as pos
                        from public.product_variants v where v.product_id = p.id group by v.color) g), '[]'::jsonb),
      'image', (select m.url from public.product_images m where m.product_id = p.id order by m.position limit 1)
    ) order by case when p_sort = 'price-asc' then p.price end asc,
               case when p_sort = 'price-desc' then p.price end desc,
               p.created_at desc, p.id) from page p), '[]'::jsonb))
$$;

create function public.catalog_facets(p_department text default null, p_category text default null)
returns jsonb language sql stable set search_path = '' as $$
  with v as (
    select x.color, x.color_hex, x.size, p.price
      from public.product_variants x
      join public.products p on p.id = x.product_id and p.status = 'active'
      left join public.categories c on c.id = p.category_id
     where (p_department is null or p.department::text = p_department or p.department = 'unisex')
       and (p_category is null or c.slug = p_category))
  select jsonb_build_object(
    'colors', coalesce((select jsonb_agg(jsonb_build_object('name', color, 'hex', hex) order by n desc, color)
                from (select color, min(color_hex) as hex, count(*) as n from v group by color) t), '[]'::jsonb),
    'sizes', coalesce((select jsonb_agg(distinct size) from v), '[]'::jsonb),
    'min', (select min(price) from v), 'max', (select max(price) from v))
$$;

-- ---------------------------------------------------------------- dashboard reads
-- Sales = goods after discount, before delivery. Cancelled, returned and
-- not-yet-paid online orders don't count. Days are Dhaka days.
create function public.dashboard_stats(p_days int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_from  date := v_today - (p_days - 1);
  v_prev  date := v_from - p_days;
  v_low   int;
begin
  if not public.is_staff() then raise exception using message = 'FORBIDDEN', errcode = '42501'; end if;
  select low_stock_at into v_low from public.store_settings where id = 1;
  return (
    with o as (
      select *, (created_at at time zone 'Asia/Dhaka')::date as day, subtotal - discount as sales
        from public.orders
       where created_at >= (v_prev::timestamp at time zone 'Asia/Dhaka')
         and status not in ('cancelled', 'returned')
         and (payment_method = 'cod' or payment_status = 'paid')),
    cur as (select * from o where day >= v_from),
    prv as (select * from o where day < v_from)
    select jsonb_build_object(
      'from', v_from, 'to', v_today,
      'sales', coalesce((select sum(sales) from cur), 0), 'sales_prev', coalesce((select sum(sales) from prv), 0),
      'orders', (select count(*) from cur), 'orders_prev', (select count(*) from prv),
      'customers', (select count(distinct phone) from cur), 'customers_prev', (select count(distinct phone) from prv),
      'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
                  'sales', coalesce((select sum(sales) from cur where day = d::date), 0),
                  'orders', (select count(*) from cur where day = d::date)) order by d)
                from generate_series(v_from::timestamp, v_today::timestamp, interval '1 day') d),
      'top', coalesce((select jsonb_agg(t) from (
                select i.product_id, i.name, sum(i.quantity)::int as units,
                       sum(i.quantity * i.unit_price)::int as sales
                  from public.order_items i join cur on cur.id = i.order_id
                 group by i.product_id, i.name order by units desc, sales desc, i.name limit 6) t), '[]'::jsonb),
      'categories', coalesce((select jsonb_agg(t) from (
                select coalesce(c.name, 'Uncategorised') as name, sum(i.quantity * i.unit_price)::int as sales
                  from public.order_items i join cur on cur.id = i.order_id
                  left join public.products p on p.id = i.product_id
                  left join public.categories c on c.id = p.category_id
                 group by 1 order by 2 desc limit 6) t), '[]'::jsonb),
      'queue', jsonb_build_object(
        'to_confirm', (select count(*) from public.orders where status = 'pending'
                         and (payment_method = 'cod' or payment_status = 'paid')),
        'to_pack', (select count(*) from public.orders where status in ('confirmed', 'processing')),
        'in_transit', (select count(*) from public.orders where status = 'shipped'),
        'attention', (select count(*) from public.orders where attention is not null),
        'low_stock', (select count(*) from public.product_variants v join public.products p
                        on p.id = v.product_id and p.status = 'active' where v.stock <= v_low)))
  );
end $$;

-- Customers are keyed by phone so guest buyers are included.
create function public.list_customers(p_query text default null, p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception using message = 'FORBIDDEN', errcode = '42501'; end if;
  return (
    with c as (
      select o.phone,
             (array_agg(o.name order by o.created_at desc))[1] as name,
             (array_agg(o.email order by o.created_at desc) filter (where o.email is not null))[1] as email,
             (array_agg(o.district order by o.created_at desc))[1] as district,
             bool_or(o.user_id is not null) as registered,
             count(*)::int as orders,
             count(*) filter (where o.status in ('cancelled', 'returned'))::int as failed,
             coalesce(sum(o.subtotal - o.discount) filter (where o.status not in ('cancelled', 'returned')
                and (o.payment_method = 'cod' or o.payment_status = 'paid')), 0)::int as spent,
             max(o.created_at) as last_order
        from public.orders o group by o.phone),
    m as (select * from c where nullif(trim(p_query), '') is null
            or position(lower(trim(p_query)) in lower(concat_ws(' ', name, phone, email))) > 0)
    select jsonb_build_object('total', (select count(*) from m),
      'items', coalesce((select jsonb_agg(t) from
        (select * from m order by last_order desc limit p_limit offset p_offset) t), '[]'::jsonb)));
end $$;
