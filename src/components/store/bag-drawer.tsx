"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BagIcon } from "@/components/icons";
import { OPEN_BAG, useCart } from "@/lib/cart";
import { taka } from "@/lib/format";
import { BagLines, FreeDelivery } from "./bag-lines";
import { Drawer } from "./drawer";

export function BagButton({ freeOver }: { freeOver: number | null }) {
  const [open, setOpen] = useState(false);
  const lines = useCart();
  const n = lines.reduce((sum, l) => sum + l.quantity, 0), subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_BAG, show);
    return () => window.removeEventListener(OPEN_BAG, show);
  }, []);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className="relative p-2" onClick={() => setOpen(true)} aria-label={n ? `Bag, ${n} items` : "Bag, empty"}>
        <BagIcon />
        {n > 0 && <span aria-hidden className="absolute top-0.5 right-0 grid min-w-4.5 place-items-center rounded-full bg-ink px-1 text-xs leading-4.5 font-semibold text-paper">{n}</span>}
      </button>
      <Drawer open={open} onClose={close} title="Your bag" footer={lines.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="flex justify-between text-lg font-semibold"><span>Subtotal</span><span>{taka(subtotal)}</span></p>
          <Link href="/checkout" onClick={close} className="btn">Check out</Link>
          <Link href="/bag" onClick={close} className="link text-center">View bag</Link>
        </div>
      )}>
        {lines.length ? <><FreeDelivery subtotal={subtotal} over={freeOver} /><BagLines lines={lines} onLeave={close} /></> : (
          <div className="flex flex-col items-start gap-5 pt-2"><p>There&apos;s nothing in it yet.</p><Link href="/shop" onClick={close} className="btn">Start shopping</Link></div>
        )}
      </Drawer>
    </>
  );
}
