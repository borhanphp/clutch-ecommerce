"use client";

import { useState, useTransition } from "react";
import { Notice } from "@/components/field";
import { retryPayment } from "@/lib/actions/checkout";

export function PayNow({ number, token }: { number: string; token: string }) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <>
      <button className="btn" disabled={busy} onClick={() => start(async () => {
        const r = await retryPayment(number, token).catch(() => ({ error: "We couldn't reach the store. Try again.", redirect: undefined }));
        if (r.redirect) window.location.assign(r.redirect);
        else setError(r.error ?? "");
      })}>{busy ? "Opening payment…" : "Pay now"}</button>
      {error && <Notice tone="bad">{error}</Notice>}
    </>
  );
}
