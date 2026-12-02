import "server-only";
import raw from "./catalog.json";
import type { Filters } from "../catalog";
import type { Category, Facets, Product, ProductCard, Settings } from "../types";

// Stands in for the database until Supabase keys are added. Nothing here runs once they are.
type DemoProduct = Product & { is_featured: boolean; is_new: boolean };
const products = raw as DemoProduct[];

export const all = () => products;

export const settings: Settings = {
  announcement: "Preview with sample products. Connect Supabase to start selling.",
  support_phone: "", support_email: "", address: "", shipping_inside: 70, shipping_outside: 130,
  free_shipping_over: 2500, low_stock_at: 5, cod_enabled: true, online_enabled: true,
};

function card(p: DemoProduct): ProductCard {
  const colors = [...new Map(p.variants.map((v) => [v.color, v.color_hex]))];
  return {
    id: p.id, slug: p.slug, name: p.name, department: p.department, category: p.category?.name ?? null,
    price: p.price, compare_at_price: p.compare_at_price, is_new: p.is_new, in_stock: p.variants.some((v) => v.stock > 0),
    colors: colors.map(([name, hex]) => ({ name, hex, images: p.images.filter((i) => i.color === name || !i.color).map((i) => i.url) })),
    variants: p.variants.map(({ id, color, size, stock, price }) => ({ id, color, size, stock, price })),
  };
}
const inScope = (p: DemoProduct, department?: string, category?: string) =>
  (!department || p.department === department || p.department === "unisex") && (!category || p.category?.slug === category);

export function search(f: Filters): { total: number; items: ProductCard[] } {
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const hits = products.filter((p) => {
    const hay = [p.name, p.category?.name, p.fabric, p.description, ...p.variants.map((v) => v.color)].join(" ").toLowerCase();
    return inScope(p, f.department, f.category)
      && words.every((w) => hay.includes(w))
      && (!(f.colors?.length || f.sizes?.length) || p.variants.some((v) => v.stock > 0
        && (!f.colors?.length || f.colors.includes(v.color)) && (!f.sizes?.length || f.sizes.includes(v.size))))
      && (f.min == null || p.price >= f.min) && (f.max == null || p.price <= f.max)
      && (!f.sale || p.compare_at_price != null) && (!f.featured || p.is_featured);
  });
  if (f.sort === "price-asc") hits.sort((a, b) => a.price - b.price);
  if (f.sort === "price-desc") hits.sort((a, b) => b.price - a.price);
  const from = f.offset ?? 0;
  return { total: hits.length, items: hits.slice(from, from + (f.limit ?? 24)).map(card) };
}

export function facets(department?: string, category?: string): Facets {
  const scope = products.filter((p) => inScope(p, department, category));
  const variants = scope.flatMap((p) => p.variants);
  const prices = scope.map((p) => p.price);
  return {
    colors: [...new Map(variants.map((v) => [v.color, v.color_hex]))].map(([name, hex]) => ({ name, hex })),
    sizes: [...new Set(variants.map((v) => v.size))],
    min: prices.length ? Math.min(...prices) : null, max: prices.length ? Math.max(...prices) : null,
  };
}

export const product = (slug: string): Product | null => products.find((p) => p.slug === slug) ?? null;
export const cardBySlug = (slug: string): ProductCard | null => { const p = products.find((x) => x.slug === slug); return p ? card(p) : null; };

const order = ["t-shirts", "shirts-blouses", "coats-jackets", "tailoring", "sweats-knits", "trousers-denim", "dresses", "kameez-festive", "accessories"];
export const categories = (): Category[] =>
  [...new Map(products.map((p) => [p.category!.slug, p.category!.name]))]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([slug, name], i) => ({ id: slug, name, slug, position: i, is_active: true }));
