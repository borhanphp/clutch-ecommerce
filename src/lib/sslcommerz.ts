import "server-only";
import { z } from "zod";
import { site } from "./site";

const base = process.env.SSLCOMMERZ_MODE === "live" ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com";
const storeId = process.env.SSLCOMMERZ_STORE_ID ?? "";
const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD ?? "";

export const gatewayReady = Boolean(storeId && storePassword);

async function call(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`SSLCommerz replied ${res.status}`);
  return res.json();
}

export async function createSession(o: {
  tran_id: string; amount: number; name: string; phone: string; email: string | null;
  address: string; district: string; number: string; itemCount: number;
}): Promise<string> {
  const back = `${site.url}/api/payments/sslcommerz/return`;
  const body = new URLSearchParams({
    store_id: storeId, store_passwd: storePassword,
    total_amount: o.amount.toFixed(2), currency: "BDT", tran_id: o.tran_id,
    success_url: back, fail_url: back, cancel_url: back,
    ipn_url: `${site.url}/api/payments/sslcommerz/ipn`,
    cus_name: o.name, cus_email: o.email || "no-email@example.com", cus_phone: o.phone,
    cus_add1: o.address, cus_city: o.district, cus_country: "Bangladesh",
    shipping_method: "Courier", ship_name: o.name, ship_add1: o.address, ship_city: o.district,
    ship_postcode: "0000", ship_country: "Bangladesh",
    product_name: `Order ${o.number}`, product_category: "Clothing", product_profile: "physical-goods",
    num_of_item: String(o.itemCount),
  });
  const data = z
    .object({ status: z.string(), GatewayPageURL: z.string().optional(), failedreason: z.string().optional() })
    .parse(await call(`${base}/gwprocess/v4/api.php`, { method: "POST", body }));
  if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
    throw new Error(`SSLCommerz session failed: ${data.failedreason || data.status}`);
  }
  return data.GatewayPageURL;
}

const asText = z.union([z.string(), z.number()]).transform(String).optional();
const report = z.looseObject({
  status: z.string(),
  tran_id: z.string().optional(),
  val_id: z.string().optional(),
  currency_type: z.string().optional(),
  currency_amount: asText,
  risk_level: asText,
});
export type Report = z.infer<typeof report>;
export const isPaid = (r: Report) => r.status === "VALID" || r.status === "VALIDATED";

const credentials = () => `store_id=${encodeURIComponent(storeId)}&store_passwd=${encodeURIComponent(storePassword)}&v=1&format=json`;

/** Asks SSLCommerz what happened. The posted form fields are never believed on their own. */
export const validate = async (valId: string) =>
  report.parse(await call(`${base}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&${credentials()}`));

/** Every attempt SSLCommerz has recorded for a transaction, for when neither the return nor the IPN reached us. */
export async function lookup(tranId: string): Promise<Report[]> {
  const data = z
    .object({ APIConnect: z.string(), element: z.array(report).optional() })
    .parse(await call(`${base}/validator/api/merchantTransIDvalidationAPI.php?tran_id=${encodeURIComponent(tranId)}&${credentials()}`));
  if (data.APIConnect !== "DONE") throw new Error(`SSLCommerz lookup: ${data.APIConnect}`);
  return data.element ?? [];
}
