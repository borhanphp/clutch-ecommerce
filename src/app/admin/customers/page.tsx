import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Pager, Search } from "@/components/admin/page-head";
import { requireStaff } from "@/lib/auth";
import { normalizePhone } from "@/lib/bd";
import { count, date, taka } from "@/lib/format";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Customers" };
const SIZE = 30;
type Row = { phone: string; name: string; email: string | null; district: string; registered: boolean; orders: number; failed: number; spent: number; last_order: string };

export default async function Page({ searchParams }: PageProps<"/admin/customers">) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const { data, error } = await (await userClient()).rpc("list_customers", { p_query: normalizePhone(q) ?? (q || null), p_limit: SIZE, p_offset: (page - 1) * SIZE });
  if (error) throw new Error(error.message);
  const { items, total } = data as { items: Row[]; total: number };
  return (
    <>
      <PageHead title="Customers" note="One row per phone number, guests included" />
      <Search action="/admin/customers" value={q} placeholder="Name, phone or email" />
      {!items.length ? <Empty>{q ? "No customers match that search." : "Customers appear here after their first order."}</Empty> : (
        <div className="card overflow-x-auto"><table className="table">
          <thead><tr><th scope="col">Customer</th><th scope="col">District</th><th scope="col">Last order</th><th scope="col" className="num">Orders</th><th scope="col" className="num">Cancelled or returned</th><th scope="col" className="num">Spent</th></tr></thead>
          <tbody>{items.map((c) => (
            <tr key={c.phone} className="hover:bg-mist">
              <td><Link className="link font-semibold" href={`/admin/orders?q=${c.phone}`}>{c.name}</Link><span className="block text-soft">{c.phone}{c.email && `, ${c.email}`}{!c.registered && ", guest"}</span></td>
              <td>{c.district}</td><td className="whitespace-nowrap">{date(c.last_order)}</td><td className="num">{count(c.orders)}</td>
              <td className={`num ${c.failed >= 2 && c.failed * 2 >= c.orders ? "font-semibold text-bad" : ""}`}>{count(c.failed)}</td><td className="num">{taka(c.spent)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <Pager page={page} total={total} size={SIZE} href={(p) => `/admin/customers?${new URLSearchParams({ ...(q && { q }), page: String(p) })}`} />
    </>
  );
}
