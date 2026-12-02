"use server";

import { searchProducts } from "../catalog";

export async function suggest(q: unknown) {
  const text = String(q ?? "").trim().slice(0, 80);
  if (text.length < 2) return { total: 0, items: [] };
  const { total, items } = await searchProducts({ q: text, limit: 6 });
  return { total, items: items.map((p) => ({ slug: p.slug, name: p.name, price: p.price, was: p.compare_at_price, image: p.colors[0]?.images[0] ?? null })) };
}
