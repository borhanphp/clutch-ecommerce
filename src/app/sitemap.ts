import type { MetadataRoute } from "next";
import { getCategories, getProductSlugs } from "@/lib/catalog";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([getProductSlugs(), getCategories()]);
  const url = (path: string) => ({ url: site.url + path });
  return [
    url("/"), url("/shop"),
    ...categories.map((c) => url(`/shop?category=${c.slug}`)),
    ...products.map((p) => ({ ...url(`/product/${p.slug}`), lastModified: p.updated_at })),
    url("/help/delivery"), url("/help/sizes"),
  ];
}
