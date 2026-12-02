"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireStaff } from "../auth";
import { userClient } from "../supabase/server";
import { email, fieldErrors, productSchema } from "../validation";
import type { FormState, OrderStatus } from "../types";

// Every action checks the role here, and the database checks it again:
// these run as the signed-in person, so row level security applies.

type DbError = { message: string; details?: string | null; code?: string };
function explain(e: DbError, fallback: string): FormState {
  if (e.code === "23505") {
    if (/slug/.test(e.message)) return { error: "Another item already uses that web address.", fields: { slug: "Already in use." } };
    if (/sku/.test(e.message)) return { error: "One of those SKUs belongs to another product." };
    if (/code/.test(e.message)) return { error: "That code already exists." };
    if (/option_key/.test(e.message)) return { error: "Two rows have the same colour and size." };
    return { error: "That already exists." };
  }
  if (e.code === "P0001" && e.details) return { error: e.details };
  if (e.code === "42501") return { error: "Your account isn't allowed to do that." };
  console.error("admin action", e);
  return { error: fallback };
}
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const optionalInt = (s: string) => (s === "" ? null : Number(s));
const intOrNull = z.int("Use a whole number.").min(1, "Must be 1 or more.").max(10_000_000).nullable();

// ------------------------------------------------------------------ orders
const statuses: OrderStatus[] = ["confirmed", "processing", "shipped", "delivered", "cancelled", "returned"];

export async function setOrderStatus(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const status = str(form, "status") as OrderStatus;
  if (!statuses.includes(status)) return { error: "Choose what to do with the order." };
  const { error } = await (await userClient()).rpc("set_order_status", {
    p_order: str(form, "id"), p_status: status, p_note: str(form, "note").slice(0, 300),
    p_courier: str(form, "courier").slice(0, 60) || null, p_tracking: str(form, "tracking").slice(0, 80) || null,
    p_restock: status === "returned" ? form.get("restock") === "on" : true,
  });
  if (error) return explain(error, "The order wasn't updated. Please try again.");
  if (status === "cancelled" || status === "returned") updateTag("catalog");
  revalidatePath("/admin", "layout");
  return { ok: "Order updated." };
}

export async function markRefunded(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const { error } = await (await userClient()).rpc("mark_refunded", { p_order: str(form, "id") });
  if (error) return explain(error, "The order wasn't updated. Please try again.");
  revalidatePath("/admin", "layout");
  return { ok: "Marked as refunded." };
}

export async function resolveAttention(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const { error } = await (await userClient()).rpc("resolve_attention", { p_order: str(form, "id") });
  if (error) return explain(error, "The order wasn't updated. Please try again.");
  revalidatePath("/admin", "layout");
  return { ok: "Marked as resolved." };
}

// ------------------------------------------------------------------ catalogue
export async function saveProduct(input: unknown): Promise<FormState & { id?: string }> {
  await requireStaff();
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: fieldErrors(parsed.error) };
  const { data, error } = await (await userClient()).rpc("save_product", { p: parsed.data });
  if (error) return explain(error, "The product wasn't saved. Please try again.");
  updateTag("catalog");
  return { ok: "Product saved.", id: data };
}

export async function deleteProduct(id: string): Promise<FormState> {
  await requireAdmin();
  const { error, count } = await (await userClient()).from("products").delete({ count: "exact" }).eq("id", id);
  if (error) return explain(error, "The product wasn't deleted. Please try again.");
  if (!count) return { error: "The product wasn't found. It may already be deleted." };
  updateTag("catalog");
  return { ok: "Product deleted." };
}

export async function saveCategory(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const parsed = z.object({
    name: z.string().min(1, "Enter a name.").max(60), slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes."),
    position: z.int().min(0).max(999),
  }).safeParse({ name: str(form, "name"), slug: str(form, "slug"), position: Number(str(form, "position") || 0) });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const row = { ...parsed.data, is_active: form.get("is_active") === "on" };
  const id = str(form, "id"), table = (await userClient()).from("categories");
  const { error } = id ? await table.update(row).eq("id", id) : await table.insert(row);
  if (error) return explain(error, "The category wasn't saved. Please try again.");
  updateTag("catalog");
  revalidatePath("/admin/categories");
  return { ok: "Saved." };
}

export async function deleteCategory(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const { error } = await (await userClient()).from("categories").delete().eq("id", str(form, "id"));
  if (error) return explain(error, "The category wasn't deleted. Please try again.");
  updateTag("catalog");
  revalidatePath("/admin/categories");
  return { ok: "Deleted." };
}

export async function adjustStock(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const delta = Number(str(form, "delta"));
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100_000) return { error: "Enter how many to add, or a minus number to remove." };
  const { data, error } = await (await userClient()).rpc("adjust_stock", { p_variant: str(form, "id"), p_delta: delta, p_reason: str(form, "reason").slice(0, 100) });
  if (error) return explain(error, "Stock wasn't changed. Please try again.");
  updateTag("catalog");
  revalidatePath("/admin/inventory");
  return { ok: `Now ${data} in stock.` };
}

// ------------------------------------------------------------------ admin only
export async function saveCoupon(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  // Times are entered as Dhaka time.
  const when = (k: string) => { const s = str(form, k); return s ? new Date(`${s}:00+06:00`) : null; };
  const starts = when("starts_at"), ends = when("ends_at");
  const parsed = z.object({
    code: z.string().regex(/^[A-Z0-9-]{3,30}$/, "Codes use letters, numbers and dashes, 3 to 30 characters."),
    kind: z.enum(["percent", "fixed"]),
    value: z.int("Use a whole number.").min(1, "The discount must be 1 or more.").max(1_000_000),
    min_subtotal: z.int("Use whole taka.").min(0).max(10_000_000),
    max_discount: intOrNull, usage_limit: intOrNull, per_customer: intOrNull,
  }).refine((c) => c.kind !== "percent" || c.value <= 100, { message: "A percentage can't be more than 100." })
    .safeParse({
      code: str(form, "code").toUpperCase(), kind: str(form, "kind"), value: Number(str(form, "value")),
      min_subtotal: Number(str(form, "min_subtotal") || 0), max_discount: optionalInt(str(form, "max_discount")),
      usage_limit: optionalInt(str(form, "usage_limit")), per_customer: optionalInt(str(form, "per_customer")),
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if ((starts && isNaN(+starts)) || (ends && isNaN(+ends))) return { error: "Check the dates." };
  if (starts && ends && ends <= starts) return { error: "The end must be after the start." };
  const row = { ...parsed.data, starts_at: starts?.toISOString() ?? null, ends_at: ends?.toISOString() ?? null };
  const { error } = await (await userClient()).from("coupons").insert({ ...row, is_active: true });
  if (error) return explain(error, "The code wasn't saved. Please try again.");
  revalidatePath("/admin/coupons");
  return { ok: `${row.code} is live.` };
}

export async function toggleCoupon(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const { error } = await (await userClient()).from("coupons").update({ is_active: str(form, "active") === "1" }).eq("id", str(form, "id"));
  if (error) return explain(error, "The code wasn't changed. Please try again.");
  revalidatePath("/admin/coupons");
  return { ok: "Updated." };
}

export async function deleteCoupon(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const { error } = await (await userClient()).from("coupons").delete().eq("id", str(form, "id"));
  if (error) return explain(error, "The code wasn't deleted. Please try again.");
  revalidatePath("/admin/coupons");
  return { ok: "Deleted." };
}

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const fee = z.int("Use whole taka.").min(0, "Can't be below zero.").max(100_000);
  const parsed = z.object({
    announcement: z.string().max(200), support_phone: z.string().max(40), support_email: z.union([z.literal(""), email]),
    address: z.string().max(400), shipping_inside: fee, shipping_outside: fee, free_shipping_over: intOrNull, low_stock_at: fee,
  }).safeParse({
    announcement: str(form, "announcement"), support_phone: str(form, "support_phone"), support_email: str(form, "support_email"), address: str(form, "address"),
    shipping_inside: Number(str(form, "shipping_inside") || NaN), shipping_outside: Number(str(form, "shipping_outside") || NaN),
    free_shipping_over: optionalInt(str(form, "free_shipping_over")), low_stock_at: Number(str(form, "low_stock_at") || NaN),
  });
  if (!parsed.success) return { error: "Check the highlighted settings.", fields: fieldErrors(parsed.error) };
  const { error } = await (await userClient()).from("store_settings")
    .update({ ...parsed.data, cod_enabled: form.get("cod_enabled") === "on", online_enabled: form.get("online_enabled") === "on" }).eq("id", 1);
  if (error) return explain(error, "Settings weren't saved. Please try again.");
  updateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: "Settings saved." };
}

export async function setRole(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const role = str(form, "role");
  if (!["customer", "staff", "admin"].includes(role)) return { error: "Choose a role." };
  const { error } = await (await userClient()).rpc("set_user_role", { p_user: str(form, "id"), p_role: role });
  if (error) return explain(error, "The role wasn't changed. Please try again.");
  revalidatePath("/admin/team");
  return { ok: "Role changed." };
}
