import type { Metadata } from "next";
import { getSettings } from "@/lib/catalog";
import { Bag } from "./bag";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default async function BagPage() {
  const { free_shipping_over } = await getSettings();
  return (
    <div className="wrap pt-12 pb-24">
      <h1 className="display mb-8 text-4xl sm:text-5xl">Your bag</h1>
      <Bag freeOver={free_shipping_over} />
    </div>
  );
}
