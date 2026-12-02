import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderView } from "@/components/store/order-view";
import { requireUser } from "@/lib/auth";
import { getUserOrder } from "@/lib/orders";
import { CancelOrder } from "./cancel-order";

export const metadata: Metadata = { title: "Order", robots: { index: false } };

type Props = { params: Promise<{ number: string }> };
export default function Page(props: Props) {
  return <div className="wrap max-w-5xl pt-12 pb-24"><Suspense fallback={<div className="pulse h-96" />}><Order {...props} /></Suspense></div>;
}

async function Order({ params }: Props) {
  const { number } = await params;
  const user = await requireUser(`/account/orders/${number}`);
  const o = await getUserOrder(number, user.id);
  if (!o) notFound();
  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/account" className="link text-soft">All orders</Link>
        <h1 className="display mt-2 text-4xl sm:text-5xl">Order {o.number}</h1>
      </div>
      <OrderView order={o} />
      {o.payment_method === "cod" && (o.status === "pending" || o.status === "confirmed") && <CancelOrder id={o.id} />}
    </div>
  );
}
