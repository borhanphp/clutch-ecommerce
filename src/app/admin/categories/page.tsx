import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { PageHead } from "@/components/admin/page-head";
import { deleteCategory, saveCategory } from "@/lib/actions/admin";
import { requireStaff } from "@/lib/auth";
import { userClient } from "@/lib/supabase/server";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Categories" };

function Inputs({ c }: { c?: Category & { n: number } }) {
  return (
    <>
      {c && <input type="hidden" name="id" value={c.id} />}
      <label className="grow basis-44">Name<input name="name" required maxLength={60} defaultValue={c?.name} className="input input-sm mt-1" /></label>
      <label className="grow basis-44">Web address<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Lowercase letters, numbers and dashes" defaultValue={c?.slug} className="input input-sm mt-1" /></label>
      <label className="w-20">Order<input name="position" type="number" min={0} max={999} defaultValue={c?.position ?? 0} className="input input-sm mt-1" /></label>
      <label className="flex h-9 items-center gap-2"><input type="checkbox" name="is_active" defaultChecked={c?.is_active ?? true} className="size-4 accent-ink" /> Shown</label>
      <button className="btn btn-line btn-sm">{c ? "Save" : "Add category"}</button>
    </>
  );
}

export default async function Page() {
  await requireStaff();
  const { data, error } = await (await userClient()).from("categories").select("id, name, slug, position, is_active, products (count)").order("position");
  if (error) throw new Error(error.message);
  const rows = data.map((c) => ({ ...c, n: (c.products as unknown as { count: number }[])[0]?.count ?? 0 }));
  return (
    <>
      <PageHead title="Categories" note="Shown in this order in the store" />
      <ul className="flex flex-col gap-3">
        {rows.map((c) => (
          <li key={`${c.id}-${c.name}-${c.slug}-${c.position}-${c.is_active}`} className="card flex flex-wrap items-end gap-3 p-4">
            <ActionForm action={saveCategory} className="flex grow flex-wrap items-end gap-3"><Inputs c={c} /></ActionForm>
            <ActionForm action={deleteCategory} confirm={`Delete ${c.name}?${c.n ? ` Its ${c.n} products stay on sale without a category.` : ""}`}>
              <input type="hidden" name="id" value={c.id} /><button className="btn btn-bad btn-sm">Delete</button>
            </ActionForm>
            <span className="h-9 content-center text-[0.9375rem] text-soft">{c.n} {c.n === 1 ? "product" : "products"}</span>
          </li>
        ))}
      </ul>
      <section className="card mt-6 p-4" aria-labelledby="new-cat"><h2 id="new-cat" className="mb-3 text-xl">New category</h2>
        <ActionForm key={rows.length} action={saveCategory} className="flex flex-wrap items-end gap-3"><Inputs /></ActionForm>
      </section>
    </>
  );
}
