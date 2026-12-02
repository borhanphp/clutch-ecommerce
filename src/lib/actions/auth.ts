"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { normalizePhone } from "../bd";
import { isConfigured } from "../env";
import { site } from "../site";
import { userClient } from "../supabase/server";
import { email, fieldErrors, password, safeNext } from "../validation";
import type { FormState } from "../types";

const preview = { error: "This is a preview. Connect Supabase to use accounts." };
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  if (!isConfigured) return preview;
  const { error } = await (await userClient()).auth.signInWithPassword({
    email: str(form, "email").trim().toLowerCase(), password: str(form, "password"),
  });
  if (error) {
    if (error.code === "email_not_confirmed") return { error: "Confirm your email first. The link is in the message we sent you." };
    if (error.code === "invalid_credentials") return { error: "That email and password don't match." };
    if (error.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
    console.error("signIn", error.message);
    return { error: "We couldn't sign you in. Please try again." };
  }
  redirect(safeNext(form.get("next")));
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  if (!isConfigured) return preview;
  const phone = str(form, "phone").trim();
  const parsed = z.object({ full_name: z.string().trim().min(2, "Enter your name.").max(120), email, password })
    .safeParse({ full_name: str(form, "full_name"), email: str(form, "email"), password: str(form, "password") });
  const fields = parsed.success ? {} : fieldErrors(parsed.error);
  if (phone && !normalizePhone(phone)) fields.phone = "Enter a Bangladeshi mobile number, like 01712 345678.";
  if (!parsed.success || Object.keys(fields).length) return { error: "Check the highlighted details.", fields };

  const next = safeNext(form.get("next"));
  const { data, error } = await (await userClient()).auth.signUp({
    email: parsed.data.email, password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name, phone: normalizePhone(phone) ?? "" },
      emailRedirectTo: `${site.url}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists") return { error: "There's already an account with that email. Sign in instead." };
    if (error.code === "weak_password") return { fields: { password: "Choose a stronger password." } };
    if (error.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
    console.error("signUp", error.message);
    return { error: "We couldn't create your account. Please try again." };
  }
  if (data.session) redirect(next);
  return { ok: "Check your email for a link to confirm your account." };
}

export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!isConfigured) return preview;
  const parsed = email.safeParse(str(form, "email"));
  if (!parsed.success) return { fields: { email: "Enter a valid email address." } };
  const { error } = await (await userClient()).auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${site.url}/auth/confirm?next=/reset-password`,
  });
  if (error?.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
  if (error) console.error("forgotPassword", error.message);
  // Same answer either way, so this form can't be used to find out who has an account.
  return { ok: "If there's an account for that email, we've sent a link to reset the password." };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!isConfigured) return preview;
  const parsed = password.safeParse(str(form, "password"));
  if (!parsed.success) return { fields: { password: parsed.error.issues[0].message } };
  const { error } = await (await userClient()).auth.updateUser({ password: parsed.data });
  if (error) {
    if (error.code === "same_password") return { fields: { password: "That's already your password. Choose a new one." } };
    return { error: "Your reset link has expired. Ask for a new one." };
  }
  redirect("/account");
}

export async function signOut() {
  if (isConfigured) await (await userClient()).auth.signOut();
  redirect("/");
}
