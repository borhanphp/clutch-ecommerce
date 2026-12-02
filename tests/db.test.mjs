// Runs the real migrations and seed on an in-process Postgres. No network, no Supabase project.
// npm test
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const dir = new URL("../supabase/", import.meta.url);
const db = new PGlite();
const ids = {};

before(async () => {
  // The parts of Supabase the migrations rely on, including its permissive default grants.
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create schema storage;
    grant usage on schema auth, storage, public to anon, authenticated, service_role;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  `);
  const files = readdirSync(new URL("migrations/", dir)).sort();
  for (const f of files) await db.exec(readFileSync(new URL(`migrations/${f}`, dir), "utf8"));
  const seed = readFileSync(new URL("seed.sql", dir), "utf8");
  await db.exec(seed);
  await db.exec(seed); // the seed must be re-runnable
  for (const who of ["alice", "bob", "staff", "admin"]) {
    const r = await db.query(
      `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
      [`${who}@example.com`, { full_name: who, role: "admin" }],
    );
    ids[who] = r.rows[0].id;
  }
  await db.query(`update profiles set role = 'staff' where id = $1`, [ids.staff]);
  await db.query(`update profiles set role = 'admin' where id = $1`, [ids.admin]);
});

let v1, v2; // the two colours of the cap, priced at 690 taka for these tests
beforeEach(async () => {
  await db.exec(`
    delete from stock_movements; delete from orders; update coupons set used_count = 0;
    update store_settings set shipping_inside = 70, shipping_outside = 130, free_shipping_over = 2500,
      cod_enabled = true, online_enabled = true;
    update product_variants set stock = 10;
    update products set status = 'active', price = 690 where slug = 'washed-cap';`);
  const r = await db.query(`select v.id from product_variants v join products p on p.id = v.product_id
    where p.slug = 'washed-cap' order by v.position limit 2`);
  [v1, v2] = r.rows.map((x) => x.id);
});

/** Runs sql as a given visitor, exactly as the API would. */
async function as(who, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('test.uid', $1, true)`, [ids[who] ?? ""]);
    const role = who === "service" ? "service_role" : who === "anon" ? "anon" : "authenticated";
    await tx.exec(`set local role ${role}`);
    return (await tx.query(sql, params)).rows;
  });
}
const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const stock = async (id) => (await one(`select stock from product_variants where id = $1`, [id])).stock;
const order = (id) => one(`select * from orders where id = $1`, [id]);
const draft = (o = {}) => ({
  idempotency_key: randomUUID(), name: "Test", phone: "01712345678", email: "", division: "Dhaka", district: "Dhaka",
  area: "Mirpur", address: "House 1, Road 2", payment_method: "cod", items: [{ variant_id: v1, quantity: 2 }],
  expected_total: 690 * 2 + 70, ...o,
});
const place = async (o) => (await as("service", `select place_order($1) r`, [draft(o)]))[0].r;
const setStatus = (who, id, s, restock = true) =>
  as(who, `select set_order_status($1, $2, '', null, null, $3)`, [id, s, restock]);
const pay = async (id) => (await as("service", `select start_payment($1) r`, [id]))[0].r;
const record = async (tran, amount, risky = false, currency = "BDT") =>
  (await as("service", `select record_payment($1, 'V1', $2, $3, $4, '{}') r`, [tran, amount, currency, risky]))[0].r;
const online = (o = {}) => place({ payment_method: "sslcommerz", ...o });
const fails = (p, re) => assert.rejects(p, (e) => re.test(`${e.message} ${e.detail ?? ""}`) || assert.fail(`wrong error: ${e.message}`));

// ------------------------------------------------------------------ placing orders
test("an order takes stock, snapshots prices and logs the movement", async () => {
  const o = await place();
  assert.equal(o.total, 1450);
  assert.match(o.number, /^CL-[0-9A-F]{8}$/);
  assert.equal(await stock(v1), 8);
  const item = await one(`select * from order_items where order_id = $1`, [o.id]);
  assert.equal(item.unit_price, 690);
  assert.match(item.image_url, /photos\/cap-/);
  assert.equal((await one(`select delta from stock_movements where order_id = $1`, [o.id])).delta, -2);
});

test("the same idempotency key never orders twice", async () => {
  const key = randomUUID();
  const a = await place({ idempotency_key: key }), b = await place({ idempotency_key: key });
  assert.equal(a.id, b.id);
  assert.equal(await stock(v1), 8);
});

test("can't oversell, and a failed order changes nothing", async () => {
  await fails(place({ items: [{ variant_id: v2, quantity: 1 }, { variant_id: v1, quantity: 11 }], expected_total: 8280 }), /OUT_OF_STOCK/);
  assert.equal(await stock(v1), 10);
  assert.equal(await stock(v2), 10);
  assert.equal((await one(`select count(*)::int n from orders`)).n, 0);
});

test("splitting one variant over several lines doesn't get round the stock check", () =>
  fails(place({ items: [{ variant_id: v1, quantity: 6 }, { variant_id: v1, quantity: 6 }] }), /OUT_OF_STOCK/));

for (const quantity of [0, -1, 21]) {
  test(`rejects quantity ${quantity}`, () => fails(place({ items: [{ variant_id: v1, quantity }] }), /BAD_QUANTITY/));
}

test("rejects an empty cart", () => fails(place({ items: [] }), /EMPTY_CART/));

test("a price change since checkout loaded is refused, not silently charged", async () => {
  await db.query(`update products set price = 750 where slug = 'washed-cap'`);
  await fails(place(), /PRICE_CHANGED/);
});

test("a product taken off sale can't be bought", async () => {
  await db.query(`update products set status = 'archived' where slug = 'washed-cap'`);
  await fails(place(), /ITEM_UNAVAILABLE/);
});

test("delivery: Dhaka, outside Dhaka, and free over the threshold", async () => {
  assert.equal((await quote(1, "Dhaka")).shipping_fee, 70);
  assert.equal((await quote(1, "Sylhet")).shipping_fee, 130);
  assert.equal((await quote(4, "Sylhet")).shipping_fee, 0);
});
const quote = async (n, d, coupon = null) =>
  (await as("service", `select quote_order($1::text::jsonb, $2, $3) r`, [JSON.stringify([{ variant_id: v1, quantity: n }]), d, coupon]))[0].r;

test("one phone can't hold more than three unconfirmed orders", async () => {
  for (let i = 0; i < 3; i++) await place({ items: [{ variant_id: v1, quantity: 1 }], expected_total: 760 });
  await fails(place({ items: [{ variant_id: v1, quantity: 1 }], expected_total: 760 }), /TOO_MANY_PENDING/);
});

test("a switched-off payment method is refused", async () => {
  await db.query(`update store_settings set cod_enabled = false`);
  await fails(place(), /PAYMENT_METHOD_OFF/);
});

// ------------------------------------------------------------------ coupons
test("percent coupon: discount, usage count, once per customer, returned on cancel", async () => {
  const o = await place({ coupon_code: " welcome10 ", expected_total: 1380 - 138 + 70 });
  assert.equal(o.total, 1312);
  const used = async () => (await one(`select used_count n from coupons where code = 'WELCOME10'`)).n;
  assert.equal(await used(), 1);
  await fails(place({ coupon_code: "WELCOME10", expected_total: 1312 }), /already used/);
  await setStatus("staff", o.id, "cancelled");
  assert.equal(await used(), 0);
  await place({ coupon_code: "WELCOME10", expected_total: 1312 });
});

test("percent coupon respects its cap and minimum", async () => {
  assert.equal((await quote(8, "Dhaka", "WELCOME10")).discount, 300);
  assert.match((await quote(1, "Dhaka", "WELCOME10")).coupon_error, /at least ৳1000/);
  assert.match((await quote(1, "Dhaka", "NOPE")).coupon_error, /isn't valid/);
});

// ------------------------------------------------------------------ lifecycle
test("COD happy path collects payment on delivery", async () => {
  const { id } = await place();
  for (const s of ["confirmed", "processing", "shipped", "delivered"]) await setStatus("staff", id, s);
  const o = await order(id);
  assert.equal(o.payment_status, "paid");
  assert.equal(await stock(v1), 8);
});

test("steps can't be skipped or reversed", async () => {
  const { id } = await place();
  await fails(setStatus("staff", id, "shipped"), /BAD_TRANSITION/);
  await setStatus("staff", id, "cancelled");
  await fails(setStatus("staff", id, "confirmed"), /BAD_TRANSITION/);
});

test("cancelling restocks exactly once", async () => {
  const { id } = await place();
  await setStatus("staff", id, "cancelled");
  assert.equal(await stock(v1), 10);
  await fails(setStatus("staff", id, "cancelled"), /BAD_TRANSITION/);
  assert.equal(await stock(v1), 10);
});

test("returns restock only when asked, and flag a refund if paid", async () => {
  for (const [restock, expected] of [[true, 10], [false, 8]]) {
    await db.query(`update product_variants set stock = 10 where id = $1`, [v1]);
    const { id } = await place();
    for (const s of ["confirmed", "processing", "shipped", "delivered"]) await setStatus("staff", id, s);
    await setStatus("staff", id, "returned", restock);
    assert.equal(await stock(v1), expected);
    assert.match((await order(id)).attention, /Refund/);
    await as("staff", `select mark_refunded($1)`, [id]);
    assert.equal((await order(id)).payment_status, "refunded");
  }
});

test("an unpaid online order can't be fulfilled", async () => {
  const { id } = await online();
  await fails(setStatus("staff", id, "confirmed"), /NOT_PAID/);
});

// ------------------------------------------------------------------ payments
test("payment confirms the order, and replays are harmless", async () => {
  const { id } = await online();
  const p = await pay(id);
  assert.equal(p.amount, 1450);
  assert.ok(p.tran_id.length <= 30);
  assert.equal(await record(p.tran_id, "1450.00"), "paid");
  assert.equal(await record(p.tran_id, "1450.00"), "paid");
  const o = await order(id);
  assert.deepEqual([o.status, o.payment_status, o.attention], ["confirmed", "paid", null]);
  assert.equal((await one(`select count(*)::int n from order_events where order_id = $1 and message = 'Payment received'`, [id])).n, 1);
});

for (const [amount, cur] of [["1.00", "BDT"], ["1450.00", "USD"]]) {
  test(`paying ${amount} ${cur} doesn't mark the order paid`, async () => {
    const { id } = await online();
    const p = await pay(id);
    assert.equal(await record(p.tran_id, amount, false, cur), "mismatch");
    const o = await order(id);
    assert.equal(o.payment_status, "unpaid");
    assert.match(o.attention, /was due/);
  });
}

test("a risky payment is held for a person", async () => {
  const { id } = await online();
  const p = await pay(id);
  await record(p.tran_id, "1450", true);
  const o = await order(id);
  assert.deepEqual([o.status, o.payment_status], ["pending", "paid"]);
  assert.match(o.attention, /high risk/);
});

test("paying twice flags a refund", async () => {
  const { id } = await online();
  const a = await pay(id), b = await pay(id);
  await record(a.tran_id, "1450");
  assert.equal(await record(b.tran_id, "1450"), "duplicate");
  assert.match((await order(id)).attention, /Paid twice/);
});

test("expiry releases stock, and a late payment is flagged rather than lost", async () => {
  const { id } = await online();
  const p = await pay(id);
  const expire = async () => (await as("service", `select expire_order($1) r`, [id]))[0].r;
  assert.equal(await expire(), false, "not due yet");
  await db.query(`update orders set payment_expires_at = now() - interval '1 minute' where id = $1`, [id]);
  assert.equal(await expire(), true);
  assert.equal(await expire(), false);
  assert.equal(await stock(v1), 10);
  assert.equal(await record(p.tran_id, "1450"), "late");
  const o = await order(id);
  assert.deepEqual([o.status, o.payment_status], ["cancelled", "paid"]);
  assert.match(o.attention, /Refund/);
});

test("a paid or COD order never expires", async () => {
  const a = await online();
  const p = await pay(a.id);
  await record(p.tran_id, "1450");
  const b = await place();
  await db.query(`update orders set payment_expires_at = now() - interval '1 day' where id = $1`, [a.id]);
  for (const id of [a.id, b.id]) assert.equal((await as("service", `select expire_order($1) r`, [id]))[0].r, false);
});

test("unknown transactions are ignored, and COD orders can't start a payment", async () => {
  assert.equal(await record("nope", "1"), "unknown");
  const { id } = await place();
  await fails(pay(id), /NOT_PAYABLE/);
});

// ------------------------------------------------------------------ who can do what
const everyTable = "profiles addresses categories products product_images product_variants coupons orders order_items order_events payments stock_movements store_settings".split(" ");

test("signing up can't choose a role", async () => {
  assert.equal((await one(`select role from profiles where id = $1`, [ids.alice])).role, "customer");
});

test("every table has row level security on", async () => {
  const r = await db.query(`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
  assert.deepEqual(r.rows, []);
});

test("visitors can't write to any table", async () => {
  for (const t of everyTable) {
    await fails(as("anon", `delete from ${t}`), /permission denied/);
    await fails(as("anon", `insert into ${t} default values`), /permission denied/);
  }
});

for (const who of ["anon", "alice"]) {
  test(`${who} can't read orders, payments, coupons or stock history`, async () => {
    await place({ user_id: ids.alice });
    for (const t of ["orders", "order_items", "order_events", "payments", "coupons", "stock_movements"]) {
      const rows = await as(who, `select * from ${t}`).catch((e) => { assert.match(e.message, /permission denied/); return []; });
      assert.equal(rows.length, 0, t);
    }
  });

  test(`${who} can't call server-only or staff functions`, async () => {
    const id = randomUUID();
    const calls = {
      quote_order: [`select quote_order('[]', 'Dhaka')`], place_order: [`select place_order('{}')`],
      start_payment: [`select start_payment('${id}')`], expire_order: [`select expire_order('${id}')`],
      record_payment: [`select record_payment('x', 'x', 1, 'BDT', false, '{}')`],
      release_stock: [`select release_stock(null, '', null)`], cancel: [`select cancel_locked_order(null, '', null)`],
      status: [`select set_order_status('${id}', 'confirmed')`], refund: [`select mark_refunded('${id}')`],
      resolve: [`select resolve_attention('${id}')`], save: [`select save_product('{"variants":[]}')`],
      stock: [`select adjust_stock('${v1}', 5, '')`], role: [`select set_user_role('${ids.alice}', 'admin')`],
      stats: [`select dashboard_stats(30)`], customers: [`select list_customers()`],
    };
    for (const [name, [sql]] of Object.entries(calls)) await fails(as(who, sql), /permission denied|FORBIDDEN/, name);
    assert.equal(await stock(v1), 10);
  });
}

test("a customer can't promote themselves or change catalogue data", async () => {
  await fails(as("alice", `update profiles set role = 'admin' where id = $1`, [ids.alice]), /permission denied/);
  await fails(as("alice", `update profiles set email = 'x' where id = $1`, [ids.alice]), /permission denied/);
  await fails(as("alice", `update products set price = 1`), /permission denied/);
  await fails(as("alice", `update product_variants set stock = 99`), /permission denied/);
  assert.equal((await as("alice", `update products set status = 'draft' returning id`)).length, 0);
  assert.equal((await as("alice", `update store_settings set shipping_inside = 0 returning id`)).length, 0);
  assert.equal((await as("alice", `delete from categories returning id`)).length, 0);
});

test("customers see only their own profile and addresses", async () => {
  assert.deepEqual((await as("alice", `select email from profiles`)).map((r) => r.email), ["alice@example.com"]);
  const add = (who, uid) => as(who, `insert into addresses (user_id, name, phone, division, district, area, address, is_default)
    values ($1, 'A', '01712345678', 'Dhaka', 'Dhaka', 'Mirpur', 'x', true)`, [uid]);
  await add("alice", ids.alice);
  await add("alice", ids.alice);
  await fails(add("bob", ids.alice), /row-level security/);
  assert.equal((await as("bob", `select * from addresses`)).length, 0);
  assert.equal((await as("alice", `select * from addresses where is_default`)).length, 1);
});

test("drafts are hidden from shoppers, including their variants and photos", async () => {
  await db.query(`update products set status = 'draft' where slug = 'washed-cap'`);
  for (const who of ["anon", "alice"]) {
    assert.equal((await as(who, `select id from products where slug = 'washed-cap'`)).length, 0);
    assert.equal((await as(who, `select id from product_variants where id = $1`, [v1])).length, 0);
  }
  assert.equal((await as("staff", `select id from product_variants where id = $1`, [v1])).length, 1);
});

test("customers cancel only their own COD orders", async () => {
  const { id } = await place({ user_id: ids.alice });
  await fails(as("bob", `select cancel_my_order($1)`, [id]), /ORDER_NOT_FOUND/);
  await as("alice", `select cancel_my_order($1)`, [id]);
  assert.equal(await stock(v1), 10);
  const o = await online({ user_id: ids.alice });
  await fails(as("alice", `select cancel_my_order($1)`, [o.id]), /BAD_TRANSITION/);
});

test("staff can't do admin things", async () => {
  await fails(as("staff", `select set_user_role($1, 'admin')`, [ids.staff]), /FORBIDDEN/);
  assert.equal((await as("staff", `update store_settings set shipping_inside = 0 returning id`)).length, 0);
  await fails(as("staff", `insert into coupons (code, kind, value) values ('FREE', 'percent', 100)`), /row-level security/);
  assert.equal((await as("staff", `delete from products returning id`)).length, 0);
  await fails(as("staff", `update product_variants set stock = 99`), /permission denied/);
  await fails(as("staff", `update orders set total = 0`), /permission denied/);
});

test("admins set roles but can't lock themselves out", async () => {
  await as("admin", `select set_user_role($1, 'staff')`, [ids.bob]);
  await as("admin", `select set_user_role($1, 'customer')`, [ids.bob]);
  await fails(as("admin", `select set_user_role($1, 'customer')`, [ids.admin]), /SELF_ROLE/);
});

test("only staff can upload product photos", async () => {
  const up = (who, b = "product-images") => as(who, `insert into storage.objects (bucket_id, name) values ($1, 'a.webp')`, [b]);
  for (const who of ["anon", "alice"]) await fails(up(who), /row-level security/);
  await up("staff");
  await fails(up("staff", "other"), /row-level security/);
});

// ------------------------------------------------------------------ catalogue and dashboard
const product = (o = {}) => ({
  name: "New", slug: `new-${randomUUID().slice(0, 8)}`, description: "", department: "men", fabric: "", fit: "", care: "", price: 500,
  compare_at_price: null, status: "active", is_featured: false, category_id: null, images: [],
  variants: [{ sku: randomUUID(), color: "Ink", color_hex: "#000000", size: "M", price: null, stock: 4 },
    { sku: randomUUID(), color: "Ink", color_hex: "#000000", size: "L", price: 550, stock: 0 }], ...o,
});

test("saving a product: create, swap sizes, keep live stock, remove a variant", async () => {
  const p = product();
  const id = (await as("staff", `select save_product($1) r`, [p]))[0].r;
  const rows = async () => (await db.query(`select * from product_variants where product_id = $1 order by position`, [id])).rows;
  const [a, b] = await rows();
  assert.equal(a.stock, 4);
  await db.query(`update product_variants set stock = 3 where id = $1`, [a.id]); // a sale lands mid-edit
  await as("staff", `select save_product($1)`, [{ ...p, id, variants: [{ ...a, size: "L", stock: 4 }, { ...b, size: "M" }] }]);
  const after = await rows();
  assert.deepEqual(after.map((x) => [x.id, x.size, x.stock]), [[a.id, "L", 3], [b.id, "M", 0]]);
  await as("staff", `select save_product($1)`, [{ ...p, id, variants: [a] }]);
  assert.equal((await rows()).length, 1);
  await db.query(`delete from products where id = $1`, [id]);
});

test("can't publish without variants, or give two products one slug", async () => {
  await fails(as("staff", `select save_product($1)`, [product({ variants: [] })]), /NO_VARIANTS/);
  await fails(as("staff", `select save_product($1)`, [product({ slug: "washed-cap" })]), /duplicate key/);
});

test("stock adjustments can't go below zero", async () => {
  assert.equal((await as("staff", `select adjust_stock($1, -4, 'Damaged') r`, [v1]))[0].r, 6);
  await fails(as("staff", `select adjust_stock($1, -7, '')`, [v1]), /NEGATIVE_STOCK/);
});

test("search filters and sorts", async () => {
  const s = async (args) => (await as("anon", `select search_products(${args}) r`))[0].r;
  assert.equal((await s("")).total, 20);
  const women = await s(`p_department => 'women', p_limit => 60`);
  assert.ok(women.items.length === 20 && women.items.every((i) => i.department === "women"));
  assert.ok((await s(`p_query => 'linen shirt'`)).items.some((i) => i.slug === "belted-shirt-dress"));
  assert.equal((await s(`p_query => 'zzzz'`)).total, 0);
  const asc = (await s(`p_sort => 'price-asc', p_limit => 60`)).items.map((i) => i.price);
  assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
  assert.ok((await s(`p_sale => true`)).items.every((i) => i.compare_at_price > i.price));
  const p1 = await s(`p_limit => 8`), p2 = await s(`p_limit => 8, p_offset => 8`);
  assert.equal(new Set([...p1.items, ...p2.items].map((i) => i.id)).size, 16);
  assert.ok((await s(`p_colors => array['Blue'], p_sizes => array['M']`)).items.length >= 2);
  const sweat = (await s(`p_query => 'loopback sweatshirt'`)).items[0];
  assert.deepEqual(sweat.colors.map((c) => c.name), ["Orange", "White"]);
  assert.deepEqual(sweat.colors.map((c) => c.images.length), [2, 1]);
  assert.ok(sweat.colors.every((c) => c.images.every((u) => u.startsWith(`/photos/sweat-${c.name.toLowerCase()}-`))));
  assert.equal(sweat.variants.length, 10);
  const f = (await as("anon", `select catalog_facets('women', null) r`))[0].r;
  assert.ok(f.colors.length > 5 && f.min < f.max);
});

test("dashboard counts real sales only", async () => {
  const a = await place();                                   // counts: COD, 1380
  await online({ phone: "01812345678" });                    // unpaid online: no
  const c = await place({ phone: "01912345678" });           // cancelled: no
  await setStatus("staff", c.id, "cancelled");
  await db.query(`update orders set created_at = now() - interval '35 days' where id = $1`, [a.id]);
  await place({ coupon_code: "WELCOME10", expected_total: 1312 });
  const r = (await as("staff", `select dashboard_stats(30) r`))[0].r;
  assert.deepEqual([r.sales, r.orders, r.sales_prev, r.orders_prev], [1242, 1, 1380, 1]);
  assert.equal(r.daily.length, 30);
  assert.equal(r.daily.reduce((n, x) => n + x.sales, 0), 1242);
  assert.equal(r.queue.to_confirm, 2);
  assert.equal(r.top[0].units, 2);
  const cust = (await as("staff", `select list_customers() r`))[0].r;
  assert.equal(cust.total, 3);
});
