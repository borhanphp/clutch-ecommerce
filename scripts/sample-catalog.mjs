// Writes supabase/seed.sql and the preview catalogue from the sample products below.
// Photos live in public/photos. Run with: npm run sample-catalog
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const HEX = {
  White: "#f4f3f0", Black: "#1c1c1e", Sky: "#a8c4dd", Burgundy: "#5a2430", Khaki: "#a08a66", Navy: "#1f2b4d", Camel: "#bf8a55",
  "Light wash": "#8fa9c4", Brown: "#6b4a3d", Rust: "#b5653f", Orange: "#e07b1f", Blush: "#e6c3c3", Grey: "#8f989c", Blue: "#56779d",
  Indigo: "#2b3445", Ivory: "#ece4d3", "Grey check": "#8c8b88", "Navy stripe": "#3b4156", Cream: "#e9dcc0", Red: "#c0202b",
  "Powder blue": "#c3ced8", Rose: "#d49a92", Marigold: "#e5a11c", Emerald: "#1f9d63", Mint: "#bcd8cc", Charcoal: "#4d5056", Natural: "#b08a58",
};
const WOMEN = ["XS", "S", "M", "L", "XL"], ONE = ["One size"];
const CATS = [["Shirts & blouses", "shirts-blouses"], ["Coats & jackets", "coats-jackets"], ["Tailoring", "tailoring"],
  ["Sweats & knits", "sweats-knits"], ["Trousers & denim", "trousers-denim"], ["Dresses", "dresses"], ["Kameez & festive", "kameez-festive"], ["Accessories", "accessories"]];
const COLD = "Machine wash cold with similar colours. Line dry in shade. Warm iron.", DRY = "Dry clean only.";
const P = (name, dept, cat, price, was, colors, sizes, featured, fabric, fit, description, care = COLD) =>
  ({ name, dept, cat, price, was, colors, sizes, featured, fabric, fit, description, care });

// colour: [photo, photo, ...]. "x+" also uses the close-up, x-detail. Newest first.
const PRODUCTS = [
  P("Ivory Wool Blazer", "women", "tailoring", 5490, null, { Ivory: ["blazer-ivory-1+"] }, WOMEN, 1, "70% wool, 30% viscose", "Relaxed through the shoulder, longer in the body.", "A soft-shouldered blazer with a deep lapel and a single button. Wear it with matching trousers, or over nothing more than a tee.", DRY),
  P("Camel Long Coat", "women", "coats-jackets", 7990, null, { Camel: ["coat-camel-1+"] }, WOMEN, 1, "60% wool, 40% polyester", "Straight and below the knee. Size down for a closer fit.", "One clean line from shoulder to hem. The coat that makes whatever is under it look considered.", DRY),
  P("Belted Shirt Dress", "women", "dresses", 2990, null, { Cream: ["shirtdress-cream-1+"] }, WOMEN, 1, "55% linen, 45% cotton, 150 gsm", "Loose, with a self-tie belt.", "Washed linen with a full sleeve and a belt you can take or leave. Made for the last warm weeks and the first cool ones."),
  P("Straight Jean", "women", "trousers-denim", 2490, null, { Blue: ["jean-blue-1+", "jean-blue-2"] }, ["26", "28", "30", "32", "34"], 1, "99% cotton, 1% elastane, 12 oz", "High rise, straight from the hip.", "A true mid blue with no rips and no tricks. The leg is straight, so it works with a heel or a flat."),
  P("Embroidered Long Dress", "women", "kameez-festive", 4290, null, { Marigold: ["longdress-1+"] }, WOMEN, 1, "100% cotton, hand-finished embroidery", "Straight, ankle length, with a fabric belt.", "Marigold cotton with floral embroidery at the yoke and hem. For gaye holud, Pohela Falgun, or any day that deserves it.", "Hand wash cold, inside out."),
  P("Loopback Sweatshirt", "women", "sweats-knits", 1890, null, { Orange: ["sweat-orange-1+"], White: ["sweat-white-1"] }, WOMEN, 1, "100% cotton loopback fleece, 320 gsm", "Regular, with room for a tee underneath.", "Unbrushed inside, so it's warm enough for a Dhaka January and light enough for the rest of winter."),
  P("Grey Check Blazer", "women", "tailoring", 4990, 5990, { "Grey check": ["blazer-check-1+"] }, WOMEN, 0, "65% polyester, 33% viscose, 2% elastane", "Oversized, double-breasted.", "Borrowed proportions in a small-scale check. Push the sleeves up and let it do the work.", DRY),
  P("Broderie Blouse", "women", "shirts-blouses", 1890, null, { White: ["volume-1+"] }, WOMEN, 0, "100% cotton broderie", "Loose, with a full sleeve.", "Cutwork cotton with a generous sleeve. Tie it at the waist or leave it long."),
  P("Wrap Coat", "women", "coats-jackets", 6990, 8490, { Blue: ["coat-blue-1+"] }, WOMEN, 0, "50% wool, 50% polyester", "Loose, belted, below the knee.", "A cold-weather blue that lifts everything grey around it.", DRY),
  P("Print Midi Dress", "women", "dresses", 2790, null, { Red: ["printdress-1+"] }, WOMEN, 0, "100% viscose", "Fitted to the waist, full below.", "A small print on a strong red, with a collar, a wide belt and a skirt that moves."),
  P("Embroidered Kameez", "women", "kameez-festive", 3490, null, { Emerald: ["kameez-1+"] }, WOMEN, 0, "Cotton silk, with a chiffon dupatta", "Straight, below the knee.", "Multicolour threadwork panels with an emerald dupatta. Bright in daylight, brighter in photographs.", "Dry clean the first time, then hand wash cold."),
  P("Fine Roll Neck", "women", "sweats-knits", 1690, null, { Black: ["rollneck-1+"] }, WOMEN, 0, "95% viscose, 5% elastane", "Close, long enough to stay tucked.", "Thin enough to layer, opaque enough not to."),
  P("Bengal Stripe Shirt", "women", "shirts-blouses", 1690, null, { "Navy stripe": ["stripe-1+"] }, WOMEN, 0, "100% cotton poplin, 115 gsm", "Regular. Take your usual size.", "Named after the cloth this region made famous. A bold stripe in a fine, cool cotton."),
  P("Denim Shirt Dress", "women", "dresses", 2490, null, { Blue: ["denimdress-1+"] }, WOMEN, 0, "100% cotton denim, 6 oz", "Fitted above the waist, full below.", "Light denim that moves like a dress, with snap buttons all the way down."),
  P("Pocket Trouser", "women", "trousers-denim", 1890, null, { Rose: ["trouser-rose-1+"] }, WOMEN, 0, "65% viscose, 35% linen, 190 gsm", "High elastic waist, gathered at the ankle.", "Two real pockets and a waistband that forgives lunch."),
  P("Tie-Neck Blouse", "women", "shirts-blouses", 1790, 2190, { Ivory: ["tieblouse-1+"] }, WOMEN, 0, "100% viscose crepe", "Regular, with a buttoned cuff.", "A contrast tie that can be knotted, draped or left undone."),
  P("Sheath Dress", "women", "dresses", 2890, 3490, { "Powder blue": ["sheath-1+"] }, WOMEN, 0, "68% polyester, 29% viscose, 3% elastane", "Fitted, to the knee.", "A fine-texture stripe, a clean neckline and just enough stretch to sit down in."),
  P("Net Anarkali", "women", "kameez-festive", 5490, null, { Mint: ["anarkali-1+"] }, WOMEN, 0, "Embroidered net, cotton lining", "Fitted bodice, full flare to the ankle.", "Layers of embroidered net with a matching dupatta. Made to be seen moving.", DRY),
  P("Washed Cap", "women", "accessories", 650, 790, { Charcoal: ["cap-charcoal-1"], White: ["cap-white-1"] }, ONE, 0, "100% washed cotton twill", "Adjustable, 56 to 60 cm.", "Low crown, curved brim and a strap that adjusts with one hand."),
  P("Everyday Tote", "women", "accessories", 590, null, { Natural: ["tote-1+"] }, ONE, 0, "Woven jute and cotton blend", "38 × 42 cm, with a 28 cm handle drop.", "A sturdy carry-all with a flat base, made from what this delta grows best.", "Wipe clean."),
];

const q = (s) => (s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`);
let sql = `-- Sample catalogue. Generated by scripts/sample-catalog.mjs; safe to run more than once.
update public.store_settings set
  announcement = 'Free delivery over ৳2,500. Cash on delivery across Bangladesh.',
  free_shipping_over = 2500
where id = 1 and announcement = '';

insert into public.categories (name, slug, position) values
${CATS.map(([n, s], i) => `  (${q(n)}, ${q(s)}, ${i + 1})`).join(",\n")}
on conflict (slug) do nothing;

insert into public.coupons (code, kind, value, min_subtotal, max_discount, per_customer) values
  ('WELCOME10', 'percent', 10, 1000, 300, 1),
  ('FLAT150', 'fixed', 150, 2000, null, null)
on conflict (code) do nothing;

do $$
declare pid uuid;
begin
`;
const demo = [];
PRODUCTS.forEach((p, pi) => {
  const s = slug(p.name), base = `CL${String(pi + 1).padStart(2, "0")}`;
  const images = [], variants = [];
  Object.entries(p.colors).forEach(([color, photos], ci) => {
    const add = (file, alt) => images.push({ url: `/photos/${file}.jpg`, alt, color });
    for (const photo of photos) add(photo.replace("+", ""), `${p.name} in ${color.toLowerCase()}`);
    for (const photo of photos) if (photo.endsWith("+")) add(photo.replace("+", "-detail"), `Close-up of the ${p.name.toLowerCase()} in ${color.toLowerCase()}`);
    p.sizes.forEach((size, zi) => {
      // A fixed spread: mostly healthy, some low, a few sold out.
      const r = (pi * 7 + ci * 5 + zi * 11) % 17;
      variants.push({ color, hex: HEX[color], size, stock: r === 0 ? 0 : r < 4 ? r : 6 + ((r * 3) % 24), sku: `${base}-${slug(color).slice(0, 6).toUpperCase()}-${slug(size).toUpperCase()}` });
    });
  });
  demo.push({
    id: `demo-${pi}`, name: p.name, slug: s, description: p.description, department: p.dept, fabric: p.fabric, fit: p.fit, care: p.care,
    category: { name: CATS.find((c) => c[1] === p.cat)[0], slug: p.cat }, price: p.price, compare_at_price: p.was, is_featured: !!p.featured, is_new: pi < 10,
    images, variants: variants.map((v, i) => ({ id: `demo-${pi}-${i}`, color: v.color, color_hex: v.hex, size: v.size, price: null, stock: v.stock })),
  });
  sql += `
  if not exists (select 1 from public.products where slug = ${q(s)}) then
    insert into public.products (category_id, name, slug, description, department, fabric, fit, care, price, compare_at_price, status, is_featured, created_at)
    values ((select id from public.categories where slug = ${q(p.cat)}), ${q(p.name)}, ${q(s)}, ${q(p.description)}, ${q(p.dept)}, ${q(p.fabric)}, ${q(p.fit)}, ${q(p.care)}, ${p.price}, ${p.was ?? "null"}, 'active', ${!!p.featured}, now() - interval '${pi * 2} days')
    returning id into pid;
    insert into public.product_images (product_id, url, alt, color, position) values
      ${images.map((m, i) => `(pid, ${q(m.url)}, ${q(m.alt)}, ${q(m.color)}, ${i + 1})`).join(",\n      ")};
    insert into public.product_variants (product_id, sku, color, color_hex, size, stock, position) values
      ${variants.map((v, i) => `(pid, ${q(v.sku)}, ${q(v.color)}, ${q(v.hex)}, ${q(v.size)}, ${v.stock}, ${i + 1})`).join(",\n      ")};
  end if;
`;
});
sql += "end $$;\n";
writeFileSync(join(root, "supabase", "seed.sql"), sql);
// The same catalogue as JSON, so the storefront can be previewed before Supabase is connected.
mkdirSync(join(root, "src", "lib", "demo"), { recursive: true });
writeFileSync(join(root, "src", "lib", "demo", "catalog.json"), JSON.stringify(demo));
console.log(`${PRODUCTS.length} products`);
