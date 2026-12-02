// npm run make-admin -- you@example.com
import { createClient } from "@supabase/supabase-js";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run make-admin -- you@example.com");
  process.exit(1);
}
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await db.from("profiles").update({ role: "admin" }).eq("email", email).select("email");
if (error) {
  console.error(error.message);
  process.exit(1);
}
if (!data.length) {
  console.error(`No account for ${email}. Sign up on the site first, then run this again.`);
  process.exit(1);
}
console.log(`${email} is now an admin.`);
