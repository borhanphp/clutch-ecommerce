import { settle } from "@/lib/orders";

// Server-to-server notification. A non-200 asks SSLCommerz to try again.
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const tranId = form?.get("tran_id"), valId = form?.get("val_id");
  if (typeof tranId !== "string" || typeof valId !== "string" || !tranId || !valId) {
    return new Response("Ignored"); // failed and cancelled attempts carry no val_id
  }
  try {
    return new Response(await settle(tranId, valId));
  } catch (e) {
    console.error("SSLCommerz IPN", e);
    return new Response("Try again", { status: 500 });
  }
}
