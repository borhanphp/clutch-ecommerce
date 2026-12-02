"use client";

import { useState } from "react";
import { Sliders } from "@/components/icons";
import { Drawer } from "./drawer";

export function FilterDrawer({ applied, total, children }: { applied: number; total: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="flex items-center gap-2 py-3" onClick={() => setOpen(true)}><Sliders className="size-5" />Filter{applied > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-ink px-1.5 text-xs leading-5 font-semibold text-paper">{applied}</span>}</button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Filter" side="left" footer={<button type="button" className="btn w-full" onClick={() => setOpen(false)}>Show {total} {total === 1 ? "product" : "products"}</button>}>{children}</Drawer>
    </>
  );
}
