"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getWorkspaceSession, requireAdmin, requirePmOrAdmin, requireWorkspaceUser } from "@/lib/auth";
import {
  recordIssueHistoryEntries,
  runBoardAutomations,
} from "@/app/admin/jira-actions";
import { logAuditEvent, logLoginEvent } from "@/lib/audit";
import { CACHE_TAGS } from "@/lib/data/public";
import { sendResendWorkspaceInvite } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";
import { createR2PresignedUrl, isR2Configured } from "@/lib/r2";
import { teamMemberSchema } from "@/lib/validations/schemas";
import { createServerSupabaseClient, createServiceSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/admin/actions";
import type { IssuePriority, IssueState, WorkspaceRole } from "@/types/content";

export async function recordLoginEventAction(
  method: "password" | "magic_link" = "password",
): Promise<void> {
  const session = await getWorkspaceSession();
  if (!session) return;
  await logLoginEvent({
    userId: session.user.id,
    email: session.email,
    role: session.role,
    method,
  });
}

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

  let initialAvatarPath: string | null = null;
  if (parsed.data.team_member_id) {
    const { data: tm } = await serviceClient
      .from("team_members")
      .select("photo_path")
      .eq("id", parsed.data.team_member_id)
      .maybeSingle();
    initialAvatarPath = tm?.photo_path ?? null;
  }

  const { error: wsErr } = await serviceClient.from("workspace_users").upsert({
    user_id: targetUserId,
    email: parsed.data.email,
    full_name: parsed.data.full_name,
    role: parsed.data.role,
    team_member_id: parsed.data.team_member_id ?? null,
    avatar_path: initialAvatarPath,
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

  let emailNote = "";
  const sendInvite = formData.get("send_invite") === "on";
  if (sendInvite) {
    const resendRes = await sendResendWorkspaceInvite({
      toEmail: parsed.data.email,
      fullName: parsed.data.full_name,
      role: parsed.data.role,
      tempPassword: parsed.data.password,
    });

    if (resendRes.sent) {
      emailNote = " Invitation email with temporary credentials sent via Resend.";
    } else if (resendRes.provider === "none") {
      const supabase = await createServerSupabaseClient();
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: parsed.data.email,
        options: {
          emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/admin/change-password`,
          shouldCreateUser: false,
        },
      });
      emailNote = otpErr
        ? ` (Note: Supabase email failed: ${otpErr.message}. Share credentials manually.)`
        : " Sign-in link email sent via Supabase Auth.";
    } else {
      emailNote = ` (Note: Resend email failed: ${resendRes.error ?? "unknown"}. Share credentials manually.)`;
    }
  }

  revalidatePath("/admin/accounts");
  const adminSession = await requireWorkspaceUser();
  await logAuditEvent({
    actorId: adminSession.user.id,
    actorEmail: adminSession.email,
    actorName: adminSession.fullName,
    actorRole: adminSession.role,
    action: "account.created",
    entityType: "workspace_user",
    entityId: targetUserId,
    summary: `Created ${parsed.data.role.toUpperCase()} account for ${parsed.data.email}`,
  });
  return {
    ok: true,
    message: `Account created for ${parsed.data.email}.${emailNote}`,
  };
}

export async function resendWorkspaceInviteAction(userId: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const { data: wsUser } = await supabase
    .from("workspace_users")
    .select("email, full_name, role, is_active")
    .eq("user_id", userId)
    .maybeSingle();

  if (!wsUser || !wsUser.is_active) {
    return { ok: false, message: "Active workspace user not found." };
  }

  const resendRes = await sendResendWorkspaceInvite({
    toEmail: wsUser.email,
    fullName: wsUser.full_name || wsUser.email,
    role: wsUser.role,
  });

  if (resendRes.sent) {
    return { ok: true, message: `Invitation email sent to ${wsUser.email} via Resend.` };
  }

  const { error: otpErr } = await supabase.auth.signInWithOtp({
    email: wsUser.email,
    options: {
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/admin/change-password`,
      shouldCreateUser: false,
    },
  });

  if (otpErr) {
    return { ok: false, message: `Could not send login email: ${otpErr.message}` };
  }

  return { ok: true, message: `Sign-in link sent to ${wsUser.email} via Supabase Auth.` };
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
  const adminSession = await requireWorkspaceUser();
  await logAuditEvent({
    actorId: adminSession.user.id,
    actorEmail: adminSession.email,
    actorName: adminSession.fullName,
    actorRole: adminSession.role,
    action: "account.updated",
    entityType: "workspace_user",
    entityId: userId,
    summary: `Updated account role=${role}, active=${String(isActive)}`,
  });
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
  const adminSession = await requireWorkspaceUser();
  await logAuditEvent({
    actorId: adminSession.user.id,
    actorEmail: adminSession.email,
    actorName: adminSession.fullName,
    actorRole: adminSession.role,
    action: "account.password_reset",
    entityType: "workspace_user",
    entityId: userId,
    summary: `Reset temporary password for user ${userId}`,
  });
  return {
    ok: true,
    message: "Temporary password reset. User will be forced to change it on next sign-in.",
  };
}

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const R2_KEY_RE = /^projects\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,200}$/i;
const IMAGE_EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const teamProfileSyncSchema = teamMemberSchema.pick({
  bio: true,
  linkedin_url: true,
  github_url: true,
  instagram_url: true,
});

// -----------------------------------------------------------------------------
// NOTIFICATION HELPER
// -----------------------------------------------------------------------------
async function emitWorkspaceNotifications(params: {
  actorId: string;
  projectId: string | null;
  type: string;
  title: string;
  body?: string;
  linkUrl: string;
  recipientIds?: string[] | "all";
}) {
  try {
    const supabase = await createServerSupabaseClient();
    let targets: string[] = [];

    if (params.recipientIds === "all" || !params.recipientIds) {
      const { data: users } = await supabase
        .from("workspace_users")
        .select("user_id")
        .eq("is_active", true);
      targets = (users ?? []).map((u) => u.user_id);
    } else {
      targets = params.recipientIds;
    }

    const uniqueRecipients = Array.from(new Set(targets)).filter(
      (id) => id && id !== params.actorId,
    );
    if (uniqueRecipients.length === 0) return;

    await supabase.from("workspace_notifications").insert(
      uniqueRecipients.map((recipient_id) => ({
        recipient_id,
        actor_id: params.actorId,
        project_id: params.projectId,
        type: params.type,
        title: params.title,
        body: params.body ?? "",
        link_url: params.linkUrl,
      })),
    );
  } catch {
    // Non-blocking: notifications should never fail the primary action
  }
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
  issue_type: z.enum(["task", "epic", "incident", "dev_request", "bug"]).default("task"),
  severity: z.enum(["sev1", "sev2", "sev3", "sev4"]).nullable().optional(),
  story_points: z.coerce.number().int().min(0).max(100).default(0),
  sprint_id: z.string().uuid().nullable().optional(),
  github_issue_url: z
    .string()
    .trim()
    .refine((v) => !v || /^https:\/\/github\.com\/.+/i.test(v), "Invalid GitHub URL.")
    .nullable()
    .optional(),
  assignee_ids: z.array(z.string().uuid()).max(20).default([]),
  milestone_id: z.string().uuid().nullable().optional(),
  deliverable_id: z.string().uuid().nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  due_date: z.string().trim().nullable().optional(),
  parent_id: z.string().uuid().nullable().optional(),
  estimate_minutes: z.coerce.number().int().min(0).max(100_000).default(0),
  release_id: z.string().uuid().nullable().optional(),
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
    issue_type?: "task" | "epic" | "incident" | "dev_request" | "bug";
    severity?: "sev1" | "sev2" | "sev3" | "sev4" | null;
    story_points?: number;
    sprint_id?: string | null;
    github_issue_url?: string | null;
    assignee_id?: string | null;
    assignee_ids?: string[];
    milestone_id?: string | null;
    deliverable_id?: string | null;
    labels?: string[];
    due_date?: string | null;
    parent_id?: string | null;
    estimate_minutes?: number;
    release_id?: string | null;
  },
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const normalizedAssignees =
    payload.assignee_ids && payload.assignee_ids.length > 0
      ? payload.assignee_ids
      : payload.assignee_id
        ? [payload.assignee_id]
        : [];

  const parsed = issueSchema.safeParse({
    ...payload,
    severity: payload.severity || null,
    sprint_id: payload.sprint_id || null,
    github_issue_url: payload.github_issue_url || null,
    assignee_ids: Array.from(new Set(normalizedAssignees)),
    milestone_id: payload.milestone_id || null,
    deliverable_id: payload.deliverable_id || null,
    due_date: payload.due_date || null,
    parent_id: payload.parent_id && payload.parent_id !== payload.id ? payload.parent_id : null,
    estimate_minutes: payload.estimate_minutes ?? 0,
    release_id: payload.release_id || null,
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
    issue_type: parsed.data.issue_type,
    severity: parsed.data.issue_type === "incident" ? (parsed.data.severity ?? "sev2") : null,
    story_points: parsed.data.story_points,
    sprint_id: parsed.data.sprint_id ?? null,
    github_issue_url: parsed.data.github_issue_url ?? null,
    assignee_id: parsed.data.assignee_ids[0] ?? null,
    assignee_ids: parsed.data.assignee_ids,
    milestone_id: parsed.data.milestone_id ?? null,
    deliverable_id: parsed.data.deliverable_id ?? null,
    labels: parsed.data.labels,
    due_date: parsed.data.due_date || null,
    parent_id: parsed.data.parent_id ?? null,
    estimate_minutes: parsed.data.estimate_minutes,
    release_id: parsed.data.release_id ?? null,
  };

  const linkUrl = `/admin/workspace/${payload.project_slug}`;

  if (parsed.data.id) {
    const { data: prevIssue } = await supabase
      .from("project_issues")
      .select("state, priority, title, assignee_ids, parent_id, release_id, estimate_minutes")
      .eq("id", parsed.data.id)
      .maybeSingle();

    const { error } = await supabase.from("project_issues").update(data).eq("id", parsed.data.id);
    if (error) return { ok: false, message: error.message };

    if (prevIssue) {
      const historyRows: Array<{
        issue_id: string;
        project_id: string;
        actor_id: string;
        actor_name: string;
        field_name: string;
        old_value: string | null;
        new_value: string | null;
      }> = [];

      if (prevIssue.state !== parsed.data.state) {
        historyRows.push({
          issue_id: parsed.data.id,
          project_id: parsed.data.project_id,
          actor_id: session.user.id,
          actor_name: session.fullName,
          field_name: "state",
          old_value: prevIssue.state,
          new_value: parsed.data.state,
        });
      }
      if (prevIssue.priority !== parsed.data.priority) {
        historyRows.push({
          issue_id: parsed.data.id,
          project_id: parsed.data.project_id,
          actor_id: session.user.id,
          actor_name: session.fullName,
          field_name: "priority",
          old_value: prevIssue.priority,
          new_value: parsed.data.priority,
        });
      }
      if (prevIssue.title !== parsed.data.title) {
        historyRows.push({
          issue_id: parsed.data.id,
          project_id: parsed.data.project_id,
          actor_id: session.user.id,
          actor_name: session.fullName,
          field_name: "title",
          old_value: prevIssue.title,
          new_value: parsed.data.title,
        });
      }
      if ((prevIssue.estimate_minutes ?? 0) !== parsed.data.estimate_minutes) {
        historyRows.push({
          issue_id: parsed.data.id,
          project_id: parsed.data.project_id,
          actor_id: session.user.id,
          actor_name: session.fullName,
          field_name: "estimate",
          old_value: `${prevIssue.estimate_minutes ?? 0}m`,
          new_value: `${parsed.data.estimate_minutes}m`,
        });
      }
      await recordIssueHistoryEntries(historyRows);

      await runBoardAutomations({
        projectId: parsed.data.project_id,
        projectSlug: payload.project_slug,
        issueId: parsed.data.id,
        actorId: session.user.id,
        actorName: session.fullName,
        newState: parsed.data.state,
        parentId: data.parent_id,
        assignedCount: parsed.data.assignee_ids.length,
      });
    }

    if (prevIssue && prevIssue.state !== parsed.data.state) {
      const stateLabel = parsed.data.state.replace("_", " ").toUpperCase();
      await emitWorkspaceNotifications({
        actorId: session.user.id,
        projectId: parsed.data.project_id,
        type: "issue_state_changed",
        title: `Issue moved to ${stateLabel}: ${parsed.data.title}`,
        body: `${session.fullName} changed status in ${payload.project_slug}`,
        linkUrl,
        recipientIds: "all",
      });
    }

    const prevSet = new Set(prevIssue?.assignee_ids ?? []);
    const newlyAssigned = parsed.data.assignee_ids.filter((id) => !prevSet.has(id));
    if (newlyAssigned.length > 0) {
      await emitWorkspaceNotifications({
        actorId: session.user.id,
        projectId: parsed.data.project_id,
        type: "issue_assigned",
        title: `Assigned to you: ${parsed.data.title}`,
        body: `${session.fullName} assigned you an issue in ${payload.project_slug}`,
        linkUrl,
        recipientIds: newlyAssigned,
      });
    }
  } else {
    const { error } = await supabase
      .from("project_issues")
      .insert({ ...data, reporter_id: session.user.id });
    if (error) return { ok: false, message: error.message };

    await emitWorkspaceNotifications({
      actorId: session.user.id,
      projectId: parsed.data.project_id,
      type: "issue_created",
      title: `New issue (${parsed.data.state.replace("_", " ")}): ${parsed.data.title}`,
      body: `${session.fullName} created an issue in ${payload.project_slug}`,
      linkUrl,
      recipientIds: "all",
    });

    if (parsed.data.assignee_ids.length > 0) {
      await emitWorkspaceNotifications({
        actorId: session.user.id,
        projectId: parsed.data.project_id,
        type: "issue_assigned",
        title: `Assigned to you: ${parsed.data.title}`,
        body: `${session.fullName} assigned you a new issue in ${payload.project_slug}`,
        linkUrl,
        recipientIds: parsed.data.assignee_ids,
      });
    }
  }

  revalidatePath(linkUrl);
  revalidatePath("/admin/workspace");
  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: parsed.data.id ? "issue.updated" : "issue.created",
    entityType: "project_issue",
    entityId: parsed.data.id ?? parsed.data.project_id,
    summary: `${parsed.data.id ? "Updated" : "Created"} issue "${parsed.data.title}" (${parsed.data.state}) in ${payload.project_slug}`,
  });
  return { ok: true, message: parsed.data.id ? "Issue updated." : "Issue created." };
}

export async function updateIssueStateAction(
  issueId: string,
  state: IssueState,
  projectSlug: string,
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { data: issue } = await supabase
    .from("project_issues")
    .select("title, project_id, state, parent_id")
    .eq("id", issueId)
    .maybeSingle();

  const { error } = await supabase.from("project_issues").update({ state }).eq("id", issueId);
  if (error) return { ok: false, message: error.message };

  if (issue && issue.state !== state) {
    await recordIssueHistoryEntries([
      {
        issue_id: issueId,
        project_id: issue.project_id,
        actor_id: session.user.id,
        actor_name: session.fullName,
        field_name: "state",
        old_value: issue.state,
        new_value: state,
      },
    ]);

    await runBoardAutomations({
      projectId: issue.project_id,
      projectSlug,
      issueId,
      actorId: session.user.id,
      actorName: session.fullName,
      newState: state,
      parentId: issue.parent_id,
    });

    const stateLabel = state.replace("_", " ").toUpperCase();
    await emitWorkspaceNotifications({
      actorId: session.user.id,
      projectId: issue.project_id,
      type: "issue_state_changed",
      title: `Issue moved to ${stateLabel}: ${issue.title}`,
      body: `${session.fullName} updated issue status in ${projectSlug}`,
      linkUrl: `/admin/workspace/${projectSlug}`,
      recipientIds: "all",
    });
  }

  revalidatePath(`/admin/workspace/${projectSlug}`);
  revalidatePath("/admin/workspace");
  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "issue.state_changed",
    entityType: "project_issue",
    entityId: issueId,
    summary: `Moved "${issue?.title ?? issueId}" to ${state} in ${projectSlug}`,
  });
  return { ok: true, message: "State updated." };
}

export async function deleteProjectIssueAction(
  issueId: string,
  projectSlug: string,
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_issues").delete().eq("id", issueId);
  if (error) return { ok: false, message: error.message };
  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "issue.deleted",
    entityType: "project_issue",
    entityId: issueId,
    summary: `Deleted issue ${issueId} from ${projectSlug}`,
  });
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
  const { data: issue } = await supabase
    .from("project_issues")
    .select("title, project_id")
    .eq("id", issueId)
    .maybeSingle();

  const { error } = await supabase.from("issue_comments").insert({
    issue_id: issueId,
    author_id: session.user.id,
    body: trimmed,
  });

  if (error) return { ok: false, message: error.message };

  if (issue) {
    await emitWorkspaceNotifications({
      actorId: session.user.id,
      projectId: issue.project_id,
      type: "issue_comment",
      title: `New comment on: ${issue.title}`,
      body: `${session.fullName}: ${trimmed.slice(0, 120)}`,
      linkUrl: `/admin/workspace/${projectSlug}`,
      recipientIds: "all",
    });
  }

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

// -----------------------------------------------------------------------------
// SELF-SERVICE PROFILE (ALL WORKSPACE ROLES)
// -----------------------------------------------------------------------------
export async function updateMyProfileAction(formData: FormData): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const fullName = String(formData.get("full_name") ?? "").trim();
  if (fullName.length < 2 || fullName.length > 120) {
    return { ok: false, message: "Full name must be between 2 and 120 characters." };
  }

  let avatarPath: string | null = null;
  const photoFile = formData.get("photo");

  if (photoFile instanceof File && photoFile.size > 0) {
    if (photoFile.size > 5 * 1024 * 1024) {
      return { ok: false, message: "Photo must be 5 MB or smaller." };
    }
    const ext = IMAGE_EXT_BY_MIME[photoFile.type];
    if (!ext) {
      return { ok: false, message: "Photo must be a JPG, PNG, WebP, or AVIF image." };
    }
    const fileName = `avatars/${session.user.id}-${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("team-photos")
      .upload(fileName, photoFile, { contentType: photoFile.type, upsert: false });

    if (uploadErr) {
      return { ok: false, message: `Photo upload failed: ${uploadErr.message}` };
    }
    avatarPath = fileName;
  }

  const { error: rpcErr } = await supabase.rpc("update_my_workspace_profile", {
    p_full_name: fullName,
    p_avatar_path: avatarPath,
  });

  if (rpcErr) {
    return { ok: false, message: rpcErr.message };
  }

  // Optionally sync linked team_members profile if requested
  const syncToTeam = formData.get("sync_to_team") === "on";
  if (syncToTeam && session.teamMemberId) {
    try {
      const serviceClient = createServiceSupabaseClient();
      const parsedTeam = teamProfileSyncSchema.safeParse({
        bio: String(formData.get("bio") ?? ""),
        linkedin_url: String(formData.get("linkedin_url") ?? ""),
        github_url: String(formData.get("github_url") ?? ""),
        instagram_url: String(formData.get("instagram_url") ?? ""),
      });
      if (!parsedTeam.success) {
        return {
          ok: false,
          message: `Workspace profile saved, but the studio team profile was not updated: ${parsedTeam.error.issues[0]?.message ?? "invalid link"}`,
        };
      }
      const bio = parsedTeam.data.bio || null;
      const linkedin = parsedTeam.data.linkedin_url ?? null;
      const github = parsedTeam.data.github_url ?? null;
      const instagram = parsedTeam.data.instagram_url ?? null;

      await serviceClient
        .from("team_members")
        .update({
          name: fullName,
          ...(avatarPath ? { photo_path: avatarPath } : {}),
          bio,
          linkedin_url: linkedin,
          github_url: github,
          instagram_url: instagram,
        })
        .eq("id", session.teamMemberId);

      updateTag(CACHE_TAGS.team);
      revalidatePath("/");
    } catch {
      // Ignore if service role key is not configured; workspace profile is still saved
    }
  }

  revalidatePath("/admin/profile");
  revalidatePath("/admin/workspace");
  return { ok: true, message: "Profile updated." };
}

export async function syncMyProfileFromTeamAction(): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  if (!session.teamMemberId) {
    return { ok: false, message: "Your account is not linked to a studio team profile yet." };
  }

  const supabase = await createServerSupabaseClient();
  const { data: teamMember, error } = await supabase
    .from("team_members")
    .select("name, photo_path")
    .eq("id", session.teamMemberId)
    .maybeSingle();

  if (error || !teamMember) {
    return { ok: false, message: "Could not load linked studio team profile." };
  }

  const { error: rpcErr } = await supabase.rpc("update_my_workspace_profile", {
    p_full_name: teamMember.name,
    p_avatar_path: teamMember.photo_path,
  });

  if (rpcErr) {
    return { ok: false, message: rpcErr.message };
  }

  revalidatePath("/admin/profile");
  revalidatePath("/admin/workspace");
  return { ok: true, message: `Synced name and photo from ${teamMember.name}.` };
}

// -----------------------------------------------------------------------------
// PROJECT DOCUMENTS & FILES VAULT (EXTERNAL LINKS + CLOUDFLARE R2)
// -----------------------------------------------------------------------------
const projectDocumentSchema = z.object({
  project_id: z.string().uuid(),
  title: z.string().trim().min(1, "Document title is required.").max(200),
  category: z.enum(["gdd", "design", "build", "legal_funding", "reference", "general"]),
  storage_provider: z.enum(["external_link", "r2"]),
  url: z.string().trim().min(1, "URL or file key is required.").max(2000),
  file_size_label: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(1000).default(""),
});

export async function createProjectDocumentAction(payload: {
  project_id: string;
  project_slug: string;
  title: string;
  category: "gdd" | "design" | "build" | "legal_funding" | "reference" | "general";
  storage_provider: "external_link" | "r2";
  url: string;
  file_size_label?: string | null;
  notes?: string;
}): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const parsed = projectDocumentSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid document data." };
  }

  if (
    parsed.data.storage_provider === "external_link" &&
    !/^https?:\/\/.+/.test(parsed.data.url)
  ) {
    return { ok: false, message: "External link must start with http:// or https://" };
  }

  if (
    parsed.data.storage_provider === "r2" &&
    !parsed.data.url.startsWith(`projects/${parsed.data.project_id}/`)
  ) {
    return { ok: false, message: "Invalid file reference for this project." };
  }
  if (parsed.data.storage_provider === "r2" && !R2_KEY_RE.test(parsed.data.url)) {
    return { ok: false, message: "Invalid file reference." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_documents").insert({
    project_id: parsed.data.project_id,
    title: parsed.data.title,
    category: parsed.data.category,
    storage_provider: parsed.data.storage_provider,
    url: parsed.data.url,
    file_size_label: parsed.data.file_size_label || null,
    notes: parsed.data.notes,
    uploaded_by: session.user.id,
  });

  if (error) return { ok: false, message: error.message };

  revalidatePath(`/admin/workspace/${payload.project_slug}`);
  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "document.added",
    entityType: "project_document",
    entityId: parsed.data.project_id,
    summary: `Added document "${parsed.data.title}" (${parsed.data.storage_provider}) to ${payload.project_slug}`,
  });
  return { ok: true, message: "Document saved to project vault." };
}

export async function deleteProjectDocumentAction(
  id: string,
  projectSlug: string,
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_documents").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "document.deleted",
    entityType: "project_document",
    entityId: id,
    summary: `Deleted document ${id} from ${projectSlug}`,
  });
  revalidatePath(`/admin/workspace/${projectSlug}`);
  return { ok: true, message: "Document removed." };
}

export async function getR2UploadUrlAction(
  projectId: string,
  fileName: string,
  fileSizeBytes?: number,
): Promise<{ ok: boolean; uploadUrl?: string; objectKey?: string; message?: string }> {
  await requireWorkspaceUser();
  if (!isR2Configured()) {
    return { ok: false, message: "Cloudflare R2 is not configured." };
  }
  if (!UUID_RE.test(projectId)) {
    return { ok: false, message: "Invalid project." };
  }
  if (
    typeof fileSizeBytes !== "number" ||
    !Number.isFinite(fileSizeBytes) ||
    fileSizeBytes <= 0 ||
    fileSizeBytes > MAX_UPLOAD_BYTES
  ) {
    return { ok: false, message: "File must be between 1 byte and 25 MB." };
  }
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.{2,}/g, ".").slice(-120);
  const objectKey = `projects/${projectId}/${Date.now()}-${safeName}`;
  // Content-Length is part of the signature, so the 25 MB cap is enforced by R2 itself.
  const uploadUrl = createR2PresignedUrl("PUT", objectKey, 900, Math.floor(fileSizeBytes));
  if (!uploadUrl) {
    return { ok: false, message: "Failed to generate R2 upload URL." };
  }
  return { ok: true, uploadUrl, objectKey };
}

export async function getR2DownloadUrlAction(
  objectKey: string,
): Promise<{ ok: boolean; downloadUrl?: string; message?: string }> {
  await requireWorkspaceUser();
  if (!R2_KEY_RE.test(objectKey)) {
    return { ok: false, message: "Invalid file reference." };
  }
  // Only sign downloads for files that are registered in the project vault.
  const supabase = await createServerSupabaseClient();
  const { data: doc } = await supabase
    .from("project_documents")
    .select("id")
    .eq("storage_provider", "r2")
    .eq("url", objectKey)
    .maybeSingle();
  if (!doc) {
    return { ok: false, message: "File not found." };
  }
  const downloadUrl = createR2PresignedUrl("GET", objectKey, 300);
  if (!downloadUrl) {
    return { ok: false, message: "Cloudflare R2 is not configured." };
  }
  return { ok: true, downloadUrl };
}

// -----------------------------------------------------------------------------
// TEAM-ONLY PROJECT CHAT (NO PRIVATE DMs)
// -----------------------------------------------------------------------------
export async function sendProjectMessageAction(
  projectId: string,
  projectSlug: string,
  body: string,
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const trimmed = body.trim();
  if (!trimmed) {
    return { ok: false, message: "Message cannot be empty." };
  }
  if (trimmed.length > 4000) {
    return { ok: false, message: "Message must be 4000 characters or fewer." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_messages").insert({
    project_id: projectId,
    author_id: session.user.id,
    body: trimmed,
  });

  if (error) return { ok: false, message: error.message };

  // Detect @mentions and notify tagged users + team
  const { data: wsUsers } = await supabase
    .from("workspace_users")
    .select("user_id, full_name, email")
    .eq("is_active", true);

  const lowerBody = trimmed.toLowerCase();
  const mentionedIds: string[] = [];
  const otherIds: string[] = [];

  for (const u of wsUsers ?? []) {
    if (u.user_id === session.user.id) continue;
    const nameHandle = u.full_name ? `@${u.full_name.toLowerCase()}` : "";
    const emailHandle = `@${(u.email.split("@")[0] ?? "").toLowerCase()}`;
    const firstWordHandle = u.full_name
      ? `@${u.full_name.split(/\s+/)[0]?.toLowerCase()}`
      : "";

    const isMentioned =
      (nameHandle && lowerBody.includes(nameHandle)) ||
      (emailHandle && lowerBody.includes(emailHandle)) ||
      (firstWordHandle && lowerBody.includes(firstWordHandle)) ||
      lowerBody.includes("@all");

    if (isMentioned) {
      mentionedIds.push(u.user_id);
    } else {
      otherIds.push(u.user_id);
    }
  }

  const linkUrl = `/admin/workspace/${projectSlug}`;
  if (mentionedIds.length > 0) {
    await emitWorkspaceNotifications({
      actorId: session.user.id,
      projectId,
      type: "chat_mention",
      title: `${session.fullName} tagged you in ${projectSlug}`,
      body: trimmed.slice(0, 140),
      linkUrl,
      recipientIds: mentionedIds,
    });
  }
  if (otherIds.length > 0) {
    await emitWorkspaceNotifications({
      actorId: session.user.id,
      projectId,
      type: "chat_message",
      title: `New team message in ${projectSlug}`,
      body: `${session.fullName}: ${trimmed.slice(0, 120)}`,
      linkUrl,
      recipientIds: otherIds,
    });
  }

  revalidatePath(linkUrl);
  return { ok: true, message: "Message sent." };
}

// -----------------------------------------------------------------------------
// WORKSPACE NOTIFICATIONS
// -----------------------------------------------------------------------------
export async function markNotificationReadAction(notificationId: string): Promise<void> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  await supabase
    .from("workspace_notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("recipient_id", session.user.id);
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  await supabase
    .from("workspace_notifications")
    .update({ is_read: true })
    .eq("recipient_id", session.user.id)
    .eq("is_read", false);
}

// -----------------------------------------------------------------------------
// PROJECT WHITEBOARD
// -----------------------------------------------------------------------------
export async function saveProjectWhiteboardAction(
  projectId: string,
  projectSlug: string,
  strokes: unknown[],
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const { error } = await supabase.from("project_whiteboards").upsert(
    {
      project_id: projectId,
      snapshot_data: strokes as never,
      updated_by: session.user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "project_id" },
  );

  if (error) return { ok: false, message: error.message };

  revalidatePath(`/admin/workspace/${projectSlug}`);
  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "whiteboard.saved",
    entityType: "project_whiteboard",
    entityId: projectId,
    summary: `Saved whiteboard (${strokes.length} strokes) in ${projectSlug}`,
  });
  return { ok: true, message: "Whiteboard saved." };
}
