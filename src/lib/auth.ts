import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { isConfigured } from "./env";
import { userClient } from "./supabase/server";
import type { Profile } from "./types";

/** The signed-in person, verified against Supabase, or null. One lookup per request. */
export const getUser = cache(async (): Promise<Profile | null> => {
  await connection();
  if (!isConfigured) return null;
  const supabase = await userClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;
  const { data: profile } = await supabase
    .from("profiles").select("id, email, full_name, phone, role").eq("id", id).maybeSingle();
  return profile;
});

export async function requireUser(next = "/account") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Staff and admins only. Everyone else gets a 404, so the dashboard doesn't advertise itself. */
export async function requireStaff() {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role === "customer") notFound();
  return user;
}

export async function requireAdmin() {
  const user = await requireStaff();
  if (user.role !== "admin") notFound();
  return user;
}
