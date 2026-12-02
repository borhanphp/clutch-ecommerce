"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Box, Cash, Close, Left, Right, Truck } from "@/components/icons";
import { Price } from "@/components/price";
import { addToBag } from "@/lib/cart";
import { bySize, taka } from "@/lib/format";
import type { Product, Settings } from "@/lib/types";

type Delivery = Pick<Settings, "shipping_inside" | "shipping_outside" | "free_shipping_over" | "cod_enabled">;

export function ProductView({ product: p, delivery }: { product: Product; delivery: Delivery }) {
  const params = useSearchParams();
  const colors = [...new Map(p.variants.map((v) => [v.color, v.color_hex]))];
  const asked = params.get("color");
  const [color, setColor] = useState(colors.some(([c]) => c === asked) ? asked! : colors[0]?.[0] ?? "");
  const [size, setSize] = useState<string | null>(null);
  const [needSize, setNeedSize] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [buttonSeen, setButtonSeen] = useState(true);
  const button = useRef<HTMLButtonElement>(null), sizeBox = useRef<HTMLFieldSetElement>(null), lightbox = useRef<HTMLDialogElement>(null);

  const inColor = p.variants.filter((v) => v.color === color);
  const sizes = [...new Set(p.variants.map((v) => v.size))].sort(bySize);
  const onlySize = sizes.length === 1 ? sizes[0] : null;
  const variant = inColor.find((v) => v.size === (onlySize ?? size));
  const soldOut = inColor.every((v) => v.stock === 0);
  const images = p.images.filter((i) => i.color === color || i.color === null);
  const price = variant?.price ?? p.price;

  useEffect(() => {
    if (!button.current) return;
    // Watches everything from the top of the screen down, so a fast flick past the button still counts.
    const io = new IntersectionObserver(([e]) => setButtonSeen(e.isIntersecting), { rootMargin: "0px 0px 100000px 0px" });
    io.observe(button.current);
    return () => io.disconnect();
  }, [soldOut]);
  useEffect(() => {
    if (zoom != null && !lightbox.current?.open) lightbox.current?.showModal();
    if (zoom == null && lightbox.current?.open) lightbox.current.close();
  }, [zoom]);

  function pick(nextColor: string, nextSize: string | null) {
    const v = p.variants.find((x) => x.color === nextColor && x.size === nextSize);
    setColor(nextColor);
    setSize(v && v.stock > 0 ? nextSize : null);
    setNeedSize(false);
    if (nextColor !== color) window.history.replaceState(null, "", `?color=${encodeURIComponent(nextColor)}`);
  }
  function add() {
    if (!variant) {
      setNeedSize(true);
      sizeBox.current?.scrollIntoView({ block: "center" });
      return;
    }
    addToBag({ variantId: variant.id, slug: p.slug, name: p.name, color, size: variant.size, price, image: images[0]?.url ?? p.images[0]?.url ?? null, max: variant.stock }, 1);
  }
  const step = (by: number) => setZoom((z) => (z == null ? z : (z + by + images.length) % images.length));
  const photoOf = (c: string) => p.images.find((i) => i.color === c)?.url;

  return (
    <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(20rem,1fr)] xl:gap-x-20">
      <div className="gallery" data-count={images.length}>
        {images.map((i, n) => (
          <button key={i.url} type="button" className="relative aspect-4/5 cursor-zoom-in overflow-hidden bg-tile" onClick={() => setZoom(n)} aria-label={`Enlarge photo ${n + 1} of ${images.length}`}>
            <Image src={i.url} alt={i.alt || `${p.name} in ${color}`} fill sizes="(min-width: 64rem) 32vw, 88vw" loading={n === 0 ? "eager" : "lazy"} fetchPriority={n === 0 ? "high" : "auto"} className="object-cover" />
          </button>
        ))}
        {!images.length && <div className="aspect-4/5 bg-tile" />}
      </div>

      <div className="flex flex-col gap-7 lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-col gap-2">
          <h1 className="display text-[clamp(2.25rem,3.6vw,3.5rem)]">{p.name}</h1>
          <Price price={price} was={variant?.price ? null : p.compare_at_price} className="text-xl" />
        </div>
        {p.description && <p className="max-w-prose whitespace-pre-line">{p.description}</p>}

        <fieldset>
          <legend className="mb-2">Colour: <span className="text-soft">{color}</span></legend>
          <div className="flex flex-wrap gap-2">
            {colors.map(([name, hex]) => (
              <label key={name} title={name} className="relative block aspect-4/5 w-16 overflow-hidden border border-line bg-tile has-checked:outline-1 has-checked:outline-offset-2 has-checked:outline-ink has-focus-visible:outline-2">
                <input type="radio" name="color" className="sr-only" checked={name === color} onChange={() => pick(name, size)} aria-label={name} />
                {photoOf(name) ? <Image src={photoOf(name)!} alt="" fill sizes="4rem" className="object-cover" /> : <span className="absolute inset-0" style={{ background: hex }} />}
              </label>
            ))}
          </div>
        </fieldset>

        {!onlySize && (
          <fieldset ref={sizeBox} aria-describedby={needSize ? "size-error" : undefined}>
            <legend className="mb-2 flex w-full justify-between"><span>Size{size && <>: <span className="text-soft">{size}</span></>}</span><Link href="/help/sizes" className="link">Size guide</Link></legend>
            <div className="grid grid-cols-5 gap-1.5">
              {sizes.map((s) => {
                const v = inColor.find((x) => x.size === s), out = !v || v.stock === 0;
                return (
                  <label key={s} className={`grid min-h-12 place-items-center border has-checked:border-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${out ? "cursor-not-allowed! border-line text-soft line-through" : "border-line hover:border-ink"}`}>
                    <input type="radio" name="size" className="sr-only" disabled={out} checked={s === size} onChange={() => pick(color, s)} aria-label={out ? `${s}, sold out` : s} />{s}
                  </label>
                );
              })}
            </div>
            {needSize && <p id="size-error" role="alert" className="mt-2 text-bad">Choose a size first.</p>}
            {variant && variant.stock > 0 && variant.stock <= 3 && <p className="mt-2 text-sale" aria-live="polite">Only {variant.stock} left.</p>}
          </fieldset>
        )}

        {soldOut ? <p className="font-medium">Sold out in {color.toLowerCase()}.{colors.length > 1 && " Try another colour."}</p>
          : <button ref={button} type="button" className="btn min-h-14 text-lg" onClick={add} disabled={variant?.stock === 0}>Add to bag</button>}

        <ul className="flex flex-col gap-3 text-[0.9375rem]">
          <li className="flex gap-3"><Truck className="size-6 shrink-0" /><span>{taka(delivery.shipping_inside)} delivery in Dhaka, {taka(delivery.shipping_outside)} elsewhere</span></li>
          {delivery.free_shipping_over && <li className="flex gap-3"><Box className="size-6 shrink-0" /><span>Free delivery on orders over {taka(delivery.free_shipping_over)}</span></li>}
          {delivery.cod_enabled && <li className="flex gap-3"><Cash className="size-6 shrink-0" /><span>Pay in cash when it arrives</span></li>}
        </ul>

        <div className="border-t border-line">
          {[["Fabric and care", [p.fabric, p.care]], ["Fit", [p.fit]]].map(([label, text], n) => (text as string[]).some(Boolean) && (
            <details key={label as string} className="accordion border-b border-line" open={n === 0}>
              <summary>{label as string}</summary>
              <div className="pb-5">{(text as string[]).filter(Boolean).map((t) => <p key={t} className="text-soft">{t}</p>)}</div>
            </details>
          ))}
        </div>
      </div>

      {!soldOut && (
        <div className="buy-bar lg:hidden" data-show={!buttonSeen} inert={buttonSeen}>
          <span className="min-w-0"><span className="block truncate">{p.name}</span><span className="text-soft">{taka(price)}</span></span>
          <button type="button" className="btn shrink-0" onClick={add}>{variant ? "Add to bag" : "Choose a size"}</button>
        </div>
      )}

      <dialog ref={lightbox} className="lightbox" aria-label={`${p.name} photos`} onClose={() => setZoom(null)}
        onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
        {zoom != null && images[zoom] && <Image src={images[zoom].url} alt={images[zoom].alt} fill sizes="100vw" className="object-contain" />}
        <button type="button" className="absolute top-4 right-4 p-3" onClick={() => setZoom(null)} aria-label="Close"><Close className="size-7" /></button>
        {images.length > 1 && <>
          <button type="button" className="absolute top-1/2 left-2 -translate-y-1/2 p-3" onClick={() => step(-1)} aria-label="Previous photo"><Left className="size-7" /></button>
          <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 p-3" onClick={() => step(1)} aria-label="Next photo"><Right className="size-7" /></button>
        </>}
      </dialog>
    </div>
  );
}
