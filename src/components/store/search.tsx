"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search as Icon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { Price } from "@/components/price";
import { suggest } from "@/lib/actions/search";
import { Drawer } from "./drawer";

type Result = Awaited<ReturnType<typeof suggest>>;

export function SearchButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; result: Result } | null>(null);
  const text = q.trim();
  useEffect(() => {
    if (text.length < 2) return;
    let stale = false;
    const t = setTimeout(() => { suggest(text).then((result) => { if (!stale) setFound({ q: text, result }); }).catch(() => {}); }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [text]);
  const close = () => setOpen(false);
  const result = text.length >= 2 ? found?.result : undefined;
  return (
    <>
      <button type="button" className="p-2" onClick={() => setOpen(true)} aria-label="Search"><Icon /></button>
      <Drawer open={open} onClose={close} title="Search" side="top">
        <form role="search" onSubmit={(e) => { e.preventDefault(); if (text) { close(); router.push(`/shop?q=${encodeURIComponent(text)}`); } }}>
          <label htmlFor="site-q" className="sr-only">Search products</label>
          <input id="site-q" type="search" autoFocus autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Linen, black, jacket…"
            className="display w-full border-b border-ink bg-transparent pb-2 text-[clamp(1.75rem,4vw,3rem)] outline-none placeholder:text-soft/50" />
        </form>
        <div aria-live="polite" className="pt-6">
          {result && result.total === 0 && <p>Nothing matches “{text}”.</p>}
          {result && result.total > 0 && (
            <>
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {result.items.map((p) => (
                  <li key={p.slug}><Link href={`/product/${p.slug}`} onClick={close} className="group block"><Photo src={p.image} alt="" sizes="(min-width: 64rem) 16vw, 45vw" /><span className="mt-2 block group-hover:underline">{p.name}</span><Price price={p.price} was={p.was} /></Link></li>
                ))}
              </ul>
              {result.total > result.items.length && <Link href={`/shop?q=${encodeURIComponent(text)}`} onClick={close} className="btn btn-line mt-6">See all {result.total} results</Link>}
            </>
          )}
          {!result && (
            <div className="flex flex-wrap gap-2">
              {["Blazer", "Denim", "Dress", "Jacket", "White", "Cotton"].map((s) => <button key={s} type="button" className="border border-line px-4 py-2 hover:border-ink" onClick={() => setQ(s)}>{s}</button>)}
            </div>
          )}
        </div>
      </Drawer>
    </>
  );
}
