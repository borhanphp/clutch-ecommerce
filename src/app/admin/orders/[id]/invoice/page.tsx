import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { paymentText } from "@/components/order-status";
import { getSettings } from "@/lib/catalog";
import { date, taka } from "@/lib/format";
import { site } from "@/lib/site";
import { loadOrder } from "../load";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Invoice" };

export default async function Page({ params }: PageProps<"/admin/orders/[id]/invoice">) {
  await requireStaff();
  const [o, s] = await Promise.all([loadOrder((await params).id), getSettings()]);
  if (!o) notFound();
  return (
    <div className="max-w-3xl">
      <PrintButton />
      <div className="flex flex-wrap justify-between gap-6 border-b-2 border-ink pb-5">
        <div><p className="text-3xl font-bold [font-stretch:125%]">{site.name}</p><p className="whitespace-pre-line text-soft">{[s.address, s.support_phone, s.support_email].filter(Boolean).join("\n")}</p></div>
        <div className="text-right"><h1 className="text-2xl">Invoice {o.number}</h1><p>{date(o.created_at)}</p><p>{paymentText(o.payment_method, o.payment_status)}</p></div>
      </div>
      <p className="py-5"><span className="text-soft">Deliver to</span><br /><span className="font-semibold">{o.name}</span>, {o.phone}<br />{o.address}, {o.area}<br />{o.district}, {o.division}{o.note && <><br />Note: {o.note}</>}</p>
      <table className="table border-y border-line">
        <thead><tr><th scope="col">Item</th><th scope="col">SKU</th><th scope="col" className="num">Price</th><th scope="col" className="num">Qty</th><th scope="col" className="num">Total</th></tr></thead>
        <tbody>{o.items.map((i) => <tr key={i.id}><td>{i.name}, {i.color}, {i.size}</td><td>{i.sku}</td><td className="num">{taka(i.unit_price)}</td><td className="num">{i.quantity}</td><td className="num">{taka(i.unit_price * i.quantity)}</td></tr>)}</tbody>
      </table>
      <dl className="mt-4 ml-auto flex max-w-xs flex-col gap-1 px-3">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{taka(o.subtotal)}</dd></div>
        {o.discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{taka(o.discount)}</dd></div>}
        <div className="flex justify-between"><dt>Delivery</dt><dd>{o.shipping_fee ? taka(o.shipping_fee) : "Free"}</dd></div>
        <div className="flex justify-between border-t border-ink pt-1 text-xl font-semibold"><dt>{o.payment_status === "unpaid" && o.payment_method === "cod" ? "To collect" : "Total"}</dt><dd>{taka(o.total)}</dd></div>
      </dl>
    </div>
  );
}
