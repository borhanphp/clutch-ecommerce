"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Price } from "@/components/price";
import type { ProductCard as Card } from "@/lib/types";

type Item = { product: Card; x: number; y: number };

/** A styled photo with the pieces marked on it. */
export function Look({ image, alt, title, items }: { image: string; alt: string; title: string; items: Item[] }) {
  const [at, setAt] = useState(0);
  return (
    <section className="grid bg-mist lg:grid-cols-2" aria-labelledby="look">
      <div className="relative aspect-4/5 w-full overflow-hidden">
        <Image src={image} alt={alt} fill sizes="(min-width: 64rem) 55vw, 100vw" className="object-cover" />
        {items.map((i, n) => (
          <button key={i.product.id} type="button" onClick={() => setAt(n)} onMouseEnter={() => setAt(n)} aria-label={`Show ${i.product.name}`} aria-pressed={n === at}
            className="hotspot" style={{ left: `${i.x}%`, top: `${i.y}%` }}><span /></button>
        ))}
      </div>
      <div className="flex flex-col justify-center gap-8 px-4 py-14 sm:px-10 lg:px-[clamp(2.5rem,6vw,7rem)]">
        <h2 id="look" className="display text-[clamp(2.25rem,4.5vw,4rem)]">{title}</h2>
        <ul className="divide-y divide-line border-y border-line">
          {items.map((i, n) => (
            <li key={i.product.id} onMouseEnter={() => setAt(n)}>
              <Link href={`/product/${i.product.slug}`} className={`group flex items-center gap-5 py-4 transition-opacity ${n === at ? "" : "lg:opacity-50"}`}>
                <span className="relative block aspect-4/5 w-20 shrink-0 bg-tile">{i.product.colors[0]?.images[0] && <Image src={i.product.colors[0].images[0]} alt="" fill sizes="5rem" className="object-cover" />}</span>
                <span className="grow"><span className="block text-lg group-hover:underline">{i.product.name}</span><Price price={i.product.price} was={i.product.compare_at_price} /></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
