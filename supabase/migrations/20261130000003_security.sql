-- Row level security and explicit grants. Nothing is reachable unless listed here.

alter table public.profiles         enable row level security;
alter table public.addresses        enable row level security;
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.product_variants enable row level security;
alter table public.coupons          enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.order_events     enable row level security;
alter table public.payments         enable row level security;
alter table public.stock_movements  enable row level security;
alter table public.store_settings   enable row level security;

-- Supabase grants broadly by default, so start from nothing.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- People
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;   -- never role or email
create policy "read own profile or staff" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select, insert, update, delete on public.addresses to authenticated;
create policy "own addresses" on public.addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Catalogue: public reads what's on sale, staff reads everything
grant select on public.categories, public.products, public.product_images, public.product_variants,
  public.store_settings to anon, authenticated;

create policy "public categories" on public.categories for select to anon, authenticated using (is_active);
create policy "staff categories" on public.categories for select to authenticated using ((select public.is_staff()));
create policy "public products" on public.products for select to anon, authenticated using (status = 'active');
create policy "staff products" on public.products for select to authenticated using ((select public.is_staff()));
create policy "public images" on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
create policy "staff images" on public.product_images for select to authenticated using ((select public.is_staff()));
create policy "public variants" on public.product_variants for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
create policy "staff variants" on public.product_variants for select to authenticated using ((select public.is_staff()));
create policy "public settings" on public.store_settings for select to anon, authenticated using (true);

grant insert, update, delete on public.categories to authenticated;
create policy "staff add categories" on public.categories for insert to authenticated with check ((select public.is_staff()));
create policy "staff edit categories" on public.categories for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "staff delete categories" on public.categories for delete to authenticated using ((select public.is_staff()));

grant update (status, is_featured), delete on public.products to authenticated;
create policy "staff edit products" on public.products for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "admin delete products" on public.products for delete to authenticated using ((select public.is_admin()));

grant update on public.store_settings to authenticated;
create policy "admin settings" on public.store_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Coupons: staff can read. Customers only ever learn whether one code works.
grant select, delete on public.coupons to authenticated;
grant insert (code, kind, value, min_subtotal, max_discount, usage_limit, per_customer, starts_at, ends_at, is_active),
      update (code, kind, value, min_subtotal, max_discount, usage_limit, per_customer, starts_at, ends_at, is_active)
  on public.coupons to authenticated;
create policy "staff read coupons" on public.coupons for select to authenticated using ((select public.is_staff()));
create policy "admin add coupons" on public.coupons for insert to authenticated with check ((select public.is_admin()));
create policy "admin edit coupons" on public.coupons for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin delete coupons" on public.coupons for delete to authenticated using ((select public.is_admin()));

-- Orders: staff read-only through the API; every write goes through a function.
-- Rows carry internal notes and risk flags, so customers get theirs from the
-- server, which selects only the columns they should see.
grant select on public.orders, public.order_items, public.order_events, public.payments,
  public.stock_movements to authenticated;
create policy "staff orders" on public.orders for select to authenticated using ((select public.is_staff()));
create policy "staff items" on public.order_items for select to authenticated using ((select public.is_staff()));
create policy "staff events" on public.order_events for select to authenticated using ((select public.is_staff()));
create policy "staff payments" on public.payments for select to authenticated using ((select public.is_staff()));
create policy "staff movements" on public.stock_movements for select to authenticated using ((select public.is_staff()));

-- Functions
grant execute on function public.is_staff(), public.is_admin() to anon, authenticated;
grant execute on function
  public.search_products(text, text, text, text[], text[], int, int, boolean, boolean, text, int, int),
  public.catalog_facets(text, text) to anon, authenticated;
grant execute on function
  public.set_order_status(uuid, public.order_status, text, text, text, boolean),
  public.mark_refunded(uuid), public.resolve_attention(uuid), public.cancel_my_order(uuid),
  public.save_product(jsonb), public.adjust_stock(uuid, int, text),
  public.set_user_role(uuid, public.user_role),
  public.dashboard_stats(int), public.list_customers(text, int, int) to authenticated;
-- quote_order, place_order, start_payment, record_payment and expire_order stay server only.

-- Product photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

create policy "staff read product images" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select public.is_staff()));
create policy "staff upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_staff()));
create policy "staff delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_staff()));
