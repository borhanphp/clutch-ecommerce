import Link from "next/link";
import { getCategories, getSettings } from "@/lib/catalog";
import { site } from "@/lib/site";

export async function Footer() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const li = "block py-1.5 text-paper/75 hover:text-paper hover:underline";
  const contact = settings.support_phone || settings.support_email || settings.address;
  return (
    <footer className="mt-auto overflow-hidden bg-ink text-paper">
      <div className="wrap grid gap-x-8 gap-y-10 pt-16 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <p className="display max-w-88 text-3xl leading-tight">Everyday clothing, made to be worn often and kept for years.</p>
        <nav aria-labelledby="f-shop">
          <h2 id="f-shop" className="mb-2 font-semibold">Shop</h2>
          <Link className={li} href="/shop">New in</Link>
          <Link className={li} href="/shop?sale=1">Sale</Link>
        </nav>
        <nav aria-labelledby="f-cat">
          <h2 id="f-cat" className="mb-2 font-semibold">Categories</h2>
          {categories.slice(0, 6).map((c) => <Link key={c.id} className={li} href={`/shop?category=${c.slug}`}>{c.name}</Link>)}
        </nav>
        <nav aria-labelledby="f-help">
          <h2 id="f-help" className="mb-2 font-semibold">Help</h2>
          <Link className={li} href="/track">Track an order</Link>
          <Link className={li} href="/help/delivery">Delivery and payment</Link>
          <Link className={li} href="/help/sizes">Size guide</Link>
          <Link className={li} href="/account">Your account</Link>
        </nav>
        {contact && (
          <div className="flex flex-wrap gap-x-8 gap-y-1 border-t border-paper/20 pt-6 sm:col-span-full">
            {settings.support_phone && <a className={li} href={`tel:${settings.support_phone}`}>{settings.support_phone}</a>}
            {settings.support_email && <a className={li} href={`mailto:${settings.support_email}`}>{settings.support_email}</a>}
            {settings.address && <p className="py-1.5 text-paper/75">{settings.address}</p>}
          </div>
        )}
      </div>
      <p aria-hidden className="wordmark mt-12 -mb-[0.22em] text-center text-[26vw] leading-none text-paper/12">{site.name}</p>
    </footer>
  );
}
