import { getSiteSettings } from "@/lib/data/public";
import { ImagesManager } from "@/components/admin/images-manager";

export default async function AdminImagesPage() {
  const settings = await getSiteSettings();
  return <ImagesManager initialImages={settings.images} />;
}
