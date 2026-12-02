import { statusLabel } from "@/lib/format";
import type { OrderStatus, PaymentMethod, PaymentState } from "@/lib/types";

const tone: Record<OrderStatus, string> = {
  pending: "bg-marigold/35", confirmed: "bg-[#dfe5f5]", processing: "bg-[#dfe5f5]", shipped: "bg-[#dfe5f5]",
  delivered: "bg-[#d8ebe0]", cancelled: "bg-tile text-soft", returned: "bg-tile text-soft",
};
export const StatusTag = ({ status }: { status: OrderStatus }) => (
  <span className={`inline-block rounded-sm px-2 py-0.5 text-sm font-medium whitespace-nowrap ${tone[status]}`}>{statusLabel[status]}</span>
);

export function paymentText(method: PaymentMethod, state: PaymentState) {
  if (state === "refunded") return "Refunded";
  if (method === "cod") return state === "paid" ? "Cash collected" : "Cash on delivery";
  return state === "paid" ? "Paid online" : "Not paid yet";
}
