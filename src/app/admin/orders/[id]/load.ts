import "server-only";
import { userClient } from "@/lib/supabase/server";
import type { CustomerOrder } from "@/lib/types";

export type AdminOrder = CustomerOrder & {
  attention: string | null;
  events: { id: number; message: string; created_at: string; actor: { full_name: string } | null }[];
  payments: { id: string; tran_id: string; amount: number; status: string; created_at: string }[];
};

export async function loadOrder(id: string): Promise<AdminOrder | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await (await userClient()).from("orders")
    .select(`id, number, name, phone, email, division, district, area, address, note, status, payment_method, payment_status,
      subtotal, discount, shipping_fee, total, coupon_code, courier, tracking_code, attention, created_at,
      items:order_items (id, name, sku, color, size, image_url, unit_price, quantity),
      events:order_events (id, message, created_at, actor:profiles (full_name)),
      payments (id, tran_id, amount, status, created_at)`)
    .eq("id", id).order("id", { referencedTable: "events", ascending: false })
    .order("created_at", { referencedTable: "payments", ascending: false }).maybeSingle();
  if (error) throw new Error(error.message);
  return data as unknown as AdminOrder | null;
}
