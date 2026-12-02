import Image from "next/image";
import Link from "next/link";
import { Box, Cash, Pin, Truck } from "@/components/icons";
import { Carousel } from "@/components/store/carousel";
import { Look } from "@/components/store/look";
import { ProductCard, ProductGrid } from "@/components/store/product-card";
import { getCards, getSettings, searchProducts } from "@/lib/catalog";
import { festive, hero, look, story, tiles } from "@/lib/editorial";
import { taka } from "@/lib/format";

export default async function Home() {
  const [latest, sale, settings, lookItems, festiveItems] = await Promise.all([
    searchProducts({ limit: 12 }), searchProducts({ sale: true, limit: 4 }), getSettings(), getCards(look.items.map((i) => i.slug)), getCards(festive.slugs),
  ]);
  const spots = look.items.flatMap((i) => { const product = lookItems.find((p) => p.slug === i.slug); return product ? [{ product, x: i.x, y: i.y }] : []; });
  const services = [
    { icon: Truck, title: `${taka(settings.shipping_inside)} delivery in Dhaka`, text: `${taka(settings.shipping_outside)} anywhere else in Bangladesh` },
    settings.free_shipping_over ? { icon: Box, title: "Free delivery", text: `On every order over ${taka(settings.free_shipping_over)}` } : null,
    settings.cod_enabled ? { icon: Cash, title: "Cash on delivery", text: "Pay the courier when it arrives" } : null,
    { icon: Pin, title: "Order tracking", text: "Follow it with your order number" },
  ].filter((s) => s !== null);

  return (
    <>
      <section className="home-hero" aria-labelledby="hero">
        {hero.halves.map((h) => (
          <Link key={h.href} href={h.href} className="group hero-half">
            <Image src={h.image} alt={h.alt} fill loading="eager" fetchPriority="high" sizes="(min-width: 48rem) 50vw, 100vw" className="hero-photo object-cover" />
            <span className="hero-cta">{h.label}</span>
          </Link>
        ))}
        <h1 id="hero" className="display hero-title">{hero.title}</h1>
      </section>

      <ul className="wrap grid grid-cols-2 gap-x-6 gap-y-5 border-b border-line py-8 lg:grid-cols-4">
        {services.map((s) => <li key={s.title} className="flex gap-3"><s.icon className="size-7 shrink-0" /><span className="leading-snug"><span className="block font-medium">{s.title}</span><span className="text-[0.9375rem] text-soft">{s.text}</span></span></li>)}
      </ul>

      <div className="reveal pt-20 pb-24">
        <Carousel title="New in" action={<Link href="/shop" className="link">Shop all</Link>}>
          {latest.items.map((p) => <div key={p.id} className="slide"><ProductCard product={p} sizes="(min-width: 64rem) 25vw, 70vw" /></div>)}
        </Carousel>
      </div>

      <nav aria-label="Categories" className="mosaic">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="group tile">
            <Image src={t.image} alt="" fill sizes="(min-width: 64rem) 50vw, 100vw" className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105" />
            <span className="display tile-label">{t.label}</span>
          </Link>
        ))}
      </nav>

      <section className="story" aria-labelledby="story">
        <Image src={story.image} alt="" fill sizes="100vw" className="story-photo object-cover" />
        <div className="story-card">
          <h2 id="story" className="display text-[clamp(2.25rem,4.5vw,4rem)]">{story.title}</h2>
          <p className="text-lg">{story.text}</p>
          <Link href={story.link.href} className="btn self-start">{story.link.label}</Link>
        </div>
      </section>

      {spots.length > 1 && <Look {...look} items={spots} />}

      {sale.items.length > 0 && (
        <section className="wrap reveal py-24" aria-labelledby="sale">
          <div className="mb-7 flex items-end justify-between gap-4"><h2 id="sale" className="display text-[clamp(2rem,4vw,3.25rem)]">Marked down</h2><Link href="/shop?sale=1" className="link">See the sale</Link></div>
          <ProductGrid items={sale.items} />
        </section>
      )}

      {festiveItems.length > 1 && (
        <section className="bg-[#4a1420] text-paper" aria-labelledby="festive">
          <div className="grid lg:grid-cols-[1fr_2fr]">
            <div className="flex flex-col justify-center gap-5 px-4 py-14 sm:px-10 lg:py-24 lg:pl-[clamp(2.5rem,5vw,6rem)]">
              <h2 id="festive" className="display text-[clamp(2.5rem,5vw,4.5rem)]">{festive.title}</h2>
              <p className="text-lg text-paper/80">{festive.text}</p>
              <Link href={festive.link.href} className="btn self-start border-paper! bg-paper! text-ink! hover:bg-paper/85!">{festive.link.label}</Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3">
              {festiveItems.map((p, i) => (
                <Link key={p.id} href={`/product/${p.slug}`} className={`group relative block min-h-72 overflow-hidden sm:min-h-[34rem] ${i === 2 ? "max-sm:hidden" : ""}`}>
                  {p.colors[0]?.images[0] && <Image src={p.colors[0].images[0]} alt="" fill sizes="(min-width: 64rem) 22vw, 50vw" className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105" />}
                  <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-4 pt-20 pb-4 leading-snug">{p.name}<span className="block text-paper/85">{taka(p.price)}</span></span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
