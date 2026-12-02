import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseKey, supabaseUrl } from "@/lib/env";

/** Acts as the signed-in visitor. Row level security applies. */
export async function userClient() {
  const store = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components can't set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

const stateless = { auth: { persistSession: false, autoRefreshToken: false } };

/** Acts as an anonymous visitor, with no cookies, so results are safe to cache for everyone. */
export const publicClient = () => createClient(supabaseUrl, supabaseKey, stateless);

/** Bypasses row level security. Only for code that does its own checks. */
export function serviceClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(supabaseUrl, key, stateless);
}
