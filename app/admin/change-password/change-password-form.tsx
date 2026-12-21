"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { WorkspaceRole } from "@/types/content";

export function ChangePasswordForm({ role }: { role: WorkspaceRole }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateErr.message);
        return;
      }

      const { error: rpcErr } = await supabase.rpc("complete_initial_password_change");
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }

      router.push(role === "admin" ? "/admin" : "/admin/workspace");
      router.refresh();
    } catch {
      setError("Failed to update password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <div>
        <label htmlFor="new-password" className="block text-xs font-medium">
          New Password
        </label>
        <Input
          id="new-password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimum 8 characters"
          className="mt-1.5"
        />
      </div>

      <div>
        <label htmlFor="confirm-password" className="block text-xs font-medium">
          Confirm New Password
        </label>
        <Input
          id="confirm-password"
          type="password"
          required
          minLength={8}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Re-enter password"
          className="mt-1.5"
        />
      </div>

      {error && (
        <p role="status" className="border-l-2 border-[var(--brand-mark)] pl-3 text-xs">
          {error}
        </p>
      )}

      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Saving..." : "Save Password & Enter Workspace"}
      </Button>
    </form>
  );
}
