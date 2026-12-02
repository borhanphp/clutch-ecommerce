"use client";

import { useSyncExternalStore } from "react";
import type { CartLine } from "./types";

// The bag lives on this device. It holds ids, quantities and what to show;
// checkout asks the database for real prices and stock.
const KEY = "clutch-bag-v1";
const EMPTY: CartLine[] = [];
let lines: CartLine[] | null = null;
const listeners = new Set<() => void>();

function read(): CartLine[] {
  if (lines) return lines;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    lines = Array.isArray(raw)
      ? raw.filter((l) => l && typeof l.variantId === "string" && Number.isInteger(l.quantity) && l.quantity > 0)
      : [];
  } catch {
    lines = [];
  }
  return lines;
}

function write(next: CartLine[]) {
  lines = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: keep it in memory */ }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { lines = null; listener(); } };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

const limit = (n: number, max: number) => Math.max(1, Math.min(n, max, 20));

export const cart = {
  add(line: Omit<CartLine, "quantity">, quantity: number) {
    const current = read();
    const existing = current.find((l) => l.variantId === line.variantId);
    write(existing
      ? current.map((l) => (l === existing ? { ...l, ...line, quantity: limit(l.quantity + quantity, line.max) } : l))
      : [...current, { ...line, quantity: limit(quantity, line.max) }]);
  },
  setQuantity: (id: string, n: number) =>
    write(read().map((l) => (l.variantId === id ? { ...l, quantity: limit(n, l.max) } : l))),
  remove: (id: string) => write(read().filter((l) => l.variantId !== id)),
  clear: () => write([]),
};

/** Asks the header to slide the bag open. */
export const OPEN_BAG = "bag:open";
export function addToBag(line: Omit<CartLine, "quantity">, quantity: number) {
  cart.add(line, quantity);
  window.dispatchEvent(new Event(OPEN_BAG));
}

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);

const never = () => () => {};
/** False while server HTML is showing, so an empty bag isn't announced before it has loaded. */
export const useCartReady = () => useSyncExternalStore(never, () => true, () => false);
