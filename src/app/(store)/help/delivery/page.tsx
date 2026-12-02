import type { Metadata } from "next";
import { getSettings } from "@/lib/catalog";
import { taka } from "@/lib/format";
import { gatewayReady } from "@/lib/sslcommerz";

export const metadata: Metadata = { title: "Delivery and payment" };

export default async function DeliveryPage() {
  const s = await getSettings();
  return (
    <div className="wrap max-w-3xl pt-12 pb-24">
      <h1 className="display mb-8 text-4xl sm:text-5xl">Delivery and payment</h1>
      <div className="flex flex-col gap-8 text-lg">
        <section>
          <h2 className="display mb-3 text-2xl">What delivery costs</h2>
          <table className="table text-lg"><tbody>
            <tr><td>Dhaka district</td><td className="num">{taka(s.shipping_inside)}</td></tr>
            <tr><td>Everywhere else in Bangladesh</td><td className="num">{taka(s.shipping_outside)}</td></tr>
            {s.free_shipping_over && <tr><td>Orders over {taka(s.free_shipping_over)}</td><td className="num">Free</td></tr>}
          </tbody></table>
        </section>
        <section>
          <h2 className="display mb-3 text-2xl">How to pay</h2>
          {s.cod_enabled && <p>With cash on delivery, we call to confirm your order, then you pay the courier when it arrives.</p>}
          {s.online_enabled && gatewayReady && <p className="mt-3">Online payment goes through SSLCommerz, which takes cards, bKash, Nagad and bank transfers. Your items are held for 30 minutes while you pay.</p>}
        </section>
        <section>
          <h2 className="display mb-3 text-2xl">Cancelling</h2>
          <p>You can cancel a cash on delivery order from your account until we start packing it. For anything else, contact us{s.support_phone ? ` on ${s.support_phone}` : ""}.</p>
        </section>
      </div>
    </div>
  );
}
