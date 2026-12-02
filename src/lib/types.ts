export type Role = "customer" | "staff" | "admin";
export type Department = "men" | "women" | "unisex";
export type ProductStatus = "draft" | "active" | "archived";
export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | "returned";
export type PaymentMethod = "cod" | "sslcommerz";
export type PaymentState = "unpaid" | "paid" | "refunded";

export type Profile = { id: string; email: string; full_name: string; phone: string | null; role: Role };

export type Category = { id: string; name: string; slug: string; position: number; is_active: boolean };
export type ProductColor = { name: string; hex: string; images: string[] };
export type ProductCard = {
  id: string; slug: string; name: string; department: Department; category: string | null;
  price: number; compare_at_price: number | null; is_new: boolean; in_stock: boolean;
  colors: ProductColor[]; variants: { id: string; color: string; size: string; stock: number; price: number | null }[];
};
export type Variant = { id: string; color: string; color_hex: string; size: string; price: number | null; stock: number };
export type ProductImage = { url: string; alt: string; color: string | null };
export type Product = {
  id: string; slug: string; name: string; description: string; department: Department;
  fabric: string; fit: string; care: string; price: number; compare_at_price: number | null;
  category: { name: string; slug: string } | null; images: ProductImage[]; variants: Variant[];
};
export type Facets = { colors: { name: string; hex: string }[]; sizes: string[]; min: number | null; max: number | null };

export type Settings = {
  announcement: string; support_phone: string; support_email: string; address: string;
  shipping_inside: number; shipping_outside: number; free_shipping_over: number | null;
  low_stock_at: number; cod_enabled: boolean; online_enabled: boolean;
};

export type CartLine = {
  variantId: string; slug: string; name: string; color: string; size: string;
  price: number; image: string | null; quantity: number; max: number;
};
export type QuoteLine = {
  variant_id: string; name: string; slug: string; color: string; size: string;
  unit_price: number; quantity: number; available: number; image_url: string | null;
};
export type Quote = {
  lines: QuoteLine[]; subtotal: number; discount: number; shipping_fee: number; total: number;
  coupon_code: string | null; coupon_error: string | null;
};

export type OrderItem = {
  id: string; name: string; sku: string; color: string; size: string; image_url: string | null;
  unit_price: number; quantity: number;
};
/** What a customer may see of an order. Internal notes and flags are left out on purpose. */
export type CustomerOrder = {
  id: string; number: string; name: string; phone: string; email: string | null;
  division: string; district: string; area: string; address: string; note: string;
  status: OrderStatus; payment_method: PaymentMethod; payment_status: PaymentState;
  subtotal: number; discount: number; shipping_fee: number; total: number; coupon_code: string | null;
  courier: string | null; tracking_code: string | null; created_at: string; items: OrderItem[];
};
export type Address = {
  id: string; label: string; name: string; phone: string; division: string; district: string;
  area: string; address: string; is_default: boolean;
};
export type Coupon = {
  id: string; code: string; kind: "percent" | "fixed"; value: number; min_subtotal: number;
  max_discount: number | null; usage_limit: number | null; per_customer: number | null;
  used_count: number; starts_at: string | null; ends_at: string | null; is_active: boolean;
};

export type FormState = { ok?: string; error?: string; fields?: Record<string, string> };
