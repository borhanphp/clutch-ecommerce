import type { EmailOtpType } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isConfigured } from "@/lib/env";
import { site } from "@/lib/site";
import { userClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation";

// Where links in confirmation and password emails land.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const go = (path: string) => Response.redirect(site.url + path, 303);
  if (isConfigured) {
    const supabase = await userClient();
    const code = q.get("code"), hash = q.get("token_hash"), type = q.get("type") as EmailOtpType | null;
    const result = code ? await supabase.auth.exchangeCodeForSession(code)
      : hash && type ? await supabase.auth.verifyOtp({ token_hash: hash, type }) : null;
    if (result && !result.error) return go(safeNext(q.get("next")));
  }
  return go("/login?expired=1");
}
