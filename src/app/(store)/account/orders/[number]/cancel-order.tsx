"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Notice } from "@/components/field";
import { cancelMyOrder } from "@/lib/actions/checkout";

export function CancelOrder({ id }: { id: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  if (!asking) return <button className="btn btn-line self-start" onClick={() => setAsking(true)}>Cancel this order</button>;
  return (
    <div className="flex flex-col items-start gap-3">
      <p>Cancel this order? It can&apos;t be undone.</p>
      <div className="flex gap-2">
        <button className="btn btn-bad" disabled={busy} onClick={() => start(async () => {
          const r = await cancelMyOrder(id);
          if (r.error) setError(r.error); else router.refresh();
        })}>{busy ? "Cancelling…" : "Cancel order"}</button>
        <button className="btn btn-line" disabled={busy} onClick={() => setAsking(false)}>Keep it</button>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
    </div>
  );
}
