"use client";

import { useEffect, useRef } from "react";
import { Close } from "@/components/icons";

/** A modal panel from the edge of the screen, on the native dialog: focus trap and Escape come with it. */
export function Drawer({ open, onClose, title, side = "right", children, footer }: {
  open: boolean; onClose: () => void; title: string; side?: "left" | "right" | "top"; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-label={title} data-side={side} className="drawer" onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-5 py-4 sm:px-8">
          <h2 className="display text-2xl">{title}</h2>
          <button type="button" className="-mr-2 p-2" onClick={onClose} aria-label="Close"><Close /></button>
        </div>
        <div className="grow overflow-y-auto px-5 pb-6 sm:px-8">{children}</div>
        {footer && <div className="border-t border-line px-5 py-5 sm:px-8">{footer}</div>}
      </div>
    </dialog>
  );
}
