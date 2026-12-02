import type { Metadata } from "next";
import { PageHead } from "@/components/admin/page-head";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/catalog";
import { gatewayReady } from "@/lib/sslcommerz";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Settings" };

export default async function Page() {
  await requireAdmin();
  return <><PageHead title="Settings" /><SettingsForm settings={await getSettings()} gatewayReady={gatewayReady} /></>;
}
