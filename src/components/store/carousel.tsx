"use client";

import { useRef, useState, type ReactNode } from "react";
import { Left, Right } from "@/components/icons";

export function Carousel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState<"start" | "end" | null>("start");
  const move = (by: number) => track.current?.scrollBy({ left: by * track.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section aria-label={title}>
      <div className="wrap mb-7 flex items-end justify-between gap-4">
        <h2 className="display text-[clamp(2rem,4vw,3.25rem)]">{title}</h2>
        <div className="flex items-center gap-2">
          {action}
          <button type="button" className="ml-3 hidden p-2 disabled:opacity-25 md:block" disabled={edge === "start"} onClick={() => move(-1)} aria-label="Scroll back"><Left /></button>
          <button type="button" className="hidden p-2 disabled:opacity-25 md:block" disabled={edge === "end"} onClick={() => move(1)} aria-label="Scroll forward"><Right /></button>
        </div>
      </div>
      <div ref={track} className="track" onScroll={(e) => {
        const t = e.currentTarget;
        setEdge(t.scrollLeft < 8 ? "start" : t.scrollLeft + t.clientWidth > t.scrollWidth - 8 ? "end" : null);
      }}>{children}</div>
    </section>
  );
}
