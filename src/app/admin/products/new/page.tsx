import type { Metadata } from "next";
import { PageHead } from "@/components/admin/page-head";
import { requireStaff } from "@/lib/auth";
import { userClient } from "@/lib/supabase/server";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default async function Page() {
  await requireStaff();
  const { data } = await (await userClient()).from("categories").select("id, name").order("position");
  return <><PageHead title="Add product" /><ProductForm categories={data ?? []} canDelete={false} /></>;
}
