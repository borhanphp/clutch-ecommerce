import "server-only";
import { serviceClient } from "./supabase/server";
import { createSession, gatewayReady, isPaid, lookup, validate, type Report } from "./sslcommerz";
import type { CustomerOrder } from "./types";

// Runs with the service key, so every function here checks the caller's right to
// the order itself and returns only the columns a customer should see.
const customerColumns = `id, number, name, phone, email, division, district, area, address, note, status,
  payment_method, payment_status, subtotal, discount, shipping_fee, total, coupon_code, courier,
  tracking_code, created_at, items:order_items (id, name, sku, color, size, image_url, unit_price, quantity)`;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** For the person holding the order's private link. */
export async function getOrderByToken(number: string, token: string): Promise<CustomerOrder | null> {
  if (!uuid.test(token)) return null;
  const { data, error } = await serviceClient().from("orders").select(customerColumns)
    .eq("number", number).eq("access_token", token).maybeSingle();
  if (error) throw new Error(error.message);
  return data as unknown as CustomerOrder | null;
}

/** For a signed-in customer. userId must come from a verified session. */
export async function getUserOrder(number: string, userId: string): Promise<CustomerOrder | null> {
  const { data, error } = await serviceClient().from("orders").select(customerColumns)
    .eq("number", number).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data as unknown as CustomerOrder | null;
}

export async function listUserOrders(userId: string): Promise<CustomerOrder[]> {
  const { data, error } = await serviceClient().from("orders").select(customerColumns)
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error(error.message);
  return data as unknown as CustomerOrder[];
}

export type Tracking = Pick<CustomerOrder,
  "number" | "status" | "payment_method" | "payment_status" | "courier" | "tracking_code" | "created_at">;

/** Order number and phone together show progress only: no name, address or items. */
export async function trackOrder(number: string, phone: string): Promise<Tracking | null> {
  const { data, error } = await serviceClient().from("orders")
    .select("number, status, payment_method, payment_status, courier, tracking_code, created_at")
    .eq("number", number).eq("phone", phone).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

// ------------------------------------------------------------------ payments
export async function beginPayment(order: CustomerOrder): Promise<string> {
  const { data, error } = await serviceClient().rpc("start_payment", { p_order: order.id });
  if (error) throw new Error(error.message);
  return createSession({
    tran_id: data.tran_id, amount: data.amount, name: order.name, phone: order.phone, email: order.email,
    address: `${order.address}, ${order.area}`, district: order.district, number: order.number,
    itemCount: order.items.reduce((n, i) => n + i.quantity, 0),
  });
}

async function record(tranId: string, r: Report) {
  const { data, error } = await serviceClient().rpc("record_payment", {
    p_tran_id: tranId, p_val_id: r.val_id ?? "", p_amount: r.currency_amount ?? "0",
    p_currency: r.currency_type ?? "", p_risky: r.risk_level === "1", p_raw: r,
  });
  if (error) throw new Error(error.message);
  return data as "paid" | "mismatch" | "duplicate" | "late" | "unknown";
}

/** Confirms a payment with SSLCommerz, then records it. Used by both the IPN and the browser return. */
export async function settle(tranId: string, valId: string) {
  const r = await validate(valId);
  // A genuine val_id from someone's cheaper transaction must not settle this one.
  if (!isPaid(r) || r.tran_id !== tranId) return "unpaid" as const;
  return record(tranId, r);
}

export async function orderForTransaction(tranId: string) {
  const { data, error } = await serviceClient().from("payments")
    .select("order:orders (number, access_token)").eq("tran_id", tranId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.order ?? null) as unknown as { number: string; access_token: string } | null;
}

/**
 * Releases stock held by online orders nobody paid for. Asks the gateway first,
 * in case the customer paid but neither notification reached us.
 */
export async function sweepExpired() {
  const db = serviceClient();
  const { data, error } = await db.from("orders")
    .select("id, payments (tran_id, status)")
    .eq("status", "pending").eq("payment_status", "unpaid")
    .lt("payment_expires_at", new Date().toISOString())
    .order("payment_expires_at").limit(25);
  if (error) throw new Error(error.message);

  const result = { expired: 0, recovered: 0, skipped: 0 };
  for (const order of data) {
    try {
      let settled = false, waiting = false;
      for (const p of order.payments) {
        // A mismatch is already flagged for a person; leave its stock alone.
        if (p.status === "mismatch") waiting = true;
        if (p.status !== "started" || !gatewayReady) continue;
        const reports = await lookup(p.tran_id);
        const paid = reports.find(isPaid);
        if (paid) { await record(p.tran_id, paid); settled = true; }
        else if (reports.some((r) => r.status === "PENDING")) waiting = true;
      }
      if (settled) result.recovered++;
      else if (waiting) result.skipped++;
      else {
        const { data: done, error: e } = await db.rpc("expire_order", { p_order: order.id });
        if (e) throw new Error(e.message);
        if (done) result.expired++;
      }
    } catch (e) {
      // Can't reach the gateway: keep the stock held and try again next time.
      console.error("sweepExpired", order.id, e);
      result.skipped++;
    }
  }
  return result;
}
