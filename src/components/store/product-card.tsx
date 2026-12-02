"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Plus } from "@/components/icons";
import { Price } from "@/components/price";
import { addToBag } from "@/lib/cart";
import { bySize } from "@/lib/format";
import type { ProductCard as Card } from "@/lib/types";

const SIZES = "(min-width: 80rem) 24vw, (min-width: 48rem) 33vw, 50vw";

export function ProductCard({ product: p, eager, color, sizes = SIZES }: { product: Card; eager?: boolean; color?: string; sizes?: string }) {
  const [picked, setPicked] = useState(color);
  const [adding, setAdding] = useState(false);
  const shown = p.colors.find((c) => c.name === picked) ?? p.colors[0];
  const [first, second] = shown?.images ?? [];
  const href = `/product/${p.slug}${shown && p.colors.length > 1 ? `?color=${encodeURIComponent(shown.name)}` : ""}`;
  const options = p.variants.filter((v) => v.color === shown?.name).sort((a, b) => bySize(a.size, b.size));
  const off = p.compare_at_price ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;

  function add(v: Card["variants"][number]) {
    addToBag({ variantId: v.id, slug: p.slug, name: p.name, color: v.color, size: v.size, price: v.price ?? p.price, image: first ?? null, max: v.stock }, 1);
    setAdding(false);
  }

  return (
    <article className="product-card group relative flex flex-col" data-adding={adding}>
      <div className="relative aspect-4/5 overflow-hidden bg-tile">
        {first && <Image src={first} alt="" fill sizes={sizes} loading={eager ? "eager" : "lazy"} className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.03]" />}
        {second && <Image src={second} alt="" fill sizes={sizes} loading="lazy" className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100" />}
        <div className="absolute top-3 left-3 flex flex-col items-start gap-1 text-sm">
          {!p.in_stock ? <span className="bg-paper px-2 py-0.5">Sold out</span> : off > 0 ? <span className="bg-sale px-2 py-0.5 text-paper">−{off}%</span> : p.is_new ? <span className="bg-paper px-2 py-0.5">New</span> : null}
        </div>
        {p.in_stock && (
          <>
            <button type="button" className="absolute right-2 bottom-2 z-20 grid size-10 place-items-center rounded-full bg-paper lg:hidden" aria-label={`Choose a size of ${p.name}`} aria-expanded={adding} onClick={() => setAdding((a) => !a)}><Plus className="size-5" /></button>
            <div className="quick-add absolute inset-x-0 bottom-0 z-10 bg-paper/95 p-3 max-lg:pr-14">
              <p className="mb-1.5 text-sm">{options.length === 1 ? "Quick add" : "Add a size"}</p>
              <div className="flex flex-wrap gap-1">
                {options.map((v) => (
                  <button key={v.id} type="button" disabled={v.stock === 0} onClick={() => add(v)} aria-label={`Add ${p.name}, ${v.color}, ${v.size} to bag`}
                    className="min-w-9 border border-line px-2 py-1 text-sm hover:border-ink hover:bg-ink hover:text-paper disabled:border-transparent disabled:bg-transparent disabled:text-soft disabled:line-through">{v.size === "One size" ? "Add to bag" : v.size}</button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="flex flex-col gap-0.5 pt-3">
        <h3 className="text-base leading-snug font-normal"><Link href={href} className="after:absolute after:inset-0 group-hover:underline">{p.name}</Link></h3>
        <Price price={p.price} was={p.compare_at_price} />
        {p.colors.length > 1 && (
          <div className="relative z-10 mt-1.5 flex gap-1.5 self-start" role="group" aria-label={`${p.name} colours`}>
            {p.colors.slice(0, 6).map((c) => (
              <button key={c.name} type="button" aria-label={c.name} aria-pressed={c.name === shown?.name} title={c.name} onClick={() => setPicked(c.name)} onMouseEnter={() => setPicked(c.name)}
                className="size-5 rounded-full border border-ink/20 ring-ink ring-offset-2 aria-pressed:ring-1" style={{ background: c.hex }} />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export function ProductGrid({ items, eager = 0, color, children }: { items: Card[]; eager?: number; color?: string; children?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-x-2 gap-y-9 sm:gap-x-4 md:grid-cols-3 xl:grid-cols-4">
      {items.slice(0, 6).map((p, i) => <ProductCard key={p.id} product={p} eager={i < eager} color={color} />)}
      {children}
      {items.slice(6).map((p) => <ProductCard key={p.id} product={p} color={color} />)}
    </div>
  );
}
