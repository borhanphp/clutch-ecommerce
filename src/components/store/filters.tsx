import Link from "next/link";
import { bySize, taka } from "@/lib/format";
import type { Category, Facets } from "@/lib/types";

export type ShopParams = {
  department?: "men" | "women"; category?: string; q?: string; colors: string[]; sizes: string[];
  min?: number; max?: number; sale: boolean; sort: string; page: number;
};

export function shopHref(p: ShopParams, change: Partial<ShopParams> = {}) {
  const n = { ...p, page: 1, ...change };
  const s = new URLSearchParams();
  if (n.department) s.set("department", n.department);
  if (n.category) s.set("category", n.category);
  if (n.q) s.set("q", n.q);
  for (const c of n.colors) s.append("color", c);
  for (const z of n.sizes) s.append("size", z);
  if (n.min != null) s.set("min", String(n.min));
  if (n.max != null) s.set("max", String(n.max));
  if (n.sale) s.set("sale", "1");
  if (n.sort !== "newest") s.set("sort", n.sort);
  if (n.page > 1) s.set("page", String(n.page));
  const q = s.toString();
  return q ? `/shop?${q}` : "/shop";
}
const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

// Plain links: every filter state has a URL, works without JavaScript, and the back button behaves.
export function Filters({ params: p, facets, categories }: { params: ShopParams; facets: Facets; categories: Category[] }) {
  const on = "font-semibold underline underline-offset-4";
  return (
    <div className="flex flex-col gap-7">
      <nav aria-labelledby="fl-cat">
        <h2 id="fl-cat" className="mb-2 font-semibold">Category</h2>
        <Link href={shopHref(p, { category: undefined })} scroll={false} className={`block py-1 hover:underline ${p.category ? "" : on}`}>All</Link>
        {categories.map((c) => (
          <Link key={c.id} href={shopHref(p, { category: c.slug, sizes: [] })} scroll={false} aria-current={p.category === c.slug || undefined}
            className={`block py-1 hover:underline ${p.category === c.slug ? on : ""}`}>{c.name}</Link>
        ))}
      </nav>
      {facets.colors.length > 0 && (
        <nav aria-labelledby="fl-col">
          <h2 id="fl-col" className="mb-2 font-semibold">Colour</h2>
          <div className="grid grid-cols-7 gap-2">
            {facets.colors.map((c) => (
              <Link key={c.name} href={shopHref(p, { colors: toggle(p.colors, c.name) })} scroll={false} title={c.name}
                aria-label={p.colors.includes(c.name) ? `${c.name}, selected` : c.name}
                className={`border-b-3 pb-1 ${p.colors.includes(c.name) ? "border-ink" : "border-transparent hover:border-line"}`}>
                <span className="block aspect-square rounded-full border border-ink/15" style={{ background: c.hex }} />
              </Link>
            ))}
          </div>
        </nav>
      )}
      {facets.sizes.length > 1 && (
        <nav aria-labelledby="fl-size">
          <h2 id="fl-size" className="mb-2 font-semibold">Size in stock</h2>
          <div className="flex flex-wrap gap-1.5">
            {[...facets.sizes].sort(bySize).map((s) => (
              <Link key={s} href={shopHref(p, { sizes: toggle(p.sizes, s) })} scroll={false}
                aria-label={p.sizes.includes(s) ? `${s}, selected` : s}
                className={`grid h-9 min-w-10 place-items-center border px-2 text-[0.9375rem] ${p.sizes.includes(s) ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}>{s}</Link>
            ))}
          </div>
        </nav>
      )}
      {facets.min != null && facets.max != null && facets.min < facets.max && (
        <form action="/shop" aria-labelledby="fl-price">
          <h2 id="fl-price" className="mb-2 font-semibold">Price</h2>
          {[...new URLSearchParams(shopHref(p, { min: undefined, max: undefined }).split("?")[1] ?? "")].map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)}
          <div className="flex items-center gap-2">
            <input key={`a${p.min}`} aria-label="Lowest price" name="min" type="number" min={0} inputMode="numeric" defaultValue={p.min} placeholder={taka(facets.min)} className="input input-sm" />
            <span aria-hidden>to</span>
            <input key={`b${p.max}`} aria-label="Highest price" name="max" type="number" min={0} inputMode="numeric" defaultValue={p.max} placeholder={taka(facets.max)} className="input input-sm" />
            <button className="btn btn-line btn-sm">Set</button>
          </div>
        </form>
      )}
    </div>
  );
}
