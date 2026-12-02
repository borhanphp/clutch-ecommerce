import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { sweepExpired } from "@/lib/orders";

// Call every few minutes with: Authorization: Bearer $CRON_SECRET
export async function GET(request: Request) {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await sweepExpired();
  if (result.expired) revalidateTag("catalog", "max");
  return Response.json(result);
}
