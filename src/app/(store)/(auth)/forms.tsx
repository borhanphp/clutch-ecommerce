"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Field, Notice } from "@/components/field";
import { Submit } from "@/components/submit";
import { forgotPassword, resetPassword, signIn, signUp } from "@/lib/actions/auth";
import type { FormState } from "@/lib/types";

function Result({ state }: { state: FormState }) {
  if (state.error) return <Notice tone="bad">{state.error}</Notice>;
  if (state.ok) return <Notice tone="good">{state.ok}</Notice>;
  return null;
}
const col = "flex flex-col gap-5";

export function LoginForm() {
  const params = useSearchParams(), next = params.get("next") ?? "";
  const [state, action] = useActionState(signIn, {});
  return (
    <form action={action} className={col}>
      {params.get("expired") && !state.error && <Notice tone="bad">That link has expired or was already used. Sign in, or ask for a new one.</Notice>}
      <Result state={state} />
      <input type="hidden" name="next" value={next} />
      <Field id="email" label="Email" type="email" autoComplete="email" required />
      <Field id="password" label="Password" type="password" autoComplete="current-password" required />
      <Submit busy="Signing in…">Sign in</Submit>
      <p className="flex flex-wrap justify-between gap-3">
        <Link className="link" href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link>
        <Link className="link" href="/forgot-password">Forgot your password?</Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const next = useSearchParams().get("next") ?? "";
  const [state, action] = useActionState(signUp, {});
  if (state.ok) return <Result state={state} />;
  return (
    <form action={action} className={col}>
      <Result state={state} />
      <input type="hidden" name="next" value={next} />
      <Field id="full_name" label="Full name" autoComplete="name" required error={state.fields?.full_name} />
      <Field id="email" label="Email" type="email" autoComplete="email" required error={state.fields?.email} />
      <Field id="phone" label="Mobile number (optional)" type="tel" autoComplete="tel" error={state.fields?.phone} />
      <Field id="password" label="Password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." error={state.fields?.password} />
      <Submit busy="Creating…">Create account</Submit>
      <p>Already have one? <Link className="link" href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</Link></p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotPassword, {});
  if (state.ok) return <Result state={state} />;
  return (
    <form action={action} className={col}>
      <Result state={state} />
      <Field id="email" label="Email" type="email" autoComplete="email" required error={state.fields?.email} />
      <Submit busy="Sending…">Send reset link</Submit>
    </form>
  );
}

export function ResetForm() {
  const [state, action] = useActionState(resetPassword, {});
  return (
    <form action={action} className={col}>
      <Result state={state} />
      <Field id="password" label="New password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." error={state.fields?.password} />
      <Submit busy="Saving…">Save password</Submit>
    </form>
  );
}
