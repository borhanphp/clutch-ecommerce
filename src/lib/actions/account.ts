"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "../auth";
import { normalizePhone } from "../bd";
import { userClient } from "../supabase/server";
import { addressSchema, fieldErrors } from "../validation";
import type { FormState } from "../types";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const full_name = str(form, "full_name").trim().slice(0, 120), raw = str(form, "phone").trim();
  const phone = raw ? normalizePhone(raw) : null;
  if (full_name.length < 2) return { fields: { full_name: "Enter your name." } };
  if (raw && !phone) return { fields: { phone: "Enter a Bangladeshi mobile number, like 01712 345678." } };
  const { error } = await (await userClient()).from("profiles").update({ full_name, phone }).eq("id", user.id);
  if (error) return { error: "Your details weren't saved. Please try again." };
  revalidatePath("/account", "layout");
  return { ok: "Your details are saved." };
}

export async function saveAddress(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = addressSchema.safeParse({
    label: str(form, "label") || "Home", name: str(form, "name"), phone: str(form, "phone"), division: str(form, "division"),
    district: str(form, "district"), area: str(form, "area"), address: str(form, "address"), is_default: form.get("is_default") === "on",
  });
  if (!parsed.success) return { error: "Check the highlighted details.", fields: fieldErrors(parsed.error) };
  const supabase = await userClient();
  const { count } = await supabase.from("addresses").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 10) return { error: "You can save up to 10 addresses. Remove one first." };
  const { error } = await supabase.from("addresses").insert({ ...parsed.data, user_id: user.id, is_default: parsed.data.is_default || !count });
  if (error) return { error: "The address wasn't saved. Please try again." };
  revalidatePath("/account", "layout");
  return { ok: "Address saved." };
}

export async function deleteAddress(form: FormData) {
  const user = await requireUser();
  await (await userClient()).from("addresses").delete().eq("id", str(form, "id")).eq("user_id", user.id);
  revalidatePath("/account", "layout");
}
