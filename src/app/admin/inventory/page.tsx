import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Empty, PageHead, Pager, Search, Tabs } from "@/components/admin/page-head";
import { adjustStock } from "@/lib/actions/admin";
import { requireStaff } from "@/lib/auth";
import { getSettings } from "@/lib/catalog";
import { dateTime } from "@/lib/format";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inventory" };
const SIZE = 40;
type Row = { id: string; sku: string; color: string; color_hex: string; size: string; stock: number; product: { id: string; name: string } };
type Move = { id: number; delta: number; reason: string; created_at: string; order: { id: string; number: string } | null; actor: { full_name: string } | null; variant: { sku: string } | null };

export default async function Page({ searchParams }: PageProps<"/admin/inventory">) {
  await requireStaff();
  const sp = await searchParams;
  const view = sp.view === "low" || sp.view === "history" ? sp.view : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const { low_stock_at } = await getSettings();
  const supabase = await userClient();
  const tabs = <Tabs items={[["all", "All"], ["low", `Low (${low_stock_at} or fewer)`], ["history", "History"]].map(([v, label]) => ({ href: `/admin/inventory?view=${v}`, label, on: v === view }))} />;
  const href = (p: number) => `/admin/inventory?${new URLSearchParams({ view, ...(q && { q }), page: String(p) })}`;

  if (view === "history") {
    const { data, count, error } = await supabase.from("stock_movements")
      .select("id, delta, reason, created_at, order:orders (id, number), actor:profiles (full_name), variant:product_variants (sku)", { count: "exact" })
      .order("id", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
    if (error && error.code !== "PGRST103") throw new Error(error.message);
    const moves = (data ?? []) as unknown as Move[];
    return (
      <>
        <PageHead title="Inventory" />{tabs}
        {!moves.length ? <Empty>No stock changes yet.</Empty> : (
          <div className="card overflow-x-auto"><table className="table">
            <thead><tr><th scope="col">When</th><th scope="col">SKU</th><th scope="col">Reason</th><th scope="col">By</th><th scope="col" className="num">Change</th></tr></thead>
            <tbody>{moves.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{dateTime(m.created_at)}</td><td>{m.variant?.sku}</td><td>{m.reason}{m.order && <> (<Link className="link" href={`/admin/orders/${m.order.id}`}>{m.order.number}</Link>)</>}</td><td>{m.actor?.full_name}</td><td className="num">{m.delta > 0 ? `+${m.delta}` : `−${-m.delta}`}</td></tr>)}</tbody>
          </table></div>
        )}
        <Pager page={page} total={count ?? 0} size={SIZE} href={href} />
      </>
    );
  }

  let query = supabase.from("product_variants")
    .select("id, sku, color, color_hex, size, stock, product:products!inner (id, name, status)", { count: "exact" })
    .neq("product.status", "archived").order("stock").order("sku").range((page - 1) * SIZE, page * SIZE - 1);
  if (view === "low") query = query.lte("stock", low_stock_at).eq("product.status", "active");
  if (q) query = query.ilike("sku", `%${q.replace(/[%_\\]/g, "\\$&")}%`);
  const { data, count, error } = await query;
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHead title="Inventory" note="Lowest stock first" />{tabs}
      <Search action="/admin/inventory" value={q} placeholder="SKU" keep={{ view }} />
      {!rows.length ? <Empty>{q ? "No SKU matches that search." : view === "low" ? "Nothing is running low." : "Add a product to start tracking stock."}</Empty> : (
        <div className="card overflow-x-auto"><table className="table">
          <thead><tr><th scope="col">Product</th><th scope="col">SKU</th><th scope="col" className="num">Stock</th><th scope="col">Change by</th></tr></thead>
          <tbody>{rows.map((v) => (
            <tr key={v.id}>
              <td><Link href={`/admin/products/${v.product.id}`} className="hover:underline">{v.product.name}</Link><span className="flex items-center gap-1.5 text-soft"><span className="size-3 border border-ink/20" style={{ background: v.color_hex }} />{v.color}, {v.size}</span></td>
              <td className="whitespace-nowrap">{v.sku}</td>
              <td className={`num text-lg ${v.stock === 0 ? "font-semibold text-bad" : v.stock <= low_stock_at ? "font-semibold" : ""}`}>{v.stock === 0 ? "Out" : v.stock}</td>
              <td><ActionForm action={adjustStock} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={v.id} />
                <input name="delta" type="number" required aria-label={`Change stock of ${v.sku} by`} placeholder="+10" className="input input-sm w-20" />
                <input name="reason" aria-label="Reason" placeholder="Reason" maxLength={100} list="reasons" className="input input-sm w-40" />
                <button className="btn btn-line btn-sm">Update</button>
              </ActionForm></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <datalist id="reasons"><option>New delivery</option><option>Stock count</option><option>Damaged</option><option>Sample</option></datalist>
      <Pager page={page} total={count ?? 0} size={SIZE} href={href} />
    </>
  );
}
