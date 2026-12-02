import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Pager, Search, Tabs } from "@/components/admin/page-head";
import { paymentText, StatusTag } from "@/components/order-status";
import { requireStaff } from "@/lib/auth";
import { normalizePhone } from "@/lib/bd";
import { dateTime, taka } from "@/lib/format";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Orders" };
const SIZE = 30;
const views = [["all", "All"], ["confirm", "To confirm"], ["pack", "To pack"], ["shipped", "With courier"], ["delivered", "Delivered"], ["unpaid", "Awaiting payment"], ["closed", "Cancelled or returned"], ["attention", "Needs attention"]];

export default async function Page({ searchParams }: PageProps<"/admin/orders">) {
  await requireStaff();
  const sp = await searchParams;
  const view = views.some(([v]) => v === sp.view) ? String(sp.view) : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  let query = (await userClient()).from("orders")
    .select("id, number, name, phone, district, status, payment_method, payment_status, total, attention, created_at", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  if (view === "confirm") query = query.eq("status", "pending").or("payment_method.eq.cod,payment_status.eq.paid");
  if (view === "pack") query = query.in("status", ["confirmed", "processing"]);
  if (view === "shipped") query = query.eq("status", "shipped");
  if (view === "delivered") query = query.eq("status", "delivered");
  if (view === "unpaid") query = query.eq("status", "pending").eq("payment_method", "sslcommerz").eq("payment_status", "unpaid");
  if (view === "closed") query = query.in("status", ["cancelled", "returned"]);
  if (view === "attention") query = query.not("attention", "is", null);
  if (q) {
    const phone = normalizePhone(q);
    // Wildcards and separators would change the filter, so only plain characters get through.
    const plain = q.replace(/[^\p{L}\p{N}\p{M} -]/gu, "");
    if (phone) query = query.eq("phone", phone);
    else if (plain) query = query.or(`number.ilike.*${plain}*,name.ilike.*${plain}*,phone.ilike.*${plain}*`);
  }
  const { data, count, error } = await query;
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const orders = data ?? [];
  const href = (p: number) => `/admin/orders?${new URLSearchParams({ view, ...(q && { q }), page: String(p) })}`;

  return (
    <>
      <PageHead title="Orders" />
      <Tabs items={views.map(([v, label]) => ({ href: `/admin/orders?view=${v}`, label, on: v === view }))} />
      <Search action="/admin/orders" value={q} placeholder="Order number, name or phone" keep={{ view }} />
      {!orders.length ? <Empty>{q ? "No orders match that search." : "No orders here."}</Empty> : (
        <div className="card overflow-x-auto"><table className="table">
          <thead><tr><th scope="col">Order</th><th scope="col">Placed</th><th scope="col">Customer</th><th scope="col">Status</th><th scope="col">Payment</th><th scope="col" className="num">Total</th></tr></thead>
          <tbody>{orders.map((o) => (
            <tr key={o.id} className="hover:bg-mist">
              <td className="whitespace-nowrap"><Link href={`/admin/orders/${o.id}`} className="link font-semibold">{o.number}</Link></td>
              <td className="whitespace-nowrap">{dateTime(o.created_at)}</td>
              <td>{o.name}<span className="block text-soft">{o.phone}, {o.district}</span></td>
              <td><StatusTag status={o.status} />{o.attention && <span className="mt-1 block max-w-64 text-sm text-bad">{o.attention}</span>}</td>
              <td className="whitespace-nowrap">{paymentText(o.payment_method, o.payment_status)}</td>
              <td className="num">{taka(o.total)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <Pager page={page} total={count ?? 0} size={SIZE} href={href} />
    </>
  );
}
