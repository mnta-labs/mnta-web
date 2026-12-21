import { requireAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MessagesInbox } from "@/components/admin/messages-inbox";

export default async function AdminMessagesPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { data: messages } = await supabase
    .from("contact_messages")
    .select("*")
    .order("created_at", { ascending: false });

  return <MessagesInbox initialMessages={messages ?? []} />;
}
