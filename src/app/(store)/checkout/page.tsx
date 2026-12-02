import type { Metadata } from "next";
import { Suspense } from "react";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/catalog";
import { isConfigured } from "@/lib/env";
import { gatewayReady } from "@/lib/sslcommerz";
import { userClient } from "@/lib/supabase/server";
import type { Address } from "@/lib/types";
import { Checkout } from "./checkout";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="wrap pt-12 pb-24">
      <h1 className="display mb-8 text-4xl sm:text-5xl">Checkout</h1>
      <Suspense fallback={<div className="pulse h-96" />}><Load /></Suspense>
    </div>
  );
}

async function Load() {
  const [user, settings] = await Promise.all([getUser(), getSettings()]);
  let addresses: Address[] = [];
  if (user && isConfigured) {
    const { data } = await (await userClient()).from("addresses")
      .select("id, label, name, phone, division, district, area, address, is_default")
      .order("is_default", { ascending: false }).order("created_at", { ascending: false });
    addresses = data ?? [];
  }
  return (
    <Checkout addresses={addresses} cod={settings.cod_enabled} online={settings.online_enabled && gatewayReady}
      user={user && { name: user.full_name, email: user.email, phone: user.phone ?? "" }} />
  );
}
