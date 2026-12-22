import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import {
  hashUserAgent,
  SESSION_GUARD_COOKIE,
  verifySessionGuardToken,
} from "@/lib/security-crypto";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/types/content";

export interface WorkspaceSession {
  user: User;
  role: WorkspaceRole;
  fullName: string;
  email: string;
  mustChangePassword: boolean;
  teamMemberId: string | null;
  sessionExpiresAt: number | null;
}

export const getWorkspaceSession = cache(async (): Promise<WorkspaceSession | null> => {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const [cookieStore, hdrs] = await Promise.all([cookies(), headers()]);
  const guardToken = cookieStore.get(SESSION_GUARD_COOKIE)?.value;
  const uaHash = await hashUserAgent(hdrs.get("user-agent"));
  const guardCheck = await verifySessionGuardToken(guardToken, user.id, uaHash);

  if (!guardCheck.valid) {
    return null;
  }

  const { data: workspaceRow, error: wsError } = await supabase
    .from("workspace_users")
    .select("role, full_name, email, must_change_password, is_active, team_member_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!wsError && workspaceRow) {
    if (!workspaceRow.is_active) {
      return null;
    }
    return {
      user,
      role: workspaceRow.role,
      fullName: workspaceRow.full_name || user.email || "Member",
      email: workspaceRow.email || user.email || "",
      mustChangePassword: workspaceRow.must_change_password,
      teamMemberId: workspaceRow.team_member_id,
      sessionExpiresAt: guardCheck.exp ?? null,
    };
  }

  // Fallback for pre-migration admin_users
  const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin");
  if (rpcError || !isAdmin) {
    return null;
  }

  return {
    user,
    role: "admin",
    fullName: user.email?.split("@")[0] || "Admin",
    email: user.email || "",
    mustChangePassword: false,
    teamMemberId: null,
    sessionExpiresAt: guardCheck.exp ?? null,
  };
});

export async function requireWorkspaceUser(options?: {
  allowPasswordChangePage?: boolean;
}): Promise<WorkspaceSession> {
  const session = await getWorkspaceSession();
  if (!session) {
    redirect("/admin/login");
  }
  if (session.mustChangePassword && !options?.allowPasswordChangePage) {
    redirect("/admin/change-password");
  }
  return session;
}

export async function requireRole(allowedRoles: WorkspaceRole[]): Promise<WorkspaceSession> {
  const session = await requireWorkspaceUser();
  if (!allowedRoles.includes(session.role)) {
    redirect("/admin/workspace");
  }
  return session;
}

export async function getAdminUser() {
  const session = await getWorkspaceSession();
  if (!session || session.role !== "admin") {
    return null;
  }
  return session.user;
}

export async function requireAdmin() {
  const session = await requireRole(["admin"]);
  return session.user;
}

export async function requirePmOrAdmin(): Promise<WorkspaceSession> {
  return requireRole(["admin", "pm"]);
}
