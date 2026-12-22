import { notFound } from "next/navigation";
import { requireWorkspaceUser } from "@/lib/auth";
import { isR2Configured } from "@/lib/r2";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { PlaneWorkspace } from "@/components/admin/plane-workspace";

interface WorkspaceProjectPageProps {
  params: Promise<{ slug: string }>;
}

export default async function WorkspaceProjectPage({ params }: WorkspaceProjectPageProps) {
  const { slug } = await params;
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const [
    { data: project },
    { data: workspaceUsers },
    { data: allFundingPrograms },
  ] = await Promise.all([
    supabase.from("projects").select("*").eq("slug", slug).maybeSingle(),
    supabase
      .from("workspace_users")
      .select("*")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
    supabase.from("funding_programs").select("*").order("updated_at", { ascending: false }),
  ]);

  if (!project) {
    notFound();
  }

  const [
    { data: issues },
    { data: documents },
    { data: projectMessages },
    { data: whiteboard },
    { data: sprints },
    { data: releases },
    { data: issueLinks },
    { data: worklogs },
    { data: issueHistory },
    { data: issueAttachments },
  ] =
    await Promise.all([
      supabase
        .from("project_issues")
        .select("*")
        .eq("project_id", project.id)
        .order("sort_order", { ascending: true })
        .order("sequence_id", { ascending: false }),
      supabase
        .from("project_documents")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("project_messages")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: true })
        .limit(200),
      supabase
        .from("project_whiteboards")
        .select("*")
        .eq("project_id", project.id)
        .maybeSingle(),
      supabase
        .from("project_sprints")
        .select("*")
        .eq("project_id", project.id)
        .order("start_date", { ascending: false }),
      supabase
        .from("project_releases")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("issue_links")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("issue_worklogs")
        .select("*")
        .eq("project_id", project.id)
        .order("logged_date", { ascending: false }),
      supabase
        .from("issue_history")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("issue_attachments")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
    ]);

  const issueIds = (issues ?? []).map((i) => i.id);
  const { data: comments } =
    issueIds.length > 0
      ? await supabase
          .from("issue_comments")
          .select("*")
          .in("issue_id", issueIds)
          .order("created_at", { ascending: true })
      : { data: [] };

  const linkedFunding =
    (allFundingPrograms ?? []).find((fp) => fp.project_id === project.id) ??
    (allFundingPrograms ?? []).find(
      (fp) => fp.project_name.toLowerCase() === project.title.toLowerCase(),
    ) ??
    null;

  const [
    { data: milestones },
    { data: deliverables },
    { data: updates },
    { data: budgetItems },
  ] = linkedFunding
    ? await Promise.all([
        supabase
          .from("funding_milestones")
          .select("*")
          .eq("program_id", linkedFunding.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("funding_deliverables")
          .select("*")
          .eq("program_id", linkedFunding.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("funding_updates")
          .select("*")
          .eq("program_id", linkedFunding.id)
          .order("published_at", { ascending: false }),
        supabase
          .from("funding_budget_items")
          .select("*")
          .eq("program_id", linkedFunding.id)
          .order("sort_order", { ascending: true }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  return (
    <PlaneWorkspace
      project={project}
      initialIssues={issues ?? []}
      initialComments={comments ?? []}
      workspaceUsers={workspaceUsers ?? []}
      currentUser={{ id: session.user.id, role: session.role, fullName: session.fullName }}
      fundingProgram={linkedFunding}
      allFundingPrograms={allFundingPrograms ?? []}
      milestones={milestones ?? []}
      deliverables={deliverables ?? []}
      updates={updates ?? []}
      budgetItems={budgetItems ?? []}
      initialDocuments={documents ?? []}
      initialMessages={projectMessages ?? []}
      initialWhiteboard={Array.isArray(whiteboard?.snapshot_data) ? whiteboard.snapshot_data : []}
      initialSprints={sprints ?? []}
      initialReleases={releases ?? []}
      initialIssueLinks={issueLinks ?? []}
      initialWorklogs={worklogs ?? []}
      initialHistory={issueHistory ?? []}
      initialAttachments={issueAttachments ?? []}
      r2Enabled={isR2Configured()}
    />
  );
}
