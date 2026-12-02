"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { getUser } from "../auth";
import { isConfigured } from "../env";
import { beginPayment, getOrderByToken, sweepExpired, trackOrder, type Tracking } from "../orders";
import { gatewayReady } from "../sslcommerz";
import { serviceClient, userClient } from "../supabase/server";
import { normalizePhone } from "../bd";
import { cartItems, checkoutSchema, fieldErrors } from "../validation";
import type { FormState, Quote } from "../types";

const preview = "This is a preview. Connect Supabase to take orders.";

export async function quoteCart(items: unknown, district: string, coupon: string): Promise<{ quote?: Quote; error?: string }> {
  if (!isConfigured) return { error: preview };
  const parsed = cartItems.safeParse(items);
  if (!parsed.success) return { error: "Some items in your bag are out of date. Remove them and try again." };
  const { data, error } = await serviceClient().rpc("quote_order", {
    p_items: parsed.data, p_district: String(district).slice(0, 60), p_coupon: String(coupon).slice(0, 30) || null,
  });
  if (error) {
    console.error("quote_order", error);
    return { error: "We couldn't work out your total. Check your connection and try again." };
  }
  return { quote: data };
}

export type CheckoutResult = { redirect?: string; error?: string; fields?: Record<string, string>; requote?: boolean };

export async function placeOrder(input: unknown): Promise<CheckoutResult> {
  if (!isConfigured) return { error: preview };
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { error: "Check the highlighted details.", fields: fieldErrors(parsed.error) };
  const order = parsed.data;
  if (order.payment_method === "sslcommerz" && !gatewayReady) return { error: "Online payment isn't available right now. Choose cash on delivery." };

  const user = await getUser();
  const { data, error } = await serviceClient().rpc("place_order", { p: { ...order, user_id: user?.id ?? null } });
  if (error) return explain(error);

  updateTag("catalog"); // sold stock should show straight away
  after(async () => { await sweepExpired().catch((e) => console.error("sweep", e)); });

  const path = `/order/${data.number}?t=${data.access_token}`;
  if (order.payment_method === "sslcommerz") {
    try {
      const full = await getOrderByToken(data.number, data.access_token);
      if (full) return { redirect: await beginPayment(full) };
    } catch (e) {
      console.error("payment session", e); // the order exists; its page offers another try
      return { redirect: `${path}&from=payment` };
    }
  }
  return { redirect: path };
}

function explain(error: { message: string; details?: string | null }): CheckoutResult {
  switch (error.message) {
    case "OUT_OF_STOCK": {
      let item: { name?: string; color?: string; size?: string; available?: number } = {};
      try { item = JSON.parse(error.details ?? "{}"); } catch { /* keep the general wording */ }
      const what = item.name ? `${item.name} (${item.color}, ${item.size})` : "An item in your bag";
      return { requote: true, error: item.available ? `${what} has only ${item.available} left. Change the quantity in your bag.` : `${what} just sold out. Remove it from your bag to continue.` };
    }
    case "ITEM_UNAVAILABLE": return { requote: true, error: "Something in your bag is no longer on sale. Remove it to continue." };
    case "PRICE_CHANGED": return { requote: true, error: "The total changed since you opened this page. Check the new total and place the order again." };
    case "COUPON": return { requote: true, error: error.details ?? "That code can't be used." };
    case "TOO_MANY_PENDING": return { error: "There are already three orders waiting for confirmation on this phone number. We'll call you about those first." };
    case "PAYMENT_METHOD_OFF": return { error: "That payment method isn't available right now. Choose the other one." };
    case "EMPTY_CART": return { error: "Your bag is empty." };
    default:
      console.error("place_order", error);
      return { error: "Your order wasn't placed. Nothing has been charged. Please try again." };
  }
}

/** Another try at paying for an order that's still waiting. The token proves it's theirs. */
export async function retryPayment(number: string, token: string): Promise<{ redirect?: string; error?: string }> {
  if (!isConfigured || !gatewayReady) return { error: "Online payment isn't available right now." };
  const order = await getOrderByToken(String(number), String(token));
  if (!order) return { error: "We couldn't find that order." };
  try {
    return { redirect: await beginPayment(order) };
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_PAYABLE") return { error: "This order can't be paid any more. Refresh the page to see where it stands." };
    console.error("retryPayment", e);
    return { error: "The payment page couldn't be opened. Please try again." };
  }
}

export async function cancelMyOrder(id: string): Promise<FormState> {
  if (!isConfigured) return { error: preview };
  const { error } = await (await userClient()).rpc("cancel_my_order", { p_order: id });
  if (error) return { error: error.details || "This order couldn't be cancelled. Please contact us." };
  updateTag("catalog");
  return { ok: "Your order is cancelled." };
}

export async function track(_: { order?: Tracking; error?: string }, form: FormData): Promise<{ order?: Tracking; error?: string }> {
  if (!isConfigured) return { error: preview };
  const number = String(form.get("number") ?? "").trim().toUpperCase();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!/^CL-[0-9A-F]{8}$/.test(number)) return { error: "Order numbers look like CL-1A2B3C4D." };
  if (!phone) return { error: "Enter the mobile number you ordered with." };
  const order = await trackOrder(number, phone);
  return order ? { order } : { error: "No order matches that number and phone. Check both and try again." };
}
