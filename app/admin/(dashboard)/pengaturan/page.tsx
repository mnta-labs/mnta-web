import { requireAdmin } from "@/lib/auth";
import { getSiteSettings } from "@/lib/data/public";
import { SettingsManager } from "@/components/admin/settings-manager";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await getSiteSettings();
  return <SettingsManager initialSettings={settings} />;
}
