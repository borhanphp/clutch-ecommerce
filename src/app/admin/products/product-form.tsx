"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Field, Notice } from "@/components/field";
import { Photo } from "@/components/photo";
import { deleteProduct, saveProduct } from "@/lib/actions/admin";
import { slugify } from "@/lib/format";
import { browserClient } from "@/lib/supabase/client";

type Variant = { id: string | null; sku: string; color: string; color_hex: string; size: string; price: number | null; stock: number };
type Img = { url: string; alt: string; color: string | null };
export type FormProduct = {
  id: string | null; name: string; slug: string; description: string; category_id: string | null; department: "men" | "women" | "unisex";
  fabric: string; fit: string; care: string; price: number; compare_at_price: number | null; status: "draft" | "active" | "archived"; is_featured: boolean;
  images: Img[]; variants: Variant[];
};
const blank: FormProduct = {
  id: null, name: "", slug: "", description: "", category_id: null, department: "unisex", fabric: "", fit: "", care: "", price: 0,
  compare_at_price: null, status: "draft", is_featured: false, images: [], variants: [],
};
const types: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
const num = (s: string) => (s === "" ? null : Number(s));

export function ProductForm({ product, categories, canDelete }: { product?: FormProduct; categories: { id: string; name: string }[]; canDelete: boolean }) {
  const router = useRouter();
  const [p, setP] = useState<FormProduct>(product ?? blank);
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "bad" | "good"; text: string } | null>(null);
  const [uploading, setUploading] = useState(0);
  const [add, setAdd] = useState({ color: "", hex: "#20252c", sizes: "S, M, L, XL", stock: "0" });
  const [busy, start] = useTransition();

  const set = <K extends keyof FormProduct>(k: K, v: FormProduct[K]) => setP((x) => ({ ...x, [k]: v }));
  const text = (k: "description" | "fabric" | "fit" | "care") => ({ id: k, value: p[k], onChange: (e: { target: { value: string } }) => set(k, e.target.value), error: errors[k] });
  const colors = [...new Set(p.variants.map((v) => v.color).filter(Boolean))];
  const setVariant = (i: number, change: Partial<Variant>) => set("variants", p.variants.map((v, n) => (n === i ? { ...v, ...change } : v)));
  const setImage = (i: number, change: Partial<Img>) => set("images", p.images.map((m, n) => (n === i ? { ...m, ...change } : m)));
  const moveImage = (i: number, by: number) => {
    const list = [...p.images], [m] = list.splice(i, 1);
    list.splice(i + by, 0, m);
    set("images", list);
  };

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setMessage(null);
    const list = [...files];
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        if (!types[file.type]) throw new Error(`${file.name} isn't a JPEG, PNG, WebP or AVIF.`);
        if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} is larger than 5 MB.`);
        const bucket = browserClient().storage.from("product-images");
        const path = `${crypto.randomUUID()}.${types[file.type]}`;
        const { error } = await bucket.upload(path, file, { cacheControl: "31536000", contentType: file.type });
        if (error) throw new Error(`${file.name} didn't upload. Check your connection and try again.`);
        const { publicUrl } = bucket.getPublicUrl(path).data;
        setP((x) => ({ ...x, images: [...x.images, { url: publicUrl, alt: "", color: null }] }));
      } catch (e) {
        setMessage({ tone: "bad", text: e instanceof Error ? e.message : "A photo didn't upload." });
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  function addRows() {
    const color = add.color.trim(), sizes = add.sizes.split(",").map((s) => s.trim()).filter(Boolean);
    if (!color || !sizes.length) return setErrors({ variants: "Enter a colour and at least one size." });
    const prefix = slugify(p.name).toUpperCase().slice(0, 14) || "ITEM";
    const rows = sizes.filter((size) => !p.variants.some((v) => v.color === color && v.size === size)).map((size) => ({
      id: null, color, color_hex: add.hex, size, price: null, stock: Math.max(0, Math.floor(Number(add.stock)) || 0),
      sku: `${prefix}-${slugify(color).toUpperCase().slice(0, 8)}-${slugify(size).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
    }));
    set("variants", [...p.variants, ...rows]);
    setErrors({});
    setAdd((a) => ({ ...a, color: "" }));
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    start(async () => {
      const r = await saveProduct(p).catch(() => ({ error: "We couldn't reach the store. Your changes are still here; try again.", fields: {}, id: undefined, ok: undefined }));
      setErrors(r.fields ?? {});
      if (r.error) return setMessage({ tone: "bad", text: r.error });
      setMessage({ tone: "good", text: "Product saved." });
      if (!p.id && r.id) router.replace(`/admin/products/${r.id}`);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={save} noValidate className="grid items-start gap-6 xl:grid-cols-[1fr_19rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <Field id="name" label="Name" value={p.name} error={errors.name} maxLength={160}
            onChange={(e) => setP((x) => ({ ...x, name: e.target.value, slug: slugTouched ? x.slug : slugify(e.target.value) }))} />
          <Field id="slug" label="Web address" value={p.slug} error={errors.slug} hint={`/product/${p.slug || "…"}`} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} />
          <Field id="description" label="Description" error={errors.description} className="sm:col-span-2">
            <textarea id="description" className="input" rows={4} value={p.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label="Fabric" placeholder="100% cotton jersey, 200 gsm" {...text("fabric")} />
          <Field label="Fit" placeholder="Regular. Take your usual size." {...text("fit")} />
          <Field label="Care" className="sm:col-span-2" {...text("care")} />
        </section>

        <section className="card p-5" aria-labelledby="photos">
          <h2 id="photos" className="text-xl">Photos</h2>
          <p className="mb-4 text-soft">4:5 portrait works best. The first one is the main photo. Match a photo to a colour to show it only for that colour.</p>
          {p.images.length > 0 && (
            <ul className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {p.images.map((m, i) => (
                <li key={`${m.url}-${i}`} className="flex flex-col gap-1.5 text-[0.9375rem]">
                  <Photo src={m.url} alt="" sizes="12rem" />
                  <select aria-label={`Colour for photo ${i + 1}`} className="input input-sm" value={m.color ?? ""} onChange={(e) => setImage(i, { color: e.target.value || null })}>
                    <option value="">Every colour</option>{colors.map((c) => <option key={c}>{c}</option>)}
                    {m.color && !colors.includes(m.color) && <option>{m.color}</option>}
                  </select>
                  <input aria-label={`Description of photo ${i + 1}`} placeholder="Describe the photo" className="input input-sm" value={m.alt} maxLength={200} onChange={(e) => setImage(i, { alt: e.target.value })} />
                  <div className="flex justify-between">
                    <button type="button" className="link disabled:opacity-40" disabled={i === 0} onClick={() => moveImage(i, -1)} aria-label={`Move photo ${i + 1} earlier`}>Earlier</button>
                    <button type="button" className="link disabled:opacity-40" disabled={i === p.images.length - 1} onClick={() => moveImage(i, 1)} aria-label={`Move photo ${i + 1} later`}>Later</button>
                    <button type="button" className="link text-bad" onClick={() => set("images", p.images.filter((_, n) => n !== i))} aria-label={`Remove photo ${i + 1}`}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <label className="btn btn-line btn-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo">
            {uploading ? `Uploading ${uploading}…` : "Upload photos"}
            <input type="file" accept={Object.keys(types).join()} multiple className="sr-only" disabled={uploading > 0} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
          </label>
          {errors.images && <p className="mt-2 text-bad">{errors.images}</p>}
        </section>

        <section className="card p-5" aria-labelledby="variants">
          <h2 id="variants" className="text-xl">Colours and sizes</h2>
          <p className="mb-4 text-soft">Starting stock can be set on new rows. After that, change it under Inventory so every change is recorded.</p>
          {p.variants.length > 0 && (
            <div className="mb-5 overflow-x-auto"><table className="table min-w-2xl">
              <thead><tr><th scope="col" className="pl-0!">Colour</th><th scope="col">Size</th><th scope="col">SKU</th><th scope="col">Own price</th><th scope="col">Stock</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
              <tbody>{p.variants.map((v, i) => (
                <tr key={v.id ?? v.sku}>
                  <td className="pl-0!"><span className="flex gap-1.5">
                    <input type="color" aria-label={`Swatch, row ${i + 1}`} className="h-9 w-9 shrink-0 border border-line" value={v.color_hex}
                      onChange={(e) => set("variants", p.variants.map((x) => (x.color === v.color ? { ...x, color_hex: e.target.value } : x)))} />
                    <input aria-label={`Colour, row ${i + 1}`} className="input input-sm" value={v.color} onChange={(e) => setVariant(i, { color: e.target.value })} />
                  </span></td>
                  <td><input aria-label={`Size, row ${i + 1}`} className="input input-sm w-20" value={v.size} onChange={(e) => setVariant(i, { size: e.target.value })} /></td>
                  <td><SkuInput value={v.sku} label={`SKU, row ${i + 1}`} onSave={(sku) => setVariant(i, { sku })} /></td>
                  <td><input aria-label={`Own price, row ${i + 1}`} className="input input-sm w-24" type="number" min={1} inputMode="numeric" placeholder="Same" value={v.price ?? ""} onChange={(e) => setVariant(i, { price: num(e.target.value) })} /></td>
                  <td>{v.id ? <span className="tabular-nums">{v.stock}</span> : <input aria-label={`Starting stock, row ${i + 1}`} className="input input-sm w-20" type="number" min={0} inputMode="numeric" value={v.stock} onChange={(e) => setVariant(i, { stock: Math.max(0, Math.floor(Number(e.target.value)) || 0) })} />}</td>
                  <td><button type="button" className="link text-bad" onClick={() => set("variants", p.variants.filter((_, n) => n !== i))} aria-label={`Remove ${v.color} ${v.size}`}>Remove</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <div className="flex flex-wrap items-end gap-3 bg-mist p-4">
            <label>Colour<input className="input input-sm mt-1 w-36" value={add.color} onChange={(e) => setAdd({ ...add, color: e.target.value })} placeholder="Indigo" /></label>
            <label>Swatch<input type="color" className="mt-1 block h-9 w-12 border border-line" value={add.hex} onChange={(e) => setAdd({ ...add, hex: e.target.value })} /></label>
            <label>Sizes<input className="input input-sm mt-1 w-48" value={add.sizes} onChange={(e) => setAdd({ ...add, sizes: e.target.value })} /></label>
            <label>Stock each<input className="input input-sm mt-1 w-20" type="number" min={0} value={add.stock} onChange={(e) => setAdd({ ...add, stock: e.target.value })} /></label>
            <button type="button" className="btn btn-line btn-sm" onClick={addRows}>Add rows</button>
          </div>
          {errors.variants && <p role="alert" className="mt-2 text-bad">{errors.variants}</p>}
        </section>
      </div>

      <div className="flex flex-col gap-6 xl:sticky xl:top-8">
        <section className="card flex flex-col gap-4 p-5">
          <Field id="status" label="Status"><select id="status" className="input" value={p.status} onChange={(e) => set("status", e.target.value as FormProduct["status"])}>
            <option value="draft">Draft, hidden</option><option value="active">On sale</option><option value="archived">Archived, hidden</option>
          </select></Field>
          <Field id="price" label="Price (৳)" type="number" min={1} inputMode="numeric" value={p.price || ""} error={errors.price} onChange={(e) => set("price", Number(e.target.value))} />
          <Field id="compare_at_price" label="Original price (৳)" type="number" min={1} inputMode="numeric" hint="Fill in to show it as on sale." value={p.compare_at_price ?? ""} error={errors.compare_at_price} onChange={(e) => set("compare_at_price", num(e.target.value))} />
          <Field id="category" label="Category"><select id="category" className="input" value={p.category_id ?? ""} onChange={(e) => set("category_id", e.target.value || null)}>
            <option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></Field>
          <Field id="department" label="Department"><select id="department" className="input" value={p.department} onChange={(e) => set("department", e.target.value as FormProduct["department"])}>
            <option value="unisex">Men and women</option><option value="men">Men</option><option value="women">Women</option>
          </select></Field>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-ink" checked={p.is_featured} onChange={(e) => set("is_featured", e.target.checked)} /> Feature on the home page</label>
        </section>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <button className="btn" disabled={busy || uploading > 0}>{busy ? "Saving…" : "Save product"}</button>
        {canDelete && p.id && (
          <button type="button" className="btn btn-bad btn-sm" disabled={busy} onClick={() => {
            if (!window.confirm(`Delete ${p.name}? This can't be undone. Past orders keep their details. To hide it instead, set the status to Archived.`)) return;
            start(async () => {
              const r = await deleteProduct(p.id!);
              if (r.error) setMessage({ tone: "bad", text: r.error }); else router.replace("/admin/products");
            });
          }}>Delete product</button>
        )}
      </div>
    </form>
  );
}

// New rows are keyed by SKU, so it's only committed when the field is left.
function SkuInput({ value, label, onSave }: { value: string; label: string; onSave: (v: string) => void }) {
  return <input aria-label={label} className="input input-sm min-w-44" defaultValue={value} onBlur={(e) => { if (e.target.value.trim() !== value) onSave(e.target.value.trim()); }} />;
}
