import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Bodoni_Moda } from "next/font/google";
import { site } from "@/lib/site";
import "./globals.css";

// Covers Latin, Bangla and ৳ in one family, with a width axis for headings.
const anek = Anek_Bangla({ variable: "--font-anek", subsets: ["latin", "bengali"], axes: ["wdth"], display: "swap" });

// Headlines in the storefront. Optical sizing keeps the hairlines legible when it is set small.
const bodoni = Bodoni_Moda({ variable: "--font-bodoni", subsets: ["latin"], axes: ["opsz"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: modern basics`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { siteName: site.name, type: "website", locale: "en_BD" },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anek.variable} ${bodoni.variable} antialiased`} data-scroll-behavior="smooth">
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
