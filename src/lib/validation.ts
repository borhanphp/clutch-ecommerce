import { z } from "zod";
import { divisions, normalizePhone } from "./bd";

const text = (label: string, max: number, min = 1) =>
  z.string().trim().min(min, `Enter ${label}.`).max(max, `Keep this under ${max} characters.`);

export const phone = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) ctx.addIssue({ code: "custom", message: "Enter a Bangladeshi mobile number, like 01712 345678." });
  return p ?? z.NEVER;
});
export const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
export const password = z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer.");

const place = {
  name: text("your name", 120, 2),
  phone,
  division: z.string(),
  district: z.string(),
  area: text("your area or upazila", 120, 2),
  address: text("your house and road", 400, 5),
};
const districtMatches = (v: { division: string; district: string }) =>
  Object.hasOwn(divisions, v.division) && divisions[v.division].includes(v.district);
const districtError = { path: ["district"], message: "Choose your division and district." };

export const addressSchema = z
  .object({ ...place, label: text("a label", 40), is_default: z.boolean() })
  .refine(districtMatches, districtError);

export const cartItems = z
  .array(z.object({ variant_id: z.uuid(), quantity: z.int().min(1).max(20) }))
  .min(1, "Your bag is empty.").max(50, "That's more items than one order can hold.");

export const checkoutSchema = z
  .object({
    ...place,
    email: z.union([z.literal(""), email]),
    note: z.string().trim().max(500, "Keep this under 500 characters."),
    payment_method: z.enum(["cod", "sslcommerz"]),
    coupon_code: z.string().trim().max(30),
    idempotency_key: z.uuid(),
    expected_total: z.int().min(0),
    items: cartItems,
  })
  .refine(districtMatches, districtError);
export type CheckoutInput = z.input<typeof checkoutSchema>;

const takaAmount = z.int("Use whole taka.").min(1, "Must be at least ৳1.").max(1_000_000);
export const productSchema = z
  .object({
    id: z.uuid().nullable(),
    name: text("a name", 160),
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes."),
    description: z.string().trim().max(4000),
    category_id: z.uuid().nullable(),
    department: z.enum(["men", "women", "unisex"]),
    fabric: z.string().trim().max(200),
    fit: z.string().trim().max(200),
    care: z.string().trim().max(400),
    price: takaAmount,
    compare_at_price: takaAmount.nullable(),
    status: z.enum(["draft", "active", "archived"]),
    is_featured: z.boolean(),
    images: z.array(z.object({
      url: z.string().max(600).regex(/^(https?:\/\/|\/photos\/)/, "Upload an image."),
      alt: z.string().trim().max(200),
      color: z.string().max(40).nullable(),
    })).max(40, "Use 40 photos or fewer."),
    variants: z.array(z.object({
      id: z.uuid().nullable(),
      sku: text("a SKU for every row", 60),
      color: text("a colour for every row", 40),
      color_hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour."),
      size: text("a size for every row", 20),
      price: takaAmount.nullable(),
      stock: z.int().min(0).max(100_000),
    })).max(200, "Use 200 rows or fewer."),
  })
  .refine((p) => p.compare_at_price == null || p.compare_at_price > p.price, {
    path: ["compare_at_price"], message: "The original price must be higher than the price.",
  })
  .refine((p) => new Set(p.variants.map((v) => `${v.color}\n${v.size}`)).size === p.variants.length, {
    path: ["variants"], message: "Two rows have the same colour and size.",
  })
  .refine((p) => new Set(p.variants.map((v) => v.sku)).size === p.variants.length, {
    path: ["variants"], message: "Two rows have the same SKU.",
  });
export type ProductInput = z.input<typeof productSchema>;

export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/** Only same-site paths, so a login link can't bounce people to another website. */
export function safeNext(value: unknown, fallback = "/account") {
  const s = typeof value === "string" ? value : "";
  return /^\/(?![/\\])[^\\\s]*$/.test(s) ? s : fallback;
}
