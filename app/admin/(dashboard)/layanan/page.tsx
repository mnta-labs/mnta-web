import { requireAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ServicesManager } from "@/components/admin/services-manager";

export default async function AdminServicesPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { data: services } = await supabase
    .from("services")
    .select("*")
    .order("group", { ascending: true })
    .order("sort_order", { ascending: true });

  return <ServicesManager initialServices={services ?? []} />;
}
