-- Core schema. All money is whole taka (integer), so there is no rounding drift.

create type public.user_role as enum ('customer', 'staff', 'admin');
create type public.department as enum ('men', 'women', 'unisex');
create type public.product_status as enum ('draft', 'active', 'archived');
create type public.order_status as enum
  ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned');
create type public.payment_method as enum ('cod', 'sslcommerz');
create type public.payment_state as enum ('unpaid', 'paid', 'refunded');
create type public.coupon_kind as enum ('percent', 'fixed');

-- ---------------------------------------------------------------- people
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null default '',
  phone       text,
  role        public.user_role not null default 'customer',
  created_at  timestamptz not null default now()
);

create table public.addresses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  label       text not null default 'Home',
  name        text not null,
  phone       text not null check (phone ~ '^01[3-9][0-9]{8}$'),
  division    text not null,
  district    text not null,
  area        text not null,
  address     text not null,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);

-- ---------------------------------------------------------------- catalogue
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  position    int  not null default 0,
  is_active   boolean not null default true
);

create table public.products (
  id                uuid primary key default gen_random_uuid(),
  category_id       uuid references public.categories (id) on delete set null,
  name              text not null check (length(name) between 1 and 160),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description       text not null default '',
  department        public.department not null default 'unisex',
  fabric            text not null default '',
  fit               text not null default '',
  care              text not null default '',
  price             int  not null check (price > 0),
  compare_at_price  int  check (compare_at_price > price),
  status            public.product_status not null default 'draft',
  is_featured       boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index products_listing_idx on public.products (status, department, created_at desc);
create index products_category_idx on public.products (category_id);

create table public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  url         text not null,
  alt         text not null default '',
  color       text,              -- shown when this colour is selected; null = always
  position    int  not null default 0
);
create index product_images_product_idx on public.product_images (product_id, position);

create table public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  sku         text not null unique,
  color       text not null,
  color_hex   text not null default '#888888' check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  size        text not null,
  price       int  check (price > 0),   -- overrides the product price when set
  stock       int  not null default 0 check (stock >= 0),
  position    int  not null default 0,
  constraint product_variants_option_key unique (product_id, color, size) deferrable initially deferred
);
create index product_variants_product_idx on public.product_variants (product_id, position);

-- ---------------------------------------------------------------- selling
create table public.coupons (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (code = upper(code) and code ~ '^[A-Z0-9-]{3,30}$'),
  kind           public.coupon_kind not null,
  value          int not null check (value > 0),
  min_subtotal   int not null default 0 check (min_subtotal >= 0),
  max_discount   int check (max_discount > 0),
  usage_limit    int check (usage_limit > 0),
  per_customer   int check (per_customer > 0),
  used_count     int not null default 0,
  starts_at      timestamptz,
  ends_at        timestamptz,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100)
);

create table public.orders (
  id                  uuid primary key default gen_random_uuid(),
  number              text not null unique,
  access_token        uuid not null default gen_random_uuid(),  -- lets guests open their order
  idempotency_key     uuid not null unique,
  user_id             uuid references auth.users (id) on delete set null,
  name                text not null,
  phone               text not null check (phone ~ '^01[3-9][0-9]{8}$'),
  email               text,
  division            text not null,
  district            text not null,
  area                text not null,
  address             text not null,
  note                text not null default '',
  status              public.order_status not null default 'pending',
  payment_method      public.payment_method not null,
  payment_status      public.payment_state not null default 'unpaid',
  payment_expires_at  timestamptz,       -- online orders only: when held stock is released
  subtotal            int not null check (subtotal >= 0),
  discount            int not null default 0 check (discount >= 0),
  shipping_fee        int not null check (shipping_fee >= 0),
  total               int not null check (total >= 0),
  coupon_code         text,
  courier             text,
  tracking_code       text,
  attention           text,              -- something a person has to resolve
  stock_held          boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (total = subtotal - discount + shipping_fee)
);
create index orders_created_idx on public.orders (created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_phone_idx on public.orders (phone);
create index orders_payment_expiry_idx on public.orders (payment_expires_at)
  where status = 'pending' and payment_status = 'unpaid';

create table public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  product_id  uuid references public.products (id) on delete set null,
  variant_id  uuid references public.product_variants (id) on delete set null,
  name        text not null,
  sku         text not null,
  color       text not null,
  size        text not null,
  image_url   text,
  unit_price  int not null check (unit_price >= 0),
  quantity    int not null check (quantity > 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.order_events (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders (id) on delete cascade,
  actor_id    uuid references public.profiles (id) on delete set null,
  status      public.order_status,
  message     text not null,
  created_at  timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, id);

create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  tran_id     text not null unique,
  amount      int not null,
  status      text not null default 'started' check (status in ('started', 'paid', 'mismatch')),
  val_id      text,
  raw         jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

create table public.stock_movements (
  id          bigint generated always as identity primary key,
  variant_id  uuid not null references public.product_variants (id) on delete cascade,
  delta       int not null,
  reason      text not null,
  order_id    uuid references public.orders (id) on delete set null,
  actor_id    uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index stock_movements_variant_idx on public.stock_movements (variant_id, id desc);

create table public.store_settings (
  id                   int primary key default 1 check (id = 1),
  announcement         text not null default '',
  support_phone        text not null default '',
  support_email        text not null default '',
  address              text not null default '',
  shipping_inside      int not null default 70  check (shipping_inside >= 0),
  shipping_outside     int not null default 130 check (shipping_outside >= 0),
  free_shipping_over   int check (free_shipping_over > 0),
  low_stock_at         int not null default 5 check (low_stock_at >= 0),
  cod_enabled          boolean not null default true,
  online_enabled       boolean not null default true
);
insert into public.store_settings (id) values (1);

-- ---------------------------------------------------------------- triggers
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();
create trigger payments_touch before update on public.payments
  for each row execute function public.touch_updated_at();

-- Every auth user gets a profile. Role is never read from user-supplied metadata.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when new.raw_user_meta_data ->> 'phone' ~ '^01[3-9][0-9]{8}$'
         then new.raw_user_meta_data ->> 'phone' end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Keep a single default address per user.
create function public.single_default_address() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.addresses set is_default = false
   where user_id = new.user_id and id <> new.id and is_default;
  return new;
end $$;
create trigger addresses_single_default after insert or update of is_default on public.addresses
  for each row when (new.is_default) execute function public.single_default_address();
