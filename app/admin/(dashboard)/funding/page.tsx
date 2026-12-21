import { requirePmOrAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { FundingManager } from "@/components/admin/funding-manager";

export default async function AdminFundingPage() {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();

  const { data: program } = await supabase
    .from("funding_programs")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const programId = program?.id;

  const [
    { data: budgetItems },
    { data: milestones },
    { data: deliverables },
    { data: updates },
    { data: documents },
  ] = programId
    ? await Promise.all([
        supabase
          .from("funding_budget_items")
          .select("*")
          .eq("program_id", programId)
          .order("sort_order", { ascending: true }),
        supabase
          .from("funding_milestones")
          .select("*")
          .eq("program_id", programId)
          .order("sort_order", { ascending: true }),
        supabase
          .from("funding_deliverables")
          .select("*")
          .eq("program_id", programId)
          .order("sort_order", { ascending: true }),
        supabase
          .from("funding_updates")
          .select("*")
          .eq("program_id", programId)
          .order("published_at", { ascending: false }),
        supabase
          .from("funding_documents")
          .select("*")
          .eq("program_id", programId)
          .order("published_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];

  return (
    <FundingManager
      program={program ?? null}
      budgetItems={budgetItems ?? []}
      milestones={milestones ?? []}
      deliverables={deliverables ?? []}
      updates={updates ?? []}
      documents={documents ?? []}
    />
  );
}
