import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { PageHead } from "@/components/admin/page-head";
import { paymentText, StatusTag } from "@/components/order-status";
import { Photo } from "@/components/photo";
import { markRefunded, resolveAttention } from "@/lib/actions/admin";
import { requireStaff } from "@/lib/auth";
import { dateTime, taka } from "@/lib/format";
import { loadOrder } from "./load";
import { StatusForm } from "./status-form";

export const metadata: Metadata = { title: "Order" };

export default async function Page({ params }: PageProps<"/admin/orders/[id]">) {
  await requireStaff();
  const o = await loadOrder((await params).id);
  if (!o) notFound();
  const refundable = o.payment_status === "paid" && (o.status === "cancelled" || o.status === "returned");
  return (
    <>
      <PageHead title={`Order ${o.number}`} note={<span className="flex flex-wrap items-center gap-2"><StatusTag status={o.status} /> {paymentText(o.payment_method, o.payment_status)}, placed {dateTime(o.created_at)}</span>}>
        <Link href={`/admin/orders/${o.id}/invoice`} className="btn btn-line btn-sm">Invoice</Link>
      </PageHead>
      {o.attention && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 border-l-4 border-marigold bg-marigold/20 px-5 py-4">
          <p className="font-medium">{o.attention}</p>
          <ActionForm action={resolveAttention}><input type="hidden" name="id" value={o.id} /><button className="btn btn-line btn-sm">Mark resolved</button></ActionForm>
        </div>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="card overflow-x-auto" aria-label="Items">
            <table className="table">
              <thead><tr><th scope="col" colSpan={2}>Item</th><th scope="col">SKU</th><th scope="col" className="num">Price</th><th scope="col" className="num">Qty</th><th scope="col" className="num">Total</th></tr></thead>
              <tbody>{o.items.map((i) => (
                <tr key={i.id}>
                  <td className="w-16"><Photo src={i.image_url} alt="" sizes="3rem" className="w-12" /></td>
                  <td>{i.name}<span className="block text-soft">{i.color}, {i.size}</span></td><td>{i.sku}</td>
                  <td className="num">{taka(i.unit_price)}</td><td className="num">{i.quantity}</td><td className="num">{taka(i.unit_price * i.quantity)}</td>
                </tr>
              ))}</tbody>
            </table>
            <dl className="ml-auto flex max-w-xs flex-col gap-1 border-t border-line p-3">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{taka(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between"><dt>Discount ({o.coupon_code})</dt><dd>−{taka(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt>Delivery</dt><dd>{o.shipping_fee ? taka(o.shipping_fee) : "Free"}</dd></div>
              <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{taka(o.total)}</dd></div>
            </dl>
          </section>
          <section className="card p-5" aria-labelledby="hist">
            <h2 id="hist" className="mb-3 text-xl">History</h2>
            <ol className="flex flex-col gap-2">
              {o.events.map((e) => <li key={e.id} className="grid grid-cols-[8.5rem_1fr] gap-3 text-[0.9375rem]"><span className="text-soft">{dateTime(e.created_at)}</span><span>{e.message}{e.actor?.full_name && <span className="text-soft">, {e.actor.full_name}</span>}</span></li>)}
            </ol>
          </section>
        </div>
        <div className="flex flex-col gap-6">
          <section className="card p-5" aria-labelledby="next">
            <h2 id="next" className="mb-3 text-xl">Next step</h2>
            <StatusForm key={o.status} id={o.id} status={o.status} unpaid={o.payment_method === "sslcommerz" && o.payment_status === "unpaid"} cod={o.payment_method === "cod"} total={o.total} />
            {refundable && (
              <ActionForm action={markRefunded} className="mt-4 flex flex-col items-start gap-2 border-t border-line pt-4" confirm="Have you already sent the money back? This only records it.">
                <p className="text-[0.9375rem] text-soft">Send the refund in your SSLCommerz panel or by hand, then record it here.</p>
                <input type="hidden" name="id" value={o.id} /><button className="btn btn-line btn-sm">Record refund</button>
              </ActionForm>
            )}
          </section>
          <section className="card p-5" aria-labelledby="cust">
            <h2 id="cust" className="mb-2 text-xl">Customer</h2>
            <p>{o.name}<br /><a className="link" href={`tel:${o.phone}`}>{o.phone}</a>{o.email && <><br /><a className="link" href={`mailto:${o.email}`}>{o.email}</a></>}</p>
            <p className="mt-2">{o.address}, {o.area}<br />{o.district}, {o.division}</p>
            {o.note && <p className="mt-2 bg-mist p-3">{o.note}</p>}
            <p className="mt-3 text-[0.9375rem]"><Link className="link" href={`/admin/orders?q=${o.phone}`}>All orders from this number</Link></p>
            {o.tracking_code && <p className="mt-3">{o.courier || "Courier"}: <span className="font-semibold">{o.tracking_code}</span></p>}
          </section>
          {o.payments.length > 0 && (
            <section className="card p-5" aria-labelledby="pays">
              <h2 id="pays" className="mb-2 text-xl">Payment attempts</h2>
              <ul className="flex flex-col gap-2 text-[0.9375rem]">{o.payments.map((p) => (
                <li key={p.id}>{dateTime(p.created_at)}: {taka(p.amount)}, {p.status === "started" ? "not completed" : p.status === "paid" ? "paid" : "amount did not match"}<span className="block break-all text-soft">{p.tran_id}</span></li>
              ))}</ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
