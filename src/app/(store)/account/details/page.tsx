import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteAddress } from "@/lib/actions/account";
import { requireUser } from "@/lib/auth";
import { userClient } from "@/lib/supabase/server";
import type { Address } from "@/lib/types";
import { AddressForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "Details and addresses", robots: { index: false } };

export default function Page() {
  return <div className="wrap max-w-3xl pt-12 pb-24"><Suspense fallback={<div className="pulse h-96" />}><Details /></Suspense></div>;
}

async function Details() {
  const user = await requireUser("/account/details");
  const { data } = await (await userClient()).from("addresses").select("id, label, name, phone, division, district, area, address, is_default")
    .eq("user_id", user.id).order("is_default", { ascending: false }).order("created_at");
  const addresses: Address[] = data ?? [];
  return (
    <div className="flex flex-col gap-12">
      <div>
        <Link href="/account" className="link text-soft">Your orders</Link>
        <h1 className="display mt-2 text-4xl sm:text-5xl">Details and addresses</h1>
      </div>
      <section><h2 className="display mb-4 text-2xl">Your details</h2><ProfileForm name={user.full_name} phone={user.phone ?? ""} /></section>
      <section>
        <h2 className="display mb-4 text-2xl">Saved addresses</h2>
        {addresses.length > 0 && (
          <ul className="mb-8 border-t border-line">
            {addresses.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-4 border-b border-line py-4">
                <div><p className="font-semibold">{a.label}{a.is_default && <span className="font-normal text-soft">, used first</span>}</p><p>{a.name}, {a.phone}<br />{a.address}, {a.area}, {a.district}</p></div>
                <form action={deleteAddress}><input type="hidden" name="id" value={a.id} /><button className="link" aria-label={`Remove ${a.label}`}>Remove</button></form>
              </li>
            ))}
          </ul>
        )}
        <AddressForm key={addresses.length} name={user.full_name} phone={user.phone ?? ""} />
      </section>
    </div>
  );
}
