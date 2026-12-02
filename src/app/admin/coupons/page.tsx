import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { Empty, PageHead } from "@/components/admin/page-head";
import { deleteCoupon, saveCoupon, toggleCoupon } from "@/lib/actions/admin";
import { requireStaff } from "@/lib/auth";
import { dateTime, taka } from "@/lib/format";
import { userClient } from "@/lib/supabase/server";
import type { Coupon } from "@/lib/types";

export const metadata: Metadata = { title: "Discount codes" };

export default async function Page() {
  const user = await requireStaff();
  const { data, error } = await (await userClient()).from("coupons")
    .select("id, code, kind, value, min_subtotal, max_discount, usage_limit, per_customer, used_count, starts_at, ends_at, is_active").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const coupons = data as Coupon[], admin = user.role === "admin";
  const terms = (c: Coupon) => [
    c.min_subtotal && `orders from ${taka(c.min_subtotal)}`, c.max_discount && `up to ${taka(c.max_discount)} off`,
    c.per_customer && `${c.per_customer} per customer`, c.starts_at && `from ${dateTime(c.starts_at)}`, c.ends_at && `until ${dateTime(c.ends_at)}`,
  ].filter(Boolean).join(", ");
  return (
    <>
      <PageHead title="Discount codes" />
      {!coupons.length ? <Empty>No codes yet.</Empty> : (
        <div className="card overflow-x-auto"><table className="table">
          <thead><tr><th scope="col">Code</th><th scope="col">Discount</th><th scope="col">Terms</th><th scope="col" className="num">Used</th><th scope="col">Status</th>{admin && <th scope="col"><span className="sr-only">Actions</span></th>}</tr></thead>
          <tbody>{coupons.map((c) => (
            <tr key={c.id}>
              <td className="font-semibold">{c.code}</td><td>{c.kind === "percent" ? `${c.value}%` : taka(c.value)}</td><td>{terms(c) || "No conditions"}</td>
              <td className="num">{c.used_count}{c.usage_limit && ` of ${c.usage_limit}`}</td><td>{c.is_active ? "On" : "Off"}</td>
              {admin && <td><div className="flex justify-end gap-2">
                <ActionForm action={toggleCoupon}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="active" value={c.is_active ? "0" : "1"} /><button className="btn btn-line btn-sm">{c.is_active ? "Turn off" : "Turn on"}</button></ActionForm>
                <ActionForm action={deleteCoupon} confirm={`Delete ${c.code}? Past orders keep their discount.`}><input type="hidden" name="id" value={c.id} /><button className="btn btn-bad btn-sm">Delete</button></ActionForm>
              </div></td>}
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {admin && (
        <section className="card mt-6 p-5" aria-labelledby="new-code">
          <h2 id="new-code" className="mb-4 text-xl">New code</h2>
          <ActionForm key={coupons.length} action={saveCoupon} className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label>Code<input name="code" required maxLength={30} className="input mt-1 uppercase" placeholder="EID20" /></label>
            <label>Type<select name="kind" className="input mt-1"><option value="percent">Percent off</option><option value="fixed">Taka off</option></select></label>
            <label>Amount<input name="value" type="number" required min={1} className="input mt-1" /></label>
            <label>Smallest order (৳)<input name="min_subtotal" type="number" min={0} className="input mt-1" placeholder="Any" /></label>
            <label>Most it takes off (৳)<input name="max_discount" type="number" min={1} className="input mt-1" placeholder="No limit" /></label>
            <label>Total uses<input name="usage_limit" type="number" min={1} className="input mt-1" placeholder="No limit" /></label>
            <label>Uses per customer<input name="per_customer" type="number" min={1} className="input mt-1" placeholder="No limit" /></label>
            <span className="hidden lg:block" />
            <label>Starts<input name="starts_at" type="datetime-local" className="input mt-1" /></label>
            <label>Ends<input name="ends_at" type="datetime-local" className="input mt-1" /></label>
            <button className="btn">Create code</button>
          </ActionForm>
        </section>
      )}
    </>
  );
}
