// On Vercel, VERCEL_PROJECT_PRODUCTION_URL is the production domain (no scheme), set automatically.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const site = {
  name: "Clutch",
  description: "Everyday clothing for women. Honest fabrics, twelve good colours, delivered across Bangladesh.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000")).replace(/\/$/, ""),
};
