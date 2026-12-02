"use client";

import Link from "next/link";
import { BagLines, FreeDelivery } from "@/components/store/bag-lines";
import { useCart, useCartReady } from "@/lib/cart";
import { taka } from "@/lib/format";

export function Bag({ freeOver }: { freeOver: number | null }) {
  const lines = useCart(), ready = useCartReady();
  if (!ready) return <div className="pulse h-40" />;
  if (!lines.length) return <div className="flex flex-col items-start gap-5"><p className="text-lg">There&apos;s nothing in it yet.</p><Link href="/shop" className="btn">Start shopping</Link></div>;
  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  return (
    <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_24rem]">
      <BagLines lines={lines} />
      <section className="flex flex-col gap-4 bg-mist p-7 lg:sticky lg:top-24" aria-labelledby="sum">
        <h2 id="sum" className="sr-only">Summary</h2>
        <FreeDelivery subtotal={subtotal} over={freeOver} />
        <p className="flex justify-between text-xl font-semibold"><span>Subtotal</span><span>{taka(subtotal)}</span></p>
        <p className="text-soft">Delivery is worked out at checkout.</p>
        <Link href="/checkout" className="btn min-h-14">Check out</Link>
        <Link href="/shop" className="link text-center">Keep shopping</Link>
      </section>
    </div>
  );
}
