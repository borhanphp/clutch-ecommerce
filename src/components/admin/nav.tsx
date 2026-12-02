"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex gap-x-1 overflow-x-auto lg:flex-col">
      {items.map((i) => {
        const on = i.href === "/admin" ? path === i.href : path.startsWith(i.href);
        return <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={`rounded-sm px-3 py-2 whitespace-nowrap ${on ? "bg-ink text-paper" : "hover:bg-tile"}`}>{i.label}</Link>;
      })}
    </nav>
  );
}
