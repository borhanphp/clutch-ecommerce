import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StatusTag } from "@/components/order-status";
import { signOut } from "@/lib/actions/auth";
import { requireUser } from "@/lib/auth";
import { date, taka } from "@/lib/format";
import { listUserOrders } from "@/lib/orders";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage() {
  return <div className="wrap max-w-5xl pt-12 pb-24"><Suspense fallback={<div className="pulse h-72" />}><Account /></Suspense></div>;
}

async function Account() {
  const user = await requireUser();
  const orders = await listUserOrders(user.id);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-4xl sm:text-5xl">Your orders</h1>
          <p className="mt-2 text-soft">Signed in as {user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user.role !== "customer" && <Link href="/admin" className="btn btn-sm">Open dashboard</Link>}
          <Link href="/account/details" className="btn btn-line btn-sm">Details and addresses</Link>
          <form action={signOut}><button className="btn btn-line btn-sm">Sign out</button></form>
        </div>
      </div>
      {!orders.length ? (
        <div className="flex flex-col items-start gap-5"><p className="text-lg">Orders you place while signed in show up here.</p><Link href="/shop" className="btn">Start shopping</Link></div>
      ) : (
        <ul className="border-t border-line">
          {orders.map((o) => (
            <li key={o.id} className="relative flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line py-4 hover:bg-mist">
              <Link href={`/account/orders/${o.number}`} className="w-32 font-semibold after:absolute after:inset-0">{o.number}</Link>
              <span className="w-28 text-soft">{date(o.created_at)}</span>
              <span className="grow basis-40">{o.items[0]?.name}{o.items.length > 1 && ` and ${o.items.length - 1} more`}</span>
              <StatusTag status={o.status} />
              <span className="num w-24">{taka(o.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
