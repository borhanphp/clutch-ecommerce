import { Photo } from "@/components/photo";
import { paymentText } from "@/components/order-status";
import { date, statusLabel, taka } from "@/lib/format";
import type { CustomerOrder } from "@/lib/types";
import type { Tracking } from "@/lib/orders";

const steps = ["pending", "confirmed", "processing", "shipped", "delivered"] as const;

export function Progress({ order }: { order: Tracking }) {
  if (order.status === "cancelled" || order.status === "returned") {
    return <p className="bg-mist px-4 py-3 text-lg">This order was {order.status}.{order.payment_method === "sslcommerz" && order.payment_status === "paid" ? " Your refund is being arranged." : order.payment_status === "refunded" ? " It has been refunded." : ""}</p>;
  }
  const at = steps.indexOf(order.status);
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Order progress">
      {steps.map((s, i) => (
        <li key={s} aria-current={i === at ? "step" : undefined} className={`border-t-4 pt-2 text-[0.9375rem] leading-tight ${i <= at ? "border-ink" : "border-line text-soft"} ${i === at ? "font-semibold" : ""}`}>
          {statusLabel[s]}{i < at && <span className="sr-only"> (done)</span>}
        </li>
      ))}
    </ol>
  );
}

export function OrderView({ order: o }: { order: CustomerOrder }) {
  return (
    <div className="flex flex-col gap-8">
      <Progress order={o} />
      {o.tracking_code && <p>Sent with {o.courier || "our courier"}. Tracking code: <span className="font-semibold">{o.tracking_code}</span></p>}
      <div className="grid gap-x-16 gap-y-8 md:grid-cols-[1.4fr_1fr]">
        <ul className="border-t border-line">
          {o.items.map((i) => (
            <li key={i.id} className="grid grid-cols-[4.5rem_1fr_auto] gap-4 border-b border-line py-4">
              <Photo src={i.image_url} alt="" sizes="4.5rem" />
              <div><p className="font-medium">{i.name}</p><p className="text-soft">{i.color}, {i.size}, qty {i.quantity}</p></div>
              <p>{taka(i.unit_price * i.quantity)}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-6">
          <dl className="flex flex-col gap-1">
            {[["Subtotal", taka(o.subtotal)], ...(o.discount ? [[`Discount${o.coupon_code ? ` (${o.coupon_code})` : ""}`, `−${taka(o.discount)}`]] : []), ["Delivery", o.shipping_fee ? taka(o.shipping_fee) : "Free"]].map(([k, v]) => (
              <div key={k} className="flex justify-between"><dt>{k}</dt><dd>{v}</dd></div>
            ))}
            <div className="mt-1 flex justify-between border-t border-line pt-2 text-xl font-semibold"><dt>Total</dt><dd>{taka(o.total)}</dd></div>
            <div className="flex justify-between text-soft"><dt>Payment</dt><dd>{paymentText(o.payment_method, o.payment_status)}</dd></div>
            <div className="flex justify-between text-soft"><dt>Placed</dt><dd>{date(o.created_at)}</dd></div>
          </dl>
          <div>
            <h2 className="mb-1 font-semibold">Delivering to</h2>
            <p>{o.name}<br />{o.address}, {o.area}<br />{o.district}, {o.division}<br />{o.phone}</p>
            {o.note && <p className="mt-2 text-soft">Note: {o.note}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
