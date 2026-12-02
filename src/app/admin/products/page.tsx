import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Pager, Search, Tabs } from "@/components/admin/page-head";
import { Photo } from "@/components/photo";
import { requireStaff } from "@/lib/auth";
import { count as fmt, departmentLabel, taka } from "@/lib/format";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Products" };
const SIZE = 30;
const views = [["all", "All"], ["active", "On sale"], ["draft", "Drafts"], ["archived", "Archived"]];
type Row = { id: string; name: string; slug: string; department: string; price: number; status: string; is_featured: boolean; category: { name: string } | null; images: { url: string }[]; variants: { stock: number }[] };

export default async function Page({ searchParams }: PageProps<"/admin/products">) {
  await requireStaff();
  const sp = await searchParams;
  const view = views.some(([v]) => v === sp.view) ? String(sp.view) : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  let query = (await userClient()).from("products")
    .select("id, name, slug, department, price, status, is_featured, category:categories (name), images:product_images (url), variants:product_variants (stock)", { count: "exact" })
    .order("created_at", { ascending: false }).order("position", { referencedTable: "images" }).limit(1, { referencedTable: "images" })
    .range((page - 1) * SIZE, page * SIZE - 1);
  if (view !== "all") query = query.eq("status", view);
  if (q) query = query.ilike("name", `%${q.replace(/[%_\\]/g, "\\$&")}%`);
  const { data, count, error } = await query;
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHead title="Products"><Link href="/admin/products/new" className="btn btn-sm">Add product</Link></PageHead>
      <Tabs items={views.map(([v, label]) => ({ href: `/admin/products?view=${v}`, label, on: v === view }))} />
      <Search action="/admin/products" value={q} placeholder="Product name" keep={{ view }} />
      {!rows.length ? <Empty>{q ? "No products match that search." : "No products here yet."}</Empty> : (
        <div className="card overflow-x-auto"><table className="table">
          <thead><tr><th scope="col" colSpan={2}>Product</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col" className="num">In stock</th><th scope="col" className="num">Price</th></tr></thead>
          <tbody>{rows.map((p) => {
            const stock = p.variants.reduce((n, v) => n + v.stock, 0);
            return (
              <tr key={p.id} className="hover:bg-mist">
                <td className="w-16"><Photo src={p.images[0]?.url ?? null} alt="" sizes="3rem" className="w-12" /></td>
                <td><Link href={`/admin/products/${p.id}`} className="link font-semibold">{p.name}</Link><span className="block text-soft">{departmentLabel[p.department]}{p.is_featured && ", featured"}</span></td>
                <td>{p.category?.name ?? <span className="text-soft">None</span>}</td>
                <td>{p.status === "active" ? "On sale" : p.status === "draft" ? "Draft" : "Archived"}</td>
                <td className={`num ${stock === 0 ? "text-bad" : ""}`}>{fmt(stock)}</td><td className="num">{taka(p.price)}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      <Pager page={page} total={count ?? 0} size={SIZE} href={(p) => `/admin/products?${new URLSearchParams({ view, ...(q && { q }), page: String(p) })}`} />
    </>
  );
}
