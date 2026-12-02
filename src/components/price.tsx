import { taka } from "@/lib/format";

export function Price({ price, was, className = "" }: { price: number; was?: number | null; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <span className={was ? "font-semibold text-sale" : ""}>{taka(price)}</span>
      {was && <s className="text-soft"><span className="sr-only">Was </span>{taka(was)}</s>}
    </span>
  );
}
