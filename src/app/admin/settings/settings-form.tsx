"use client";

import { useState, useTransition } from "react";
import { Field, Notice } from "@/components/field";
import { saveSettings } from "@/lib/actions/admin";
import type { FormState, Settings } from "@/lib/types";

export function SettingsForm({ settings: s, gatewayReady }: { settings: Settings; gatewayReady: boolean }) {
  const [state, setState] = useState<FormState>({});
  const [busy, start] = useTransition();
  const e = state.fields ?? {};
  return (
    <form className="flex max-w-3xl flex-col gap-6" noValidate onSubmit={(ev) => {
      ev.preventDefault();
      const data = new FormData(ev.currentTarget);
      start(async () => setState(await saveSettings({}, data).catch(() => ({ error: "We couldn't reach the store. Try again." }))));
    }}>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="text-xl sm:col-span-2">Delivery</h2>
        <Field id="shipping_inside" label="Dhaka district (৳)" type="number" min={0} defaultValue={s.shipping_inside} error={e.shipping_inside} />
        <Field id="shipping_outside" label="Outside Dhaka (৳)" type="number" min={0} defaultValue={s.shipping_outside} error={e.shipping_outside} />
        <Field id="free_shipping_over" label="Free delivery from (৳)" type="number" min={1} hint="Leave empty to always charge." defaultValue={s.free_shipping_over ?? ""} error={e.free_shipping_over} />
        <Field id="low_stock_at" label="Warn when stock reaches" type="number" min={0} defaultValue={s.low_stock_at} error={e.low_stock_at} />
      </section>
      <section className="card flex flex-col gap-3 p-5">
        <h2 className="text-xl">Payment</h2>
        <label className="flex items-center gap-2"><input type="checkbox" name="cod_enabled" defaultChecked={s.cod_enabled} className="size-4 accent-ink" /> Cash on delivery</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="online_enabled" defaultChecked={s.online_enabled} className="size-4 accent-ink" /> Online payment with SSLCommerz</label>
        {!gatewayReady && <p className="text-soft">Online payment stays hidden at checkout until the SSLCommerz store ID and password are added to the server.</p>}
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="text-xl sm:col-span-2">Store details</h2>
        <Field id="announcement" label="Announcement bar" className="sm:col-span-2" maxLength={200} hint="Leave empty to hide it." defaultValue={s.announcement} error={e.announcement} />
        <Field id="support_phone" label="Phone" type="tel" defaultValue={s.support_phone} error={e.support_phone} />
        <Field id="support_email" label="Email" type="email" defaultValue={s.support_email} error={e.support_email} />
        <Field id="address" label="Address" className="sm:col-span-2" error={e.address}><textarea id="address" name="address" className="input" rows={2} maxLength={400} defaultValue={s.address} /></Field>
      </section>
      {state.error && <Notice tone="bad">{state.error}</Notice>}
      {state.ok && <Notice tone="good">{state.ok}</Notice>}
      <button className="btn self-start" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
    </form>
  );
}
