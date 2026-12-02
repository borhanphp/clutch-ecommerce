export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Until keys are added the storefront shows the sample catalogue, read only. */
export const isConfigured = Boolean(supabaseUrl && supabaseKey);
