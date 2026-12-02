import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin/nav";
import { signOut } from "@/lib/actions/auth";
import { requireStaff } from "@/lib/auth";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: { default: "Dashboard", template: `%s | ${site.name} dashboard` }, robots: { index: false } };
export const instant = false; // always behind a login, so it may wait for the server

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <Suspense fallback={<div className="pulse m-6 h-96" role="status"><span className="sr-only">Loading</span></div>}><Gate>{children}</Gate></Suspense>;
}

// Pages check for themselves too; a layout alone doesn't protect what's inside it.
async function Gate({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const items = [
    { href: "/admin", label: "Overview" }, { href: "/admin/orders", label: "Orders" }, { href: "/admin/products", label: "Products" },
    { href: "/admin/inventory", label: "Inventory" }, { href: "/admin/categories", label: "Categories" },
    { href: "/admin/customers", label: "Customers" }, { href: "/admin/coupons", label: "Discount codes" },
    ...(user.role === "admin" ? [{ href: "/admin/settings", label: "Settings" }, { href: "/admin/team", label: "Team" }] : []),
  ];
  return (
    <div className="grid grow grid-cols-[minmax(0,1fr)] content-start lg:grid-cols-[13.5rem_minmax(0,1fr)]">
      <aside className="no-print flex flex-col gap-3 border-b border-line bg-mist p-4 lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <Link href="/admin" className="px-3 text-2xl font-bold tracking-tight [font-stretch:125%]">{site.name}</Link>
        <AdminNav items={items} />
        <div className="flex gap-4 px-3 text-[0.9375rem] lg:mt-auto lg:flex-col lg:gap-1">
          <span className="hidden truncate text-soft lg:block" title={user.email}>{user.full_name || user.email}</span>
          <Link href="/" className="link">View store</Link>
          <form action={signOut}><button className="link">Sign out</button></form>
        </div>
      </aside>
      <main className="min-w-0 p-4 pb-16 sm:p-8">{children}</main>
    </div>
  );
}
