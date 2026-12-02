import Image from "next/image";
import Link from "next/link";
import { User } from "@/components/icons";
import { getCategories, getSettings } from "@/lib/catalog";
import { menus } from "@/lib/editorial";
import { site } from "@/lib/site";
import { BagButton } from "./bag-drawer";
import { HeaderShell } from "./header-shell";
import { MobileMenu } from "./mobile-menu";
import { SearchButton } from "./search";

export async function Header() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const top = "flex h-full items-center px-1 hover:underline hover:decoration-1 hover:underline-offset-8";
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed! focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:px-5! focus:py-3! focus:text-paper">Skip to content</a>
      {settings.announcement && <p className="bg-ink px-4 py-2 text-center text-sm text-paper">{settings.announcement}</p>}
      <HeaderShell>
        <div className="relative mx-auto grid h-17 max-w-[112rem] grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-8">
          <nav aria-label="Main" className="hidden h-full gap-7 lg:flex">
            <div className="mega h-full">
              <Link href="/shop" className={top}>Shop</Link>
              <div className="mega-panel">
                <div className="mx-auto grid max-w-[112rem] grid-cols-[1fr_auto] gap-12 px-8 py-10">
                  <ul className="columns-2 gap-12 self-start text-lg">
                    <li><Link className="block py-1.5 hover:underline" href="/shop">Everything</Link></li>
                    {categories.map((c) => <li key={c.id}><Link className="block py-1.5 hover:underline" href={`/shop?category=${c.slug}`}>{c.name}</Link></li>)}
                    <li><Link className="block py-1.5 text-sale hover:underline" href="/shop?sale=1">Sale</Link></li>
                  </ul>
                  <div className="flex gap-4">
                    {menus.map((m) => (
                      <Link key={m.href} href={m.href} className="group w-60">
                        <span className="relative block aspect-4/5 overflow-hidden bg-tile"><Image src={m.image} alt="" fill sizes="15rem" className="object-cover transition-transform duration-700 group-hover:scale-105" /></span>
                        <span className="mt-2 block">{m.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <Link href="/shop" className={top}>New in</Link>
            <Link href="/shop?sale=1" className={top}>Sale</Link>
          </nav>
          <MobileMenu categories={categories} tiles={menus} />
          <Link href="/" className="wordmark text-[1.75rem] sm:text-[2.125rem]">{site.name}</Link>
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <SearchButton />
            <Link href="/account" className="hidden p-2 sm:block" aria-label="Account"><User /></Link>
            <BagButton freeOver={settings.free_shipping_over} />
          </div>
        </div>
      </HeaderShell>
    </>
  );
}
