"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/types";

/** A form wired to a server action, with its result announced underneath. */
export function ActionForm({ action, children, className, confirm }: {
  action: (s: FormState, f: FormData) => Promise<FormState>; children: React.ReactNode; className?: string; confirm?: string;
}) {
  const [state, run, busy] = useActionState(action, {});
  return (
    <form action={run} className={className} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      <fieldset disabled={busy} className="contents">{children}</fieldset>
      <p role="status" className={`basis-full text-[0.9375rem] empty:hidden ${state.error ? "text-bad" : "text-good"}`}>{state.error ?? state.ok}</p>
    </form>
  );
}
