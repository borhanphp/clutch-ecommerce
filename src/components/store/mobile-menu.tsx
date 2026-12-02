"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Menu } from "@/components/icons";
import type { Category } from "@/lib/types";
import { Drawer } from "./drawer";

export function MobileMenu({ categories, tiles }: { categories: Category[]; tiles: { image: string; label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <div className="lg:hidden">
      <button type="button" className="-ml-2 p-2" onClick={() => setOpen(true)} aria-label="Menu"><Menu /></button>
      <Drawer open={open} onClose={close} title="Menu" side="left">
        <div className="grid grid-cols-2 gap-2">
          {tiles.map((t) => (
            <Link key={t.href} href={t.href} onClick={close} className="relative block aspect-4/5 overflow-hidden bg-tile">
              <Image src={t.image} alt="" fill sizes="45vw" className="object-cover" />
              <span className="display absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent px-3 pt-12 pb-3 text-2xl text-white">{t.label}</span>
            </Link>
          ))}
        </div>
        <nav aria-label="Main" className="mt-5 flex flex-col text-lg">
          <Link href="/shop" onClick={close} className="border-b border-line py-3">New in</Link>
          <Link href="/shop?sale=1" onClick={close} className="border-b border-line py-3 text-sale">Sale</Link>
          {categories.map((c) => <Link key={c.id} href={`/shop?category=${c.slug}`} onClick={close} className="border-b border-line py-3">{c.name}</Link>)}
          <Link href="/account" onClick={close} className="py-3 text-soft">Your account</Link>
          <Link href="/track" onClick={close} className="py-3 text-soft">Track an order</Link>
        </nav>
      </Drawer>
    </div>
  );
}
