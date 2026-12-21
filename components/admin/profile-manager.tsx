"use client";

import { useState, useTransition } from "react";
import { KeyRound, RefreshCw, Save, UserCircle } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { FileInput } from "@/components/ui/file-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  syncMyProfileFromTeamAction,
  updateMyProfileAction,
} from "@/app/admin/workspace-actions";
import { getPublicStorageUrl } from "@/lib/utils";
import type { TeamMemberRow, WorkspaceRole } from "@/types/content";

interface ProfileManagerProps {
  email: string;
  role: WorkspaceRole;
  fullName: string;
  avatarPath: string | null;
  linkedTeamMember: TeamMemberRow | null;
}

export function ProfileManager({
  email,
  role,
  fullName,
  avatarPath,
  linkedTeamMember,
}: ProfileManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);

  const effectivePhotoPath = avatarPath || linkedTeamMember?.photo_path || null;
  const photoUrl = getPublicStorageUrl("team-photos", effectivePhotoPath);

  function handleSaveProfile(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateMyProfileAction(formData);
      setFeedback({ ok: res.ok, text: res.message });
    });
  }

  function handleSyncFromTeam() {
    setFeedback(null);
    startTransition(async () => {
      const res = await syncMyProfileFromTeamAction();
      setFeedback({ ok: res.ok, text: res.message });
    });
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (newPassword.length < 8) {
      setFeedback({ ok: false, text: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ ok: false, text: "Passwords do not match." });
      return;
    }

    setPwLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setFeedback({ ok: false, text: error.message });
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({ ok: true, text: "Password updated successfully." });
    } catch {
      setFeedback({ ok: false, text: "Failed to update password." });
    } finally {
      setPwLoading(false);
    }
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Profile</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Update your workspace display name, photo, and account password.
          </p>
        </div>

        {linkedTeamMember && (
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={handleSyncFromTeam}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Pull from Studio Team ({linkedTeamMember.name})
          </Button>
        )}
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

      {/* Profile Details Form */}
      <form
        action={handleSaveProfile}
        className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5"
      >
        <input type="hidden" name="existing_avatar_path" value={effectivePhotoPath ?? ""} />

        <div className="flex flex-wrap items-center gap-5">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[2px] border border-[var(--border)] bg-[var(--bg-subtle)] flex items-center justify-center">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt={fullName} className="h-full w-full object-cover" />
            ) : (
              <UserCircle className="h-9 w-9 text-[var(--fg-muted)]" />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium">Profile Photo (max 5 MB)</label>
            <FileInput
              name="photo"
              accept="image/jpeg,image/png,image/webp,image/avif"
              maxSizeMb={5}
            />
            <p className="font-mono text-[10px] text-[var(--fg-muted)]">
              Role: <span className="uppercase text-[var(--fg)]">{role}</span> · {email}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium">Display Name</label>
            <Input
              name="full_name"
              required
              defaultValue={fullName || linkedTeamMember?.name || ""}
              className="mt-1.5"
            />
          </div>

          {linkedTeamMember && (
            <>
              <div className="sm:col-span-2 border-t border-[var(--border)] pt-4">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    name="sync_to_team"
                    defaultChecked
                    className="h-3.5 w-3.5"
                  />
                  Also update my public Studio Team profile ({linkedTeamMember.role})
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium">Bio</label>
                <Textarea
                  name="bio"
                  defaultValue={linkedTeamMember.bio ?? ""}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-medium">LinkedIn URL</label>
                <Input
                  name="linkedin_url"
                  defaultValue={linkedTeamMember.linkedin_url ?? ""}
                  placeholder="https://linkedin.com/in/..."
                  className="mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-medium">GitHub URL</label>
                <Input
                  name="github_url"
                  defaultValue={linkedTeamMember.github_url ?? ""}
                  placeholder="https://github.com/..."
                  className="mt-1.5"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium">Instagram URL</label>
                <Input
                  name="instagram_url"
                  defaultValue={linkedTeamMember.instagram_url ?? ""}
                  placeholder="https://instagram.com/..."
                  className="mt-1.5"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={isPending}>
            <Save className="mr-1.5 h-3.5 w-3.5" />
            {isPending ? "Saving..." : "Save Profile"}
          </Button>
        </div>
      </form>

      {/* Change Password Form */}
      <form
        onSubmit={handleUpdatePassword}
        className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[var(--fg-muted)]" />
          <h2 className="text-sm font-semibold">Change Password</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium">New Password</label>
            <Input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1.5"
            />
          </div>
          <div>
            <label className="block text-xs font-medium">Confirm New Password</label>
            <Input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="mt-1.5"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="outline" disabled={pwLoading}>
            {pwLoading ? "Updating..." : "Update Password"}
          </Button>
        </div>
      </form>
    </div>
  );
}
