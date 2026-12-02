import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Notice } from "@/components/field";
import { OrderView } from "@/components/store/order-view";
import { isConfigured } from "@/lib/env";
import { getOrderByToken } from "@/lib/orders";
import { gatewayReady } from "@/lib/sslcommerz";
import { PayNow } from "./pay-now";

export const metadata: Metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ number: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function OrderPage(props: Props) {
  return <div className="wrap max-w-5xl pt-12 pb-24"><Suspense fallback={<div className="pulse h-96" />}><Order {...props} /></Suspense></div>;
}

async function Order({ params, searchParams }: Props) {
  await connection();
  const [{ number }, search] = await Promise.all([params, searchParams]);
  const token = typeof search.t === "string" ? search.t : "";
  const o = isConfigured ? await getOrderByToken(number, token) : null;
  if (!o) notFound();

  const unpaid = o.payment_method === "sslcommerz" && o.payment_status === "unpaid" && o.status === "pending";
  const heading = o.status === "cancelled" || o.status === "returned" ? `Order ${o.number}`
    : unpaid ? "One step left: payment" : o.status === "delivered" ? `Order ${o.number}` : `Thank you, ${o.name.split(" ")[0]}`;
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="display text-4xl sm:text-5xl">{heading}</h1>
        <p className="mt-3 text-lg">
          Your order number is <span className="font-semibold">{o.number}</span>.{" "}
          {o.status === "pending" && o.payment_method === "cod" && "We'll call you to confirm before we pack it."}
          {o.status === "confirmed" && "It's confirmed, and we're getting it ready."}
        </p>
      </div>
      {unpaid && (
        <div className="flex flex-col items-start gap-4">
          {search.from === "payment" && <Notice tone="bad">The payment didn&apos;t go through, or hasn&apos;t reached us yet. If money left your account, don&apos;t pay again; refresh this page in a minute.</Notice>}
          <p>We&apos;re holding your items for 30 minutes. After that the order is cancelled and nothing is charged.</p>
          {gatewayReady && <PayNow number={o.number} token={token} />}
        </div>
      )}
      <OrderView order={o} />
    </div>
  );
}
