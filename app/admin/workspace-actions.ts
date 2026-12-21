"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin, requirePmOrAdmin, requireWorkspaceUser } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/data/public";
import { createServerSupabaseClient, createServiceSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/admin/actions";
import type { IssuePriority, IssueState, WorkspaceRole } from "@/types/content";

// -----------------------------------------------------------------------------
// ACCOUNTS & ROLES (ADMIN ONLY)
// -----------------------------------------------------------------------------
const createAccountSchema = z.object({
  email: z.string().trim().email("Valid email (e.g. Gmail) is required."),
  full_name: z.string().trim().min(2, "Full name is required.").max(120),
  role: z.enum(["admin", "pm", "member"]),
  team_member_id: z.string().uuid().nullable().optional(),
  password: z.string().min(8, "Temporary password must be at least 8 characters.").max(128),
});

export async function createWorkspaceAccountAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();

  const teamMemberRaw = String(formData.get("team_member_id") ?? "").trim();
  const parsed = createAccountSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    full_name: String(formData.get("full_name") ?? ""),
    role: String(formData.get("role") ?? "member"),
    team_member_id: teamMemberRaw || null,
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid account data." };
  }

  let serviceClient;
  try {
    serviceClient = createServiceSupabaseClient();
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "SUPABASE_SERVICE_ROLE_KEY is required on the server to create accounts.",
    };
  }

  let targetUserId: string | null = null;

  const { data: created, error: authErr } = await serviceClient.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.full_name },
  });

  if (authErr || !created.user) {
    const isAlreadyRegistered =
      authErr?.message?.toLowerCase().includes("already been registered") ||
      authErr?.code === "email_exists";

    if (!isAlreadyRegistered) {
      return { ok: false, message: authErr?.message ?? "Failed to create Supabase Auth user." };
    }

    // Check if the user exists in auth.users (e.g. from an earlier attempt) but not in workspace_users
    const { data: listData, error: listErr } = await serviceClient.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    const existingAuthUser = !listErr
      ? listData.users.find((u) => u.email?.toLowerCase() === parsed.data.email.toLowerCase())
      : undefined;

    if (!existingAuthUser) {
      return { ok: false, message: authErr?.message ?? "User already registered in Auth." };
    }

    const { data: existingWs } = await serviceClient
      .from("workspace_users")
      .select("user_id")
      .eq("user_id", existingAuthUser.id)
      .maybeSingle();

    if (existingWs) {
      return {
        ok: false,
        message: "This email is already in Workspace Accounts. Edit their role or reset password below.",
      };
    }

    const { error: updateAuthErr } = await serviceClient.auth.admin.updateUserById(
      existingAuthUser.id,
      {
        password: parsed.data.password,
        email_confirm: true,
        user_metadata: { full_name: parsed.data.full_name },
      },
    );

    if (updateAuthErr) {
      return { ok: false, message: updateAuthErr.message };
    }

    targetUserId = existingAuthUser.id;
  } else {
    targetUserId = created.user.id;
  }

  const { error: wsErr } = await serviceClient.from("workspace_users").upsert({
    user_id: targetUserId,
    email: parsed.data.email,
    full_name: parsed.data.full_name,
    role: parsed.data.role,
    team_member_id: parsed.data.team_member_id ?? null,
    must_change_password: true,
    is_active: true,
  });

  if (wsErr) {
    return { ok: false, message: `User created in Auth, but workspace_users failed: ${wsErr.message}` };
  }

  if (parsed.data.role === "admin") {
    await serviceClient
      .from("admin_users")
      .upsert({ user_id: targetUserId }, { onConflict: "user_id" });
  }

  revalidatePath("/admin/accounts");
  return {
    ok: true,
    message: `Account created for ${parsed.data.email}. They must change their temporary password on first sign-in.`,
  };
}

export async function updateWorkspaceAccountAction(
  userId: string,
  role: WorkspaceRole,
  isActive: boolean,
  teamMemberId: string | null,
): Promise<ActionResult> {
  const adminUser = await requireAdmin();
  if (adminUser.id === userId && (!isActive || role !== "admin")) {
    return { ok: false, message: "You cannot deactivate or demote your own admin account." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("workspace_users")
    .update({ role, is_active: isActive, team_member_id: teamMemberId })
    .eq("user_id", userId);

  if (error) return { ok: false, message: error.message };

  try {
    const serviceClient = createServiceSupabaseClient();
    if (role === "admin" && isActive) {
      await serviceClient.from("admin_users").upsert({ user_id: userId }, { onConflict: "user_id" });
    } else {
      await serviceClient.from("admin_users").delete().eq("user_id", userId);
    }
  } catch {
    // Service role optional for non-admin sync if RLS covers workspace_users
  }

  revalidatePath("/admin/accounts");
  return { ok: true, message: "Account updated." };
}

export async function resetWorkspacePasswordAction(
  userId: string,
  tempPassword: string,
): Promise<ActionResult> {
  await requireAdmin();
  if (tempPassword.length < 8) {
    return { ok: false, message: "Temporary password must be at least 8 characters." };
  }

  let serviceClient;
  try {
    serviceClient = createServiceSupabaseClient();
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "SUPABASE_SERVICE_ROLE_KEY is missing.",
    };
  }

  const { error } = await serviceClient.auth.admin.updateUserById(userId, {
    password: tempPassword,
  });
  if (error) return { ok: false, message: error.message };

  await serviceClient
    .from("workspace_users")
    .update({ must_change_password: true })
    .eq("user_id", userId);

  revalidatePath("/admin/accounts");
  return {
    ok: true,
    message: "Temporary password reset. User will be forced to change it on next sign-in.",
  };
}

// -----------------------------------------------------------------------------
// PLANE WORKSPACE ISSUES & COMMENTS
// -----------------------------------------------------------------------------
const issueSchema = z.object({
  id: z.string().uuid().optional(),
  project_id: z.string().uuid(),
  title: z.string().trim().min(1, "Title is required.").max(240),
  description: z.string().trim().max(12000).default(""),
  state: z.enum(["backlog", "todo", "in_progress", "in_review", "done", "cancelled"]),
  priority: z.enum(["urgent", "high", "medium", "low", "none"]),
  assignee_id: z.string().uuid().nullable().optional(),
  milestone_id: z.string().uuid().nullable().optional(),
  deliverable_id: z.string().uuid().nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  due_date: z.string().trim().nullable().optional(),
});

export async function upsertProjectIssueAction(
  payload: {
    id?: string;
    project_id: string;
    project_slug: string;
    title: string;
    description?: string;
    state: IssueState;
    priority: IssuePriority;
    assignee_id?: string | null;
    milestone_id?: string | null;
    deliverable_id?: string | null;
    labels?: string[];
    due_date?: string | null;
  },
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const parsed = issueSchema.safeParse({
    ...payload,
    assignee_id: payload.assignee_id || null,
    milestone_id: payload.milestone_id || null,
    deliverable_id: payload.deliverable_id || null,
    due_date: payload.due_date || null,
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid issue data." };
  }

  const supabase = await createServerSupabaseClient();
  const data = {
    project_id: parsed.data.project_id,
    title: parsed.data.title,
    description: parsed.data.description,
    state: parsed.data.state,
    priority: parsed.data.priority,
    assignee_id: parsed.data.assignee_id ?? null,
    milestone_id: parsed.data.milestone_id ?? null,
    deliverable_id: parsed.data.deliverable_id ?? null,
    labels: parsed.data.labels,
    due_date: parsed.data.due_date || null,
  };

  if (parsed.data.id) {
    const { error } = await supabase.from("project_issues").update(data).eq("id", parsed.data.id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase
      .from("project_issues")
      .insert({ ...data, reporter_id: session.user.id });
    if (error) return { ok: false, message: error.message };
  }

  revalidatePath(`/admin/workspace/${payload.project_slug}`);
  revalidatePath("/admin/workspace");
  return { ok: true, message: parsed.data.id ? "Issue updated." : "Issue created." };
}

export async function updateIssueStateAction(
  issueId: string,
  state: IssueState,
  projectSlug: string,
): Promise<ActionResult> {
  await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_issues").update({ state }).eq("id", issueId);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/workspace/${projectSlug}`);
  revalidatePath("/admin/workspace");
  return { ok: true, message: "State updated." };
}

export async function deleteProjectIssueAction(
  issueId: string,
  projectSlug: string,
): Promise<ActionResult> {
  await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_issues").delete().eq("id", issueId);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/workspace/${projectSlug}`);
  revalidatePath("/admin/workspace");
  return { ok: true, message: "Issue deleted." };
}

export async function addIssueCommentAction(
  issueId: string,
  body: string,
  projectSlug: string,
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const trimmed = body.trim();
  if (!trimmed) return { ok: false, message: "Comment cannot be empty." };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("issue_comments").insert({
    issue_id: issueId,
    author_id: session.user.id,
    body: trimmed,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/workspace/${projectSlug}`);
  return { ok: true, message: "Comment added." };
}

// -----------------------------------------------------------------------------
// FUNDING SYNC FROM PROJECT WORKSPACE (PM & ADMIN)
// -----------------------------------------------------------------------------
export async function syncMilestoneProgressAction(
  milestoneId: string,
  progress: number,
  status: "planned" | "in_progress" | "completed",
  projectSlug: string,
): Promise<ActionResult> {
  await requirePmOrAdmin();
  const safeProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("funding_milestones")
    .update({ progress: status === "completed" ? 100 : safeProgress, status })
    .eq("id", milestoneId);

  if (error) return { ok: false, message: error.message };

  updateTag(CACHE_TAGS.funding);
  revalidatePath("/funding");
  revalidatePath(`/admin/workspace/${projectSlug}`);
  revalidatePath("/admin/funding");
  return { ok: true, message: "Funding milestone synced." };
}

export async function linkFundingProgramToProjectAction(
  programId: string,
  projectId: string | null,
  projectSlug: string,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("funding_programs")
    .update({ project_id: projectId })
    .eq("id", programId);

  if (error) return { ok: false, message: error.message };

  updateTag(CACHE_TAGS.funding);
  revalidatePath(`/admin/workspace/${projectSlug}`);
  revalidatePath("/admin/workspace");
  return { ok: true, message: "Funding program link updated." };
}
