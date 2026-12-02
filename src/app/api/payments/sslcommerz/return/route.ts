import { orderForTransaction, settle } from "@/lib/orders";
import { site } from "@/lib/site";

// Where SSLCommerz posts the customer's browser back to. What they see next is
// decided by the order itself, not by the fields in this form.
export async function POST(request: Request) {
  const to = (path: string) => new Response(null, { status: 303, headers: { Location: site.url + path } });
  const form = await request.formData().catch(() => null);
  const tranId = form?.get("tran_id"), valId = form?.get("val_id");
  if (typeof tranId !== "string" || !tranId) return to("/");

  try {
    if (typeof valId === "string" && valId) await settle(tranId, valId);
  } catch (e) {
    console.error("SSLCommerz return", e); // the IPN or the sweep will settle it
  }
  const order = await orderForTransaction(tranId).catch(() => null);
  return to(order ? `/order/${order.number}?t=${order.access_token}&from=payment` : "/");
}
