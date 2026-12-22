"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { requirePmOrAdmin, requireWorkspaceUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/admin/actions";
import type { IssuePriority, IssueType } from "@/types/content";

const sprintSchema = z.object({
  id: z.string().uuid().optional(),
  project_id: z.string().uuid(),
  name: z.string().trim().min(1, "Sprint name is required.").max(120),
  goal: z.string().trim().max(500).default(""),
  start_date: z.string().trim().min(4),
  end_date: z.string().trim().min(4),
  status: z.enum(["planned", "active", "completed"]),
});

export async function upsertProjectSprintAction(payload: {
  id?: string;
  project_id: string;
  project_slug: string;
  name: string;
  goal?: string;
  start_date: string;
  end_date: string;
  status: "planned" | "active" | "completed";
}): Promise<ActionResult> {
  const session = await requirePmOrAdmin();
  const parsed = sprintSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid sprint data." };
  }
  if (parsed.data.end_date < parsed.data.start_date) {
    return { ok: false, message: "End date must be on or after start date." };
  }

  const supabase = await createServerSupabaseClient();
  const data = {
    project_id: parsed.data.project_id,
    name: parsed.data.name,
    goal: parsed.data.goal,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date,
    status: parsed.data.status,
  };

  if (parsed.data.id) {
    const { error } = await supabase.from("project_sprints").update(data).eq("id", parsed.data.id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("project_sprints").insert(data);
    if (error) return { ok: false, message: error.message };
  }

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: parsed.data.id ? "sprint.updated" : "sprint.created",
    entityType: "project_sprint",
    entityId: parsed.data.id ?? parsed.data.project_id,
    summary: `${parsed.data.id ? "Updated" : "Created"} sprint "${parsed.data.name}" (${parsed.data.status}) in ${payload.project_slug}`,
  });

  revalidatePath(`/admin/workspace/${payload.project_slug}`);
  return { ok: true, message: parsed.data.id ? "Sprint updated." : "Sprint created." };
}

export async function deleteProjectSprintAction(
  id: string,
  projectSlug: string,
): Promise<ActionResult> {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_sprints").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  revalidatePath(`/admin/workspace/${projectSlug}`);
  return { ok: true, message: "Sprint deleted." };
}

function normalizeGithubRepo(raw: string): string | null {
  const trimmed = raw.trim().replace(/\.git$/i, "").replace(/\/+$/, "");
  if (!trimmed) return null;
  const match = trimmed.match(/^(?:https?:\/\/github\.com\/)?([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)$/);
  return match?.[1] ?? null;
}

export async function linkProjectGithubRepoAction(
  projectId: string,
  projectSlug: string,
  repoInput: string,
): Promise<ActionResult> {
  const session = await requirePmOrAdmin();
  const trimmed = repoInput.trim();
  const normalized = trimmed ? normalizeGithubRepo(trimmed) : null;

  if (trimmed && !normalized) {
    return {
      ok: false,
      message: "Enter a valid GitHub repo like owner/repo or https://github.com/owner/repo",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("projects")
    .update({ github_repo: normalized })
    .eq("id", projectId);

  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "project.github_linked",
    entityType: "project",
    entityId: projectId,
    summary: normalized
      ? `Linked GitHub repo ${normalized} to ${projectSlug}`
      : `Unlinked GitHub repo from ${projectSlug}`,
  });

  revalidatePath(`/admin/workspace/${projectSlug}`);
  return {
    ok: true,
    message: normalized ? `Linked to ${normalized}.` : "GitHub repo unlinked.",
  };
}

export interface GithubRepoItem {
  number: number;
  title: string;
  html_url: string;
  state: string;
  is_pr: boolean;
  labels: string[];
  user_login: string;
  created_at: string;
}

export async function fetchGithubRepoItemsAction(
  repo: string,
): Promise<{ ok: boolean; items: GithubRepoItem[]; message?: string }> {
  await requireWorkspaceUser();
  const cleanRepo = normalizeGithubRepo(repo);
  if (!cleanRepo) {
    return { ok: false, items: [], message: "Invalid GitHub repository." };
  }

  const token = process.env.GITHUB_TOKEN?.trim();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "mnta-web-workspace",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${cleanRepo}/issues?state=open&per_page=25`,
      { headers, cache: "no-store" },
    );
    if (!res.ok) {
      let message = `GitHub API returned ${res.status}.`;
      if (res.status === 404) {
        message = token
          ? "Repository not found (404). GITHUB_TOKEN is configured, so verify the token has access to this repository/organization (classic `repo` scope or fine-grained Issues/PRs read + Org approval) and that the repo slug is exact."
          : "Repository not found (if private, add GITHUB_TOKEN env var and redeploy).";
      } else if (res.status === 401) {
        message = "GitHub authentication failed (401). Check that GITHUB_TOKEN is valid and not expired.";
      } else if (res.status === 403) {
        message = "GitHub access denied or rate-limited (403). Check GITHUB_TOKEN permissions.";
      }
      return {
        ok: false,
        items: [],
        message,
      };
    }

    const raw = (await res.json()) as Array<{
      number: number;
      title: string;
      html_url: string;
      state: string;
      pull_request?: unknown;
      labels?: Array<{ name?: string }>;
      user?: { login?: string };
      created_at: string;
    }>;

    const items: GithubRepoItem[] = raw.map((it) => ({
      number: it.number,
      title: it.title,
      html_url: it.html_url,
      state: it.state,
      is_pr: Boolean(it.pull_request),
      labels: (it.labels ?? []).map((l) => l.name ?? "").filter(Boolean),
      user_login: it.user?.login ?? "unknown",
      created_at: it.created_at,
    }));

    return { ok: true, items };
  } catch {
    return { ok: false, items: [], message: "Could not reach GitHub API." };
  }
}

export async function importGithubItemAsIssueAction(payload: {
  project_id: string;
  project_slug: string;
  title: string;
  github_issue_url: string;
  issue_type: IssueType;
  priority: IssuePriority;
}): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  if (!/^https:\/\/github\.com\/.+/i.test(payload.github_issue_url)) {
    return { ok: false, message: "Invalid GitHub URL." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_issues").insert({
    project_id: payload.project_id,
    title: payload.title.slice(0, 240),
    description: `Imported from GitHub: ${payload.github_issue_url}`,
    state: "todo",
    priority: payload.priority,
    issue_type: payload.issue_type,
    github_issue_url: payload.github_issue_url,
    reporter_id: session.user.id,
  });

  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "issue.imported_github",
    entityType: "project_issue",
    entityId: payload.project_id,
    summary: `Imported GitHub item "${payload.title}" into ${payload.project_slug}`,
  });

  revalidatePath(`/admin/workspace/${payload.project_slug}`);
  return { ok: true, message: "Imported to project board." };
}
