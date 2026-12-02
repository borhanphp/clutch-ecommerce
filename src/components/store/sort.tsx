"use client";

import { useRouter } from "next/navigation";

export function Sort({ value, options }: { value: string; options: { value: string; label: string; href: string }[] }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2"><span className="sr-only">Sort by</span>
      <select value={value} className="cursor-pointer bg-transparent py-3 text-right" onChange={(e) => router.push(options.find((o) => o.value === e.target.value)!.href, { scroll: false })}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
