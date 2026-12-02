"use client";

import Link from "next/link";
import { Photo } from "@/components/photo";
import { cart } from "@/lib/cart";
import { taka } from "@/lib/format";
import type { CartLine } from "@/lib/types";

export function FreeDelivery({ subtotal, over }: { subtotal: number; over: number | null }) {
  if (!over) return null;
  const left = over - subtotal;
  return (
    <div className="mb-4">
      <p className="mb-2 text-[0.9375rem]">{left > 0 ? <>Spend <span className="font-semibold">{taka(left)}</span> more for free delivery.</> : "Your order qualifies for free delivery."}</p>
      <div className="h-1 bg-tile"><div className="h-full bg-ink transition-[width] duration-500" style={{ width: `${Math.min(100, (subtotal / over) * 100)}%` }} /></div>
    </div>
  );
}

export function BagLines({ lines, onLeave }: { lines: CartLine[]; onLeave?: () => void }) {
  return (
    <ul className="divide-y divide-line border-t border-line">
      {lines.map((l) => {
        const href = `/product/${l.slug}?color=${encodeURIComponent(l.color)}`, max = Math.max(l.quantity, Math.min(l.max, 20));
        return (
          <li key={l.variantId} className="flex gap-4 py-5">
            <Link href={href} onClick={onLeave} className="w-24 shrink-0" tabIndex={-1} aria-hidden><Photo src={l.image} alt="" sizes="6rem" /></Link>
            <div className="flex min-w-0 grow flex-col">
              <div className="flex justify-between gap-3"><Link href={href} onClick={onLeave} className="font-medium hover:underline">{l.name}</Link><span>{taka(l.price * l.quantity)}</span></div>
              <p className="text-[0.9375rem] text-soft">{l.color}, {l.size}</p>
              <div className="mt-auto flex items-center justify-between pt-3">
                <div className="flex items-center border border-line">
                  <button type="button" className="size-9 disabled:opacity-30" disabled={l.quantity <= 1} onClick={() => cart.setQuantity(l.variantId, l.quantity - 1)} aria-label={`One fewer ${l.name}`}>−</button>
                  <span className="w-7 text-center tabular-nums" aria-label={`Quantity ${l.quantity}`}>{l.quantity}</span>
                  <button type="button" className="size-9 disabled:opacity-30" disabled={l.quantity >= max} onClick={() => cart.setQuantity(l.variantId, l.quantity + 1)} aria-label={`One more ${l.name}`}>+</button>
                </div>
                <button type="button" className="link text-[0.9375rem]" onClick={() => cart.remove(l.variantId)} aria-label={`Remove ${l.name}, ${l.color}, ${l.size}`}>Remove</button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
