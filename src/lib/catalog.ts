import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isConfigured } from "./env";
import { publicClient } from "./supabase/server";
import * as demo from "./demo";
import type { Category, Facets, Product, ProductCard, Settings } from "./types";

export type Filters = {
  department?: "men" | "women"; category?: string; q?: string; colors?: string[]; sizes?: string[];
  min?: number; max?: number; sale?: boolean; featured?: boolean; sort?: string; limit?: number; offset?: number;
};

// Catalogue reads are shared by every visitor and cached. Saving a product or
// selling stock expires the "catalog" tag, so pages don't show stale sizes.

export async function searchProducts(f: Filters): Promise<{ total: number; items: ProductCard[] }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  if (!isConfigured) return demo.search(f);
  const { data, error } = await publicClient().rpc("search_products", {
    p_department: f.department ?? null, p_category: f.category ?? null, p_query: f.q || null,
    p_colors: f.colors?.length ? f.colors : null, p_sizes: f.sizes?.length ? f.sizes : null,
    p_min: f.min ?? null, p_max: f.max ?? null, p_sale: !!f.sale, p_featured: !!f.featured,
    p_sort: f.sort ?? "newest", p_limit: f.limit ?? 24, p_offset: f.offset ?? 0,
  });
  if (error) throw new Error(`search_products: ${error.message}`);
  return data;
}

export async function getFacets(department?: string, category?: string): Promise<Facets> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  if (!isConfigured) return demo.facets(department, category);
  const { data, error } = await publicClient().rpc("catalog_facets", {
    p_department: department ?? null, p_category: category ?? null,
  });
  if (error) throw new Error(`catalog_facets: ${error.message}`);
  return data;
}

export async function getProduct(slug: string): Promise<Product | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  if (!isConfigured) return demo.product(slug);
  const { data, error } = await publicClient()
    .from("products")
    .select(`id, slug, name, description, department, fabric, fit, care, price, compare_at_price,
      category:categories (name, slug),
      images:product_images (url, alt, color),
      variants:product_variants (id, color, color_hex, size, price, stock)`)
    .eq("slug", slug).eq("status", "active")
    .order("position", { referencedTable: "images" })
    .order("position", { referencedTable: "variants" })
    .maybeSingle();
  if (error) throw new Error(`product: ${error.message}`);
  return data as unknown as Product | null;
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  if (!isConfigured) return demo.categories();
  const { data, error } = await publicClient()
    .from("categories").select("id, name, slug, position, is_active").eq("is_active", true).order("position");
  if (error) throw new Error(`categories: ${error.message}`);
  return data;
}

/** Cards for hand-picked products, in the order given. Anything not on sale is left out. */
export async function getCards(slugs: string[]): Promise<ProductCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  const found = isConfigured
    ? (await searchProducts({ limit: 60 })).items.filter((p) => slugs.includes(p.slug))
    : slugs.flatMap((s) => demo.cardBySlug(s) ?? []);
  return slugs.flatMap((s) => found.find((p) => p.slug === s) ?? []);
}

export async function getProductSlugs(): Promise<{ slug: string; updated_at?: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  if (!isConfigured) return demo.all().map(({ slug }) => ({ slug }));
  const { data, error } = await publicClient().from("products").select("slug, updated_at").eq("status", "active");
  if (error) throw new Error(`slugs: ${error.message}`);
  return data;
}

export async function getSettings(): Promise<Settings> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  if (!isConfigured) return demo.settings;
  const { data, error } = await publicClient()
    .from("store_settings")
    .select("announcement, support_phone, support_email, address, shipping_inside, shipping_outside, free_shipping_over, low_stock_at, cod_enabled, online_enabled")
    .eq("id", 1).single();
  if (error) throw new Error(`settings: ${error.message}`);
  return data;
}
