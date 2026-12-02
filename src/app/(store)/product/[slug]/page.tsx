import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Carousel } from "@/components/store/carousel";
import { ProductCard } from "@/components/store/product-card";
import { ProductView } from "@/components/store/product-view";
import { getProduct, getSettings, searchProducts } from "@/lib/catalog";
import { site } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: "Not found" };
  return {
    title: p.name, description: p.description.slice(0, 155) || site.description,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.name, images: p.images[0] ? [p.images[0].url] : undefined },
  };
}

export default function ProductPage({ params }: Props) {
  return <div className="pt-4 pb-24"><Suspense fallback={<Loading />}><Detail params={params} /></Suspense></div>;
}

async function Detail({ params }: Props) {
  const { slug } = await params;
  const [p, settings] = await Promise.all([getProduct(slug), getSettings()]);
  if (!p) notFound();
  const department = p.department === "unisex" ? undefined : p.department;
  const [same, wider] = await Promise.all([
    p.category ? searchProducts({ category: p.category.slug, department, limit: 9 }) : { items: [] }, searchProducts({ department, limit: 12 }),
  ]);
  const related = [...new Map([...same.items, ...wider.items].map((x) => [x.id, x])).values()].filter((x) => x.id !== p.id).slice(0, 8);
  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description,
    image: p.images.map((i) => new URL(i.url, site.url).href), brand: { "@type": "Brand", name: site.name },
    offers: {
      "@type": "Offer", priceCurrency: "BDT", price: p.price, url: `${site.url}/product/${p.slug}`,
      availability: `https://schema.org/${p.variants.some((v) => v.stock > 0) ? "InStock" : "OutOfStock"}`,
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="wrap">
        <nav aria-label="Breadcrumb" className="mb-4 text-[0.9375rem] text-soft">
          <Link href="/shop" className="hover:underline">Shop</Link>{p.category && <> / <Link href={`/shop?category=${p.category.slug}`} className="hover:underline">{p.category.name}</Link></>}
        </nav>
        <ProductView key={p.id} product={p} delivery={{
          shipping_inside: settings.shipping_inside, shipping_outside: settings.shipping_outside,
          free_shipping_over: settings.free_shipping_over, cod_enabled: settings.cod_enabled,
        }} />
      </div>
      {related.length > 0 && (
        <div className="mt-24"><Carousel title="Goes well with">
          {related.map((x) => <div key={x.id} className="slide"><ProductCard product={x} sizes="(min-width: 64rem) 25vw, 70vw" /></div>)}
        </Carousel></div>
      )}
    </>
  );
}

const Loading = () => (
  <div role="status" className="wrap grid gap-12 pt-10 lg:grid-cols-[1.7fr_1fr]">
    <span className="sr-only">Loading product</span>
    <div className="grid grid-cols-2 gap-1"><div className="pulse aspect-4/5" /><div className="pulse aspect-4/5" /></div>
    <div className="flex flex-col gap-4"><div className="pulse h-12 w-3/4" /><div className="pulse h-6 w-24" /><div className="pulse h-40" /></div>
  </div>
);
