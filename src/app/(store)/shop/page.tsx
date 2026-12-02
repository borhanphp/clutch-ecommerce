import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Close } from "@/components/icons";
import { FilterDrawer } from "@/components/store/filter-drawer";
import { Filters, shopHref, type ShopParams } from "@/components/store/filters";
import { ProductGrid } from "@/components/store/product-card";
import { Sort } from "@/components/store/sort";
import { getCategories, getFacets, searchProducts } from "@/lib/catalog";
import { banners, story } from "@/lib/editorial";
import { taka } from "@/lib/format";

type SearchP = Promise<Record<string, string | string[] | undefined>>;
const PER_PAGE = 24;

function parse(raw: Awaited<SearchP>): ShopParams {
  const one = (k: string) => { const v = raw[k]; return (Array.isArray(v) ? v[0] : v)?.trim() || undefined; };
  const many = (k: string) => { const v = raw[k]; return (Array.isArray(v) ? v : v ? [v] : []).slice(0, 20).map((s) => s.slice(0, 40)); };
  const int = (k: string) => { const s = one(k), n = Number(s); return s && Number.isInteger(n) && n >= 0 && n <= 1_000_000 ? n : undefined; };
  const department = one("department"), sort = one("sort");
  return {
    department: department === "men" || department === "women" ? department : undefined,
    category: one("category")?.slice(0, 80), q: one("q")?.slice(0, 80), colors: many("color"), sizes: many("size"),
    min: int("min"), max: int("max"), sale: one("sale") === "1",
    sort: sort === "price-asc" || sort === "price-desc" ? sort : "newest", page: Math.min(Math.max(1, int("page") ?? 1), 500),
  };
}

async function title(p: ShopParams) {
  if (p.q) return `Results for “${p.q}”`;
  const category = p.category && (await getCategories()).find((c) => c.slug === p.category)?.name;
  const who = p.department === "women" ? "Women" : p.department === "men" ? "Men" : null;
  const base = category ? (who ? `${who}: ${category}` : category) : who ?? "New in";
  return p.sale ? (base === "New in" ? "Sale" : `${base}, on sale`) : base;
}

export async function generateMetadata({ searchParams }: { searchParams: SearchP }): Promise<Metadata> {
  const p = parse(await searchParams);
  const filtered = p.q || p.colors.length || p.sizes.length || p.min != null || p.max != null;
  return { title: await title(p), robots: filtered ? { index: false } : undefined };
}

export default function ShopPage({ searchParams }: { searchParams: SearchP }) {
  return <div className="pb-24"><Suspense fallback={<Loading />}><Shop searchParams={searchParams} /></Suspense></div>;
}

async function Shop({ searchParams }: { searchParams: SearchP }) {
  const p = parse(await searchParams);
  const [heading, { total, items }, facets, categories] = await Promise.all([
    title(p),
    searchProducts({
      department: p.department, category: p.category, q: p.q, colors: p.colors, sizes: p.sizes, min: p.min, max: p.max,
      sale: p.sale, sort: p.sort, limit: PER_PAGE, offset: (p.page - 1) * PER_PAGE,
    }),
    getFacets(p.department, p.category),
    getCategories(),
  ]);
  const pages = Math.ceil(total / PER_PAGE);
  const applied = p.colors.length + p.sizes.length + (p.min != null || p.max != null ? 1 : 0);
  const cleared = shopHref(p, { colors: [], sizes: [], min: undefined, max: undefined });
  const banner = !p.q && !p.sale ? banners[p.category ?? ""] ?? (p.category ? undefined : banners[p.department ?? ""]) : undefined;
  const shown = categories.filter((c) => p.department !== "men" || !/dress|kameez/.test(c.slug));
  const chips = [
    ...p.colors.map((c) => ({ label: c, href: shopHref(p, { colors: p.colors.filter((x) => x !== c) }) })),
    ...p.sizes.map((s) => ({ label: `Size ${s}`, href: shopHref(p, { sizes: p.sizes.filter((x) => x !== s) }) })),
    ...(p.min != null || p.max != null ? [{ label: p.min != null && p.max != null ? `${taka(p.min)} to ${taka(p.max)}` : p.min != null ? `Over ${taka(p.min)}` : `Under ${taka(p.max!)}`, href: shopHref(p, { min: undefined, max: undefined }) }] : []),
  ];
  const pill = (on: boolean) => `shrink-0 border px-4 py-1.5 whitespace-nowrap ${on ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`;

  return (
    <>
      <div className={`relative flex items-end overflow-hidden ${banner ? "h-[clamp(15rem,34vw,27rem)]" : "pt-12 pb-2 sm:pt-16"}`}>
        {banner && <><Image src={banner.image} alt="" fill loading="eager" fetchPriority="high" sizes="100vw" className="object-cover" style={{ objectPosition: banner.focus ?? "50% 50%" }} /><div className="absolute inset-0 bg-linear-to-t from-black/55 via-black/10 to-transparent" /></>}
        <div className={`wrap relative ${banner ? "pb-8 text-white" : ""}`}><h1 className="display text-[clamp(2.75rem,7vw,5.5rem)]">{heading}</h1></div>
      </div>
      <nav aria-label="Categories" className="wrap flex gap-2 overflow-x-auto py-5 text-[0.9375rem] [scrollbar-width:none]">
        <Link href={shopHref(p, { category: undefined, sizes: [] })} className={pill(!p.category)} aria-current={!p.category || undefined}>All</Link>
        {shown.map((c) => <Link key={c.id} href={shopHref(p, { category: c.slug, sizes: [] })} className={pill(p.category === c.slug)} aria-current={p.category === c.slug || undefined}>{c.name}</Link>)}
      </nav>
      <div className="sticky top-17 z-20 border-y border-line bg-paper"><div className="wrap flex items-center justify-between gap-4">
        <FilterDrawer applied={applied} total={total}><Filters params={p} facets={facets} categories={shown} /></FilterDrawer>
        <span className="text-soft max-sm:hidden">{total} {total === 1 ? "product" : "products"}</span>
        <Sort value={p.sort} options={[["newest", "Newest"], ["price-asc", "Price, low to high"], ["price-desc", "Price, high to low"]].map(([value, label]) => ({ value, label, href: shopHref(p, { sort: value }) }))} />
      </div></div>
      <div className="wrap pt-6">
        {chips.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2 text-[0.9375rem]">
            {chips.map((c) => <Link key={c.label} href={c.href} scroll={false} className="flex items-center gap-1.5 bg-tile px-3 py-1.5 hover:bg-line" aria-label={`Remove ${c.label}`}>{c.label}<Close className="size-4" /></Link>)}
            <Link href={cleared} scroll={false} className="link px-1">Clear filters</Link>
          </div>
        )}
        {items.length ? (
          <ProductGrid items={items} eager={4} color={p.colors[0]}>
            {items.length >= 12 && p.page === 1 && !applied && !p.q && (
              <Link href={story.link.href} className="group relative col-span-2 block min-h-80 overflow-hidden bg-tile">
                <Image src={story.image} alt="" fill sizes="50vw" className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105" />
                <span className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-black/60 to-transparent p-6 text-white"><span className="display text-4xl">{story.title}</span><span className="mt-2 underline underline-offset-4">{story.link.label}</span></span>
              </Link>
            )}
          </ProductGrid>
        ) : (
          <div className="flex flex-col items-start gap-5 py-12">
            <p className="text-xl">{p.q ? `Nothing matches “${p.q}”.` : "Nothing matches these filters."}</p>
            <Link href={applied ? cleared : "/shop"} className="btn btn-line">{applied ? "Clear filters" : "Shop everything"}</Link>
          </div>
        )}
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-16 flex items-center justify-center gap-8">
            {p.page > 1 && <Link className="btn btn-line" href={shopHref(p, { page: p.page - 1 })}>Previous</Link>}
            <span className="text-soft">Page {p.page} of {pages}</span>
            {p.page < pages && <Link className="btn btn-line" href={shopHref(p, { page: p.page + 1 })}>Next</Link>}
          </nav>
        )}
      </div>
    </>
  );
}

function Loading() {
  return (
    <div role="status" className="wrap pt-16">
      <span className="sr-only">Loading products</span>
      <div className="pulse mb-10 h-20 w-80 max-w-full" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="pulse aspect-4/5" />)}</div>
    </div>
  );
}
