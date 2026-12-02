const number = new Intl.NumberFormat("en-IN"); // 1,25,000 grouping, as used in Bangladesh
export const taka = (n: number) => `৳${number.format(n)}`;
export const count = (n: number) => number.format(n);

/** Short form for chart axes and tiles: ৳950, ৳12.5K, ৳3.2L */
export function takaShort(n: number) {
  if (n >= 10_000_000) return `৳${+(n / 10_000_000).toFixed(1)}Cr`;
  if (n >= 100_000) return `৳${+(n / 100_000).toFixed(1)}L`;
  if (n >= 10_000) return `৳${+(n / 1_000).toFixed(1)}K`;
  return taka(n);
}

const tz = "Asia/Dhaka";
export const date = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso));
export const dayLabel = (ymd: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(ymd));

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

const sizeOrder = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];
export function bySize(a: string, b: string) {
  const i = sizeOrder.indexOf(a), j = sizeOrder.indexOf(b);
  if (i >= 0 && j >= 0) return i - j;
  if (i >= 0) return -1;
  if (j >= 0) return 1;
  return a.localeCompare(b, "en", { numeric: true });
}

export const statusLabel: Record<string, string> = {
  pending: "Pending", confirmed: "Confirmed", processing: "Packing", shipped: "Shipped",
  delivered: "Delivered", cancelled: "Cancelled", returned: "Returned",
};
export const departmentLabel: Record<string, string> = { men: "Men", women: "Women", unisex: "Men & women" };
