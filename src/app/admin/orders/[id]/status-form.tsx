"use client";

import { useActionState, useState } from "react";
import { setOrderStatus } from "@/lib/actions/admin";
import { taka } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

const next: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"], confirmed: ["processing", "cancelled"], processing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"], delivered: ["returned"], cancelled: [], returned: [],
};
const verb: Record<string, string> = { confirmed: "Confirm order", processing: "Start packing", shipped: "Hand to courier", delivered: "Mark delivered", cancelled: "Cancel order", returned: "Mark returned" };

export function StatusForm({ id, status, unpaid, cod, total }: { id: string; status: OrderStatus; unpaid: boolean; cod: boolean; total: number }) {
  const options = next[status].filter((s) => !unpaid || s === "cancelled");
  const [pick, setPick] = useState(unpaid ? undefined : options[0]);
  const [state, action, busy] = useActionState(setOrderStatus, {});
  if (!options.length) return <p className="text-soft">This order is closed.</p>;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      {unpaid && <p className="text-soft">Waiting for online payment. It confirms itself when the money arrives, and is cancelled if it doesn&apos;t.</p>}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Next step">
        {options.map((s) => (
          <label key={s} className={`border px-3 py-1.5 has-checked:shadow-[inset_0_0_0_1px_currentColor] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo ${s === "cancelled" || s === "returned" ? "border-bad text-bad" : "border-ink"}`}>
            <input type="radio" name="status" value={s} checked={pick === s} onChange={() => setPick(s)} className="sr-only" />{verb[s]}
          </label>
        ))}
      </div>
      {pick === "shipped" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Courier<input name="courier" className="input input-sm mt-1" maxLength={60} placeholder="Pathao, Steadfast…" /></label>
          <label>Tracking code<input name="tracking" className="input input-sm mt-1" maxLength={80} /></label>
        </div>
      )}
      {pick === "delivered" && cod && <p>This also records {taka(total)} cash as collected.</p>}
      {pick === "cancelled" && <p>The items go back into stock. This can&apos;t be undone.</p>}
      {pick === "returned" && <label className="flex items-center gap-2"><input type="checkbox" name="restock" defaultChecked className="size-4 accent-ink" /> Put the items back in stock</label>}
      {pick && <label>Note, for staff only<input name="note" className="input input-sm mt-1" maxLength={300} /></label>}
      {state.error && <p role="alert" className="text-bad">{state.error}</p>}
      <button className={`btn self-start ${pick === "cancelled" || pick === "returned" ? "btn-bad" : ""}`} disabled={busy || !pick}>{busy ? "Saving…" : pick ? verb[pick] : "Choose a step"}</button>
    </form>
  );
}
