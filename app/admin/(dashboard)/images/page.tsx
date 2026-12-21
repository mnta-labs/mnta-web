import { requireAdmin } from "@/lib/auth";
import { getSiteSettings } from "@/lib/data/public";
import { ImagesManager } from "@/components/admin/images-manager";

export default async function AdminImagesPage() {
  await requireAdmin();
  const settings = await getSiteSettings();
  return <ImagesManager initialImages={settings.images} />;
}
