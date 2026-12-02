import Link from "next/link";
import { Bars, SalesChart, type Day } from "./charts";
import { count, taka } from "@/lib/format";

export type Stats = {
  from: string; to: string; sales: number; sales_prev: number; orders: number; orders_prev: number; customers: number; customers_prev: number;
  daily: Day[]; top: { product_id: string | null; name: string; units: number; sales: number }[]; categories: { name: string; sales: number }[];
  queue: { to_confirm: number; to_pack: number; in_transit: number; attention: number; low_stock: number };
};

function Tile({ label, value, now, before, days }: { label: string; value: string; now: number; before: number; days: number }) {
  const pct = before ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="card p-5">
      <p className="text-soft">{label}</p>
      <p className="mt-1 text-[2rem] leading-tight font-semibold">{value}</p>
      <p className="mt-1 text-[0.9375rem]">
        {pct == null ? <span className="text-soft">Nothing to compare yet</span>
          : <><span className={`font-medium ${pct > 0 ? "text-good" : pct < 0 ? "text-bad" : ""}`}>{pct > 0 ? "▲ " : pct < 0 ? "▼ " : ""}{Math.abs(pct)}%</span> <span className="text-soft">vs the {days} days before</span></>}
      </p>
    </div>
  );
}

export function Overview({ stats: s, days }: { stats: Stats; days: number }) {
  const queue = [
    { n: s.queue.attention, label: "need attention", href: "/admin/orders?view=attention", hot: true },
    { n: s.queue.to_confirm, label: "to confirm", href: "/admin/orders?view=confirm" },
    { n: s.queue.to_pack, label: "to pack", href: "/admin/orders?view=pack" },
    { n: s.queue.in_transit, label: "with the courier", href: "/admin/orders?view=shipped" },
    { n: s.queue.low_stock, label: "sizes low or out", href: "/admin/inventory?view=low" },
  ];
  const aov = s.orders ? Math.round(s.sales / s.orders) : 0, aovPrev = s.orders_prev ? Math.round(s.sales_prev / s.orders_prev) : 0;
  return (
    <div className="flex flex-col gap-6">
      <ul className="card grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5" aria-label="Waiting for you">
        {queue.map((q) => (
          <li key={q.label} className="-mr-px -mb-px border-r border-b border-line">
            <Link href={q.href} className={`flex h-full items-baseline gap-2 px-5 py-4 hover:bg-mist ${q.hot && q.n ? "bg-marigold/30" : ""}`}>
              <span className="text-2xl font-semibold">{count(q.n)}</span><span>{q.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Sales" value={taka(s.sales)} now={s.sales} before={s.sales_prev} days={days} />
        <Tile label="Orders" value={count(s.orders)} now={s.orders} before={s.orders_prev} days={days} />
        <Tile label="Average order" value={taka(aov)} now={aov} before={aovPrev} days={days} />
        <Tile label="Customers" value={count(s.customers)} now={s.customers} before={s.customers_prev} days={days} />
      </div>
      <section className="card p-5" aria-labelledby="c-sales">
        <h2 id="c-sales" className="text-xl">Sales per day</h2>
        <p className="mb-3 text-[0.9375rem] text-soft">Goods after discounts, before delivery. Cancelled, returned and unpaid online orders are left out.</p>
        <SalesChart days={s.daily} />
      </section>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-5" aria-labelledby="c-top">
          <h2 id="c-top" className="mb-2 text-xl">Best sellers</h2>
          {s.top.length ? (
            <table className="table">
              <thead><tr><th scope="col" className="pl-0!">Product</th><th scope="col" className="num">Sold</th><th scope="col" className="num pr-0!">Sales</th></tr></thead>
              <tbody>{s.top.map((t) => (
                <tr key={t.product_id ?? t.name}><td className="pl-0!">{t.product_id ? <Link className="hover:underline" href={`/admin/products/${t.product_id}`}>{t.name}</Link> : t.name}</td><td className="num">{count(t.units)}</td><td className="num pr-0!">{taka(t.sales)}</td></tr>
              ))}</tbody>
            </table>
          ) : <p className="text-soft">No sales in this period yet.</p>}
        </section>
        <section className="card p-5" aria-labelledby="c-cat">
          <h2 id="c-cat" className="mb-4 text-xl">Sales by category</h2>
          {s.categories.length ? <Bars rows={s.categories} /> : <p className="text-soft">No sales in this period yet.</p>}
        </section>
      </div>
    </div>
  );
}
