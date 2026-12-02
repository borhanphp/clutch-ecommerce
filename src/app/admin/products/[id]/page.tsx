import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin/page-head";
import { requireStaff } from "@/lib/auth";
import { userClient } from "@/lib/supabase/server";
import { ProductForm, type FormProduct } from "../product-form";

export const metadata: Metadata = { title: "Edit product" };

export default async function Page({ params }: PageProps<"/admin/products/[id]">) {
  const user = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await userClient();
  const [{ data, error }, { data: categories }] = await Promise.all([
    supabase.from("products").select(`id, name, slug, description, category_id, department, fabric, fit, care, price, compare_at_price, status, is_featured,
      images:product_images (url, alt, color), variants:product_variants (id, sku, color, color_hex, size, price, stock)`)
      .eq("id", id).order("position", { referencedTable: "images" }).order("position", { referencedTable: "variants" }).maybeSingle(),
    supabase.from("categories").select("id, name").order("position"),
  ]);
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const product = data as unknown as FormProduct;
  // A fresh key after each save reloads the form with the ids the database assigned.
  const version = product.variants.map((v) => v.id).join();
  return (
    <>
      <PageHead title={product.name}>{product.status === "active" && <Link href={`/product/${product.slug}`} className="btn btn-line btn-sm">View in store</Link>}</PageHead>
      <ProductForm key={version} product={product} categories={categories ?? []} canDelete={user.role === "admin"} />
    </>
  );
}
