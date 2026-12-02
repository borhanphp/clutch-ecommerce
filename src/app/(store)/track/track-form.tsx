"use client";

import { useActionState } from "react";
import { Field, Notice } from "@/components/field";
import { Progress } from "@/components/store/order-view";
import { Submit } from "@/components/submit";
import { track } from "@/lib/actions/checkout";
import { date } from "@/lib/format";

export function TrackForm() {
  const [state, action] = useActionState(track, {});
  return (
    <div className="flex flex-col gap-8">
      <form action={action} className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <Field id="number" label="Order number" placeholder="CL-1A2B3C4D" autoComplete="off" required />
        <Field id="phone" label="Mobile number" type="tel" autoComplete="tel" required />
        <Submit busy="Looking…">Find order</Submit>
      </form>
      {state.error && <Notice tone="bad">{state.error}</Notice>}
      {state.order && (
        <section className="flex flex-col gap-5" aria-label={`Order ${state.order.number}`}>
          <p className="text-lg">Order <span className="font-semibold">{state.order.number}</span>, placed {date(state.order.created_at)}.</p>
          <Progress order={state.order} />
          {state.order.tracking_code && <p>Sent with {state.order.courier || "our courier"}. Tracking code: <span className="font-semibold">{state.order.tracking_code}</span></p>}
        </section>
      )}
    </div>
  );
}
