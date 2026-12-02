"use client";

import { useState } from "react";
import { count, dayLabel, taka, takaShort } from "@/lib/format";

export type Day = { day: string; sales: number; orders: number };

/** Axis ticks on round numbers, whatever the data. */
function ticksFor(n: number) {
  const raw = Math.max(n, 1000) / 4, p = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5].find((s) => s * p >= raw) ?? 10) * p;
  return Array.from({ length: Math.ceil(Math.max(n, 1) / step) + 1 }, (_, i) => i * step);
}

const W = 800, H = 250, L = 56, R = 14, T = 12, B = 28;

/** Daily sales: one series, so the heading names it and there's no legend. */
export function SalesChart({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const ticks = ticksFor(Math.max(...days.map((d) => d.sales)));
  const max = ticks[ticks.length - 1];
  const x = (i: number) => L + (i / Math.max(1, days.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const line = days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.sales).toFixed(1)}`).join("");
  const step = Math.max(1, Math.ceil(days.length / 6));
  const last = days.length - 1, d = at == null ? null : days[at];

  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full touch-pan-y" tabIndex={0} role="img"
          aria-label={`Daily sales from ${dayLabel(days[0].day)} to ${dayLabel(days[last].day)}. Use the arrow keys to read each day, or open the table below.`}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - box.left) / box.width) * W;
            setAt(Math.max(0, Math.min(last, Math.round(((px - L) / (W - L - R)) * last))));
          }}
          onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onFocus={() => setAt((a) => a ?? last)}
          onKeyDown={(e) => {
            const move = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (move) { e.preventDefault(); setAt((a) => Math.max(0, Math.min(last, (a ?? last) + move))); }
          }}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
              <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={13} fill="var(--color-soft)" style={{ fontVariantNumeric: "tabular-nums" }}>{takaShort(t)}</text>
            </g>
          ))}
          {days.map((p, i) => (last - i) % step === 0 && (
            <text key={p.day} x={x(i)} y={H - 8} textAnchor={i === last ? "end" : "middle"} fontSize={13} fill="var(--color-soft)">{dayLabel(p.day)}</text>
          ))}
          <path d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="var(--color-chart)" opacity={0.1} />
          <path d={line} fill="none" stroke="var(--color-chart)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {at != null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="var(--color-soft)" strokeWidth={1} />}
          <circle cx={x(at ?? last)} cy={y(days[at ?? last].sales)} r={5} fill="var(--color-chart)" stroke="var(--color-paper)" strokeWidth={2} />
        </svg>
        <div aria-live="polite" className="pointer-events-none">
          {d && at != null && (
            <div className="absolute top-0 z-10 border border-line bg-paper px-3 py-2 text-[0.9375rem] whitespace-nowrap shadow-md"
              style={{ left: `${(x(at) / W) * 100}%`, transform: `translateX(${at > last / 2 ? "calc(-100% - 10px)" : "10px"})` }}>
              <p className="font-semibold">{taka(d.sales)}</p>
              <p className="text-soft">{dayLabel(d.day)}, {count(d.orders)} {d.orders === 1 ? "order" : "orders"}</p>
            </div>
          )}
        </div>
      </div>
      <details className="mt-2 text-[0.9375rem]">
        <summary className="link inline">Show as a table</summary>
        <div className="mt-2 max-h-72 overflow-y-auto border border-line"><table className="table">
          <thead><tr><th scope="col">Day</th><th scope="col" className="num">Orders</th><th scope="col" className="num">Sales</th></tr></thead>
          <tbody>{[...days].reverse().map((p) => <tr key={p.day}><td>{dayLabel(p.day)}</td><td className="num">{count(p.orders)}</td><td className="num">{taka(p.sales)}</td></tr>)}</tbody>
        </table></div>
      </details>
    </div>
  );
}

/** Ranked bars. Every bar carries its own label and value, so there's nothing to hover for. */
export function Bars({ rows }: { rows: { name: string; sales: number }[] }) {
  const max = Math.max(...rows.map((r) => r.sales), 1);
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="mb-1 flex justify-between gap-3 text-[0.9375rem]"><span>{r.name}</span><span className="font-medium tabular-nums">{taka(r.sales)}</span></div>
          <div className="h-3 rounded-r-[4px] bg-chart" style={{ width: `${Math.max(1, (r.sales / max) * 100)}%` }} />
        </li>
      ))}
    </ul>
  );
}
