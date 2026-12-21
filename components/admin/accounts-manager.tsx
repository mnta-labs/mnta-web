"use client";

import { useState, useTransition } from "react";
import { KeyRound, Mail, Plus, RefreshCw, Shield, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createWorkspaceAccountAction,
  resendWorkspaceInviteAction,
  resetWorkspacePasswordAction,
  updateWorkspaceAccountAction,
} from "@/app/admin/workspace-actions";
import type { TeamMemberRow, WorkspaceRole, WorkspaceUserRow } from "@/types/content";

interface AccountsManagerProps {
  initialAccounts: WorkspaceUserRow[];
  teamMembers: Pick<TeamMemberRow, "id" | "name" | "role">[];
  currentUserId: string;
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
  let out = "";
  for (let i = 0; i < 12; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function AccountsManager({
  initialAccounts,
  teamMembers,
  currentUserId,
}: AccountsManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [tempPassword, setTempPassword] = useState(() => generateTempPassword());
  const [lastCreatedCreds, setLastCreatedCreds] = useState<{
    email: string;
    password: string;
    role: string;
  } | null>(null);

  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetPassValue, setResetPassValue] = useState("");

  function handleCreate(formData: FormData) {
    setFeedback(null);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const role = String(formData.get("role") ?? "member");

    startTransition(async () => {
      const res = await createWorkspaceAccountAction(formData);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setLastCreatedCreds({ email, password, role });
        setTempPassword(generateTempPassword());
      }
    });
  }

  function handleUpdate(
    userId: string,
    role: WorkspaceRole,
    isActive: boolean,
    teamMemberId: string | null,
  ) {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateWorkspaceAccountAction(userId, role, isActive, teamMemberId);
      setFeedback({ ok: res.ok, text: res.message });
    });
  }

  function handleResetPassword(userId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await resetWorkspacePasswordAction(userId, resetPassValue);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setResetTarget(null);
        setResetPassValue("");
      }
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Accounts &amp; Roles</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Provision Admin, PM, and Member accounts using their Gmail/email with a temporary
          password. Users are required to change their password on first sign-in.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`border-l-2 bg-[var(--surface)] px-4 py-3 text-xs ${
            feedback.ok ? "border-emerald-500" : "border-[var(--brand-mark)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {lastCreatedCreds && (
        <div className="rounded-[2px] border border-emerald-500/40 bg-[var(--surface)] p-4">
          <p className="font-mono text-xs uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Share these temporary credentials with the user
          </p>
          <div className="mt-2 grid gap-2 font-mono text-xs sm:grid-cols-3">
            <div>
              <span className="text-[var(--fg-muted)]">Email: </span>
              <span>{lastCreatedCreds.email}</span>
            </div>
            <div>
              <span className="text-[var(--fg-muted)]">Temp Password: </span>
              <span className="select-all font-semibold">{lastCreatedCreds.password}</span>
            </div>
            <div>
              <span className="text-[var(--fg-muted)]">Role: </span>
              <span className="uppercase">{lastCreatedCreds.role}</span>
            </div>
          </div>
        </div>
      )}

      {/* Create User Form */}
      <form
        action={handleCreate}
        className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-[var(--brand-mark)]" />
          <h2 className="text-sm font-semibold">Add Workspace Account</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-medium">Gmail / Email</label>
            <Input
              name="email"
              type="email"
              required
              placeholder="teammate@gmail.com"
              className="mt-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-medium">Full Name</label>
            <Input name="full_name" required placeholder="e.g. Raka Pradipta" className="mt-1.5" />
          </div>

          <div>
            <label className="block text-xs font-medium">Role</label>
            <select
              name="role"
              defaultValue="member"
              className="mt-1.5 flex h-10 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--fg)] focus:border-[var(--fg)] focus:outline-none"
            >
              <option value="member">Member (Workspace issues &amp; comments)</option>
              <option value="pm">PM (Projects, issues, milestones &amp; updates)</option>
              <option value="admin">Admin (Full CMS, funding &amp; accounts)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium">Link to Team Profile (optional)</label>
            <select
              name="team_member_id"
              defaultValue=""
              className="mt-1.5 flex h-10 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--fg)] focus:border-[var(--fg)] focus:outline-none"
            >
              <option value="">— Not linked —</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium">
              Placeholder Password (user must change on first login)
            </label>
            <div className="mt-1.5 flex gap-2">
              <Input
                name="password"
                type="text"
                required
                minLength={8}
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                className="font-mono text-xs"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setTempPassword(generateTempPassword())}
                title="Generate random password"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-xs text-[var(--fg-muted)] cursor-pointer">
            <input type="checkbox" name="send_invite" defaultChecked className="h-3.5 w-3.5" />
            Send login invitation email to user automatically
          </label>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Creating..." : "Create Account"}
          </Button>
        </div>
      </form>

      {/* Accounts List */}
      <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h2 className="text-sm font-semibold">
            Workspace Accounts ({initialAccounts.length})
          </h2>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {initialAccounts.map((acc) => {
            const isSelf = acc.user_id === currentUserId;
            return (
              <div key={acc.user_id} className="p-4 sm:px-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Shield className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                      <span className="text-sm font-medium">{acc.full_name || acc.email}</span>
                      {isSelf && (
                        <span className="font-mono text-[10px] uppercase text-[var(--brand-mark)]">
                          (You)
                        </span>
                      )}
                      {acc.must_change_password && (
                        <span className="rounded-[2px] border border-amber-500/50 px-1.5 py-0.5 font-mono text-[10px] text-amber-600 dark:text-amber-400">
                          Must change password
                        </span>
                      )}
                      {!acc.is_active && (
                        <span className="rounded-[2px] border border-[var(--brand-mark)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--brand-mark)]">
                          Inactive
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-[var(--fg-muted)]">{acc.email}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Role for ${acc.email}`}
                      value={acc.role}
                      disabled={isPending || isSelf}
                      onChange={(e) =>
                        handleUpdate(
                          acc.user_id,
                          e.target.value as WorkspaceRole,
                          acc.is_active,
                          acc.team_member_id,
                        )
                      }
                      className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-xs uppercase"
                    >
                      <option value="admin">ADMIN</option>
                      <option value="pm">PM</option>
                      <option value="member">MEMBER</option>
                    </select>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending || !acc.is_active}
                      onClick={() => {
                        setFeedback(null);
                        startTransition(async () => {
                          const res = await resendWorkspaceInviteAction(acc.user_id);
                          setFeedback({ ok: res.ok, text: res.message });
                        });
                      }}
                    >
                      <Mail className="mr-1.5 h-3.5 w-3.5" />
                      Send Login Email
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => {
                        setResetTarget(resetTarget === acc.user_id ? null : acc.user_id);
                        setResetPassValue(generateTempPassword());
                      }}
                    >
                      <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                      Reset Temp Pass
                    </Button>

                    {!isSelf && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() =>
                          handleUpdate(acc.user_id, acc.role, !acc.is_active, acc.team_member_id)
                        }
                      >
                        {acc.is_active ? (
                          <>
                            <UserX className="mr-1.5 h-3.5 w-3.5" />
                            Disable
                          </>
                        ) : (
                          <>
                            <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                            Enable
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {resetTarget === acc.user_id && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                    <Input
                      value={resetPassValue}
                      onChange={(e) => setResetPassValue(e.target.value)}
                      placeholder="New temporary password"
                      className="h-8 max-w-xs font-mono text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleResetPassword(acc.user_id)}
                    >
                      Save Temp Password
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
