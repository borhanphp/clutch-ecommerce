"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Field, Notice } from "@/components/field";
import { Photo } from "@/components/photo";
import { placeOrder, quoteCart } from "@/lib/actions/checkout";
import { divisionNames, divisions } from "@/lib/bd";
import { cart, useCart, useCartReady } from "@/lib/cart";
import { taka } from "@/lib/format";
import type { Address, Quote } from "@/lib/types";

type Props = { addresses: Address[]; cod: boolean; online: boolean; user: { name: string; email: string; phone: string } | null };
type Place = { name: string; phone: string; email: string; division: string; district: string; area: string; address: string; note: string };

export function Checkout({ addresses, cod, online, user }: Props) {
  const router = useRouter();
  const lines = useCart(), ready = useCartReady();
  const saved = addresses[0];
  const [form, setForm] = useState<Place>({
    name: saved?.name ?? user?.name ?? "", phone: saved?.phone ?? user?.phone ?? "", email: user?.email ?? "",
    division: saved?.division ?? "", district: saved?.district ?? "", area: saved?.area ?? "", address: saved?.address ?? "", note: "",
  });
  const [method, setMethod] = useState<"cod" | "sslcommerz">(cod ? "cod" : "sslcommerz");
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState("");
  const [result, setResult] = useState<{ quote?: Quote; error?: string }>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const [round, setRound] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [busy, start] = useTransition();
  const attempt = useRef({ signature: "", key: "" });
  const top = useRef<HTMLDivElement>(null);

  const items = lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity }));
  const itemsKey = JSON.stringify(items);

  // Prices, stock and delivery come from the database whenever the bag, district or code changes.
  useEffect(() => {
    if (itemsKey === "[]") return;
    let stale = false;
    quoteCart(JSON.parse(itemsKey), form.district, coupon)
      .then((r) => { if (!stale) setResult(r); })
      .catch(() => { if (!stale) setResult({ error: "We couldn't work out your total. Check your connection and refresh." }); });
    return () => { stale = true; };
  }, [itemsKey, form.district, coupon, round]);

  if (!ready || leaving) return <div className="pulse h-96" role="status"><span className="sr-only">Loading</span></div>;
  if (!lines.length) return <div className="flex flex-col items-start gap-5"><p className="text-lg">Your bag is empty.</p><Link href="/shop" className="btn">Start shopping</Link></div>;

  const { quote } = result;
  const set = (k: keyof Place) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const bind = (k: keyof Place) => ({ id: k, value: form[k], onChange: set(k), error: errors[k] });
  const gone = lines.filter((l) => quote && !quote.lines.some((q) => q.variant_id === l.variantId));
  const short = quote?.lines.filter((l) => l.available < l.quantity) ?? [];
  const blocked = !quote || gone.length > 0 || short.length > 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!quote || blocked) return;
    setProblem("");
    setErrors({});
    const body = { ...form, payment_method: method, coupon_code: quote.coupon_code ?? "", expected_total: quote.total, items };
    // Retrying the same order reuses its key, so a dropped connection can't order twice.
    const signature = JSON.stringify(body);
    if (attempt.current.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    start(async () => {
      try {
        const r = await placeOrder({ ...body, idempotency_key: attempt.current.key });
        if (r.redirect) {
          setLeaving(true);
          cart.clear();
          if (r.redirect.startsWith("/")) router.replace(r.redirect);
          else window.location.assign(r.redirect);
          return;
        }
        setProblem(r.error ?? "Something went wrong.");
        setErrors(r.fields ?? {});
        if (r.requote) setRound((n) => n + 1);
      } catch {
        setProblem("We couldn't reach the store. Check your connection and press the button again; you won't be charged twice.");
      }
      top.current?.scrollIntoView({ block: "center" });
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_24rem]">
      <div className="flex flex-col gap-10">
        <div ref={top} className="flex flex-col gap-3 empty:hidden">
          {problem && <Notice tone="bad">{problem}</Notice>}
          {result.error && <Notice tone="bad">{result.error}</Notice>}
          {gone.map((l) => <Notice key={l.variantId} tone="bad">{l.name} ({l.color}, {l.size}) is no longer on sale. <button type="button" className="link" onClick={() => cart.remove(l.variantId)}>Remove it</button></Notice>)}
          {short.map((l) => (
            <Notice key={l.variant_id} tone="bad">
              {l.available ? <>{l.name} ({l.color}, {l.size}) has only {l.available} left. <button type="button" className="link" onClick={() => cart.setQuantity(l.variant_id, l.available)}>Change to {l.available}</button></>
                : <>{l.name} ({l.color}, {l.size}) has sold out. <button type="button" className="link" onClick={() => cart.remove(l.variant_id)}>Remove it</button></>}
            </Notice>
          ))}
        </div>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="display mb-4 text-2xl">Where it&apos;s going</legend>
          {!user && <p className="text-soft sm:col-span-2">Ordering as a guest. <Link href="/login?next=/checkout" className="link text-ink">Sign in</Link> to use a saved address.</p>}
          {addresses.length > 1 && (
            <Field id="saved" label="Saved address" className="sm:col-span-2">
              <select id="saved" className="input" onChange={(e) => {
                const a = addresses.find((x) => x.id === e.target.value);
                if (a) setForm((f) => ({ ...f, name: a.name, phone: a.phone, division: a.division, district: a.district, area: a.area, address: a.address }));
              }}>
                {addresses.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.address}, {a.area}</option>)}
              </select>
            </Field>
          )}
          <Field label="Full name" autoComplete="name" {...bind("name")} />
          <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" hint="We call this number to confirm." {...bind("phone")} />
          <Field id="division" label="Division">
            <select id="division" className="input" value={form.division} aria-invalid={!!errors.district}
              onChange={(e) => setForm((f) => ({ ...f, division: e.target.value, district: "" }))}>
              <option value="">Choose</option>
              {divisionNames.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Field id="district" label="District" error={errors.district}>
            <select id="district" className="input" value={form.district} disabled={!form.division} onChange={set("district")} aria-invalid={!!errors.district} aria-describedby={errors.district ? "district-error" : undefined}>
              <option value="">Choose</option>
              {(divisions[form.division] ?? []).map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Field label="Area or upazila" autoComplete="address-level3" {...bind("area")} />
          <Field label="House, road and landmark" autoComplete="street-address" {...bind("address")} />
          <Field label="Email (optional)" type="email" autoComplete="email" className="sm:col-span-2" {...bind("email")} />
          <Field id="note" label="Note for the courier (optional)" error={errors.note} className="sm:col-span-2">
            <textarea id="note" className="input" rows={2} value={form.note} onChange={set("note")} maxLength={500} />
          </Field>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="display mb-4 text-2xl">How you&apos;ll pay</legend>
          {cod && <Pay value="cod" method={method} onPick={setMethod} title="Cash on delivery">Pay the courier when it arrives.</Pay>}
          {online && <Pay value="sslcommerz" method={method} onPick={setMethod} title="Pay online">Card, bKash, Nagad or bank, through SSLCommerz. We hold your items for 30 minutes.</Pay>}
          {!cod && !online && <Notice tone="bad">The store isn&apos;t taking orders right now. Please try again later.</Notice>}
        </fieldset>
      </div>

      <section aria-labelledby="summary" className="flex flex-col gap-5 bg-mist p-6 lg:sticky lg:top-24">
        <h2 id="summary" className="display text-2xl">Your order</h2>
        <ul className="flex flex-col gap-3">
          {lines.map((l) => (
            <li key={l.variantId} className="grid grid-cols-[3.5rem_1fr_auto] gap-3">
              <Photo src={l.image} alt="" sizes="3.5rem" />
              <span>{l.name}<span className="block text-soft">{l.color}, {l.size}, qty {l.quantity}</span></span>
              <span>{taka((quote?.lines.find((q) => q.variant_id === l.variantId)?.unit_price ?? l.price) * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div>
          <label htmlFor="code" className="mb-1 block font-medium">Discount code</label>
          <div className="flex gap-2">
            <input id="code" className="input bg-paper uppercase" value={code} onChange={(e) => setCode(e.target.value)} maxLength={30} autoComplete="off"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setCoupon(code.trim()); } }} />
            <button type="button" className="btn btn-line" onClick={() => setCoupon(code.trim())}>Apply</button>
          </div>
          <p aria-live="polite" className="mt-1 empty:hidden">
            {coupon && quote?.coupon_error ? <span className="text-bad">{quote.coupon_error}</span> : quote?.coupon_code ? <span className="text-good">{quote.coupon_code} applied.</span> : null}
          </p>
        </div>
        <dl className="flex flex-col gap-1 border-t border-line pt-4" aria-live="polite">
          <Row k="Subtotal" v={quote ? taka(quote.subtotal) : "…"} />
          {quote && quote.discount > 0 && <Row k="Discount" v={`−${taka(quote.discount)}`} />}
          <Row k="Delivery" v={!quote ? "…" : !form.district ? "Choose a district" : quote.shipping_fee ? taka(quote.shipping_fee) : "Free"} />
          <div className="mt-2 flex justify-between text-xl font-semibold"><dt>Total</dt><dd>{quote && form.district ? taka(quote.total) : "…"}</dd></div>
        </dl>
        <button className="btn" disabled={busy || blocked || (!cod && !online)}>
          {busy ? "Placing your order…" : method === "cod" ? "Place order" : "Place order and pay"}
        </button>
      </section>
    </form>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between"><dt>{k}</dt><dd>{v}</dd></div>;

function Pay({ value, method, onPick, title, children }: {
  value: "cod" | "sslcommerz"; method: string; onPick: (v: "cod" | "sslcommerz") => void; title: string; children: React.ReactNode;
}) {
  return (
    <label className="flex gap-3 border border-[#8d989e] p-4 has-checked:border-ink has-checked:shadow-[inset_0_0_0_1px_var(--color-ink)]">
      <input type="radio" name="method" className="mt-1 size-4 accent-ink" checked={method === value} onChange={() => onPick(value)} />
      <span><span className="font-medium">{title}</span><span className="block text-soft">{children}</span></span>
    </label>
  );
}
