"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { recordLoginEventAction } from "@/app/admin/workspace-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const cleanEmail = email.trim();

      if (mode === "password") {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setMessage({ type: "error", text: error.message || "Invalid email or password." });
          return;
        }
        const { data: userData } = await supabase.auth.getUser();
        const uid = userData.user?.id;

        let allowed = false;
        let mustChange = false;
        let role: string | null = null;

        if (uid) {
          const { data: wsUser, error: wsErr } = await supabase
            .from("workspace_users")
            .select("role, is_active, must_change_password")
            .eq("user_id", uid)
            .maybeSingle();

          if (!wsErr && wsUser) {
            allowed = wsUser.is_active;
            mustChange = wsUser.must_change_password;
            role = wsUser.role;
          } else {
            const { data: isAdmin } = await supabase.rpc("is_admin");
            allowed = Boolean(isAdmin);
            role = isAdmin ? "admin" : null;
          }
        }

        if (!allowed) {
          await supabase.auth.signOut();
          setMessage({ type: "error", text: "This account does not have workspace access." });
          return;
        }

        try {
          await recordLoginEventAction("password");
        } catch {
          // Never block sign-in if login logging fails
        }

        if (mustChange) {
          router.push("/admin/change-password");
          router.refresh();
          return;
        }

        router.push(role === "admin" ? "/admin" : "/admin/workspace");
        router.refresh();
      } else {
        const redirectTo = `${window.location.origin}/auth/callback?next=/admin`;
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: { emailRedirectTo: redirectTo, shouldCreateUser: false },
        });
        if (error) {
          setMessage({ type: "error", text: error.message });
          return;
        }
        setMessage({ type: "ok", text: "Sign-in link sent to your email." });
      }
    } catch {
      setMessage({ type: "error", text: "An error occurred while signing in." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="mb-5 grid grid-cols-2 border border-[var(--border)]">
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setMessage(null);
          }}
          className={`py-2 text-xs font-medium transition-colors cursor-pointer ${
            mode === "password"
              ? "bg-[var(--fg)] text-[var(--bg)]"
              : "bg-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
          }`}
        >
          Password
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("magic");
            setMessage(null);
          }}
          className={`py-2 text-xs font-medium transition-colors cursor-pointer ${
            mode === "magic"
              ? "bg-[var(--fg)] text-[var(--bg)]"
              : "bg-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
          }`}
        >
          Magic Link
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="admin-email" className="block text-xs font-medium">
            Email
          </label>
          <Input
            id="admin-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@mnta.studio"
            className="mt-1.5"
          />
        </div>

        {mode === "password" && (
          <div>
            <label htmlFor="admin-password" className="block text-xs font-medium">
              Password
            </label>
            <Input
              id="admin-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5"
            />
          </div>
        )}

        {message && (
          <p
            role="status"
            className={`border-l-2 pl-3 text-xs ${
              message.type === "error" ? "border-[var(--brand-mark)]" : "border-[var(--fg)]"
            }`}
          >
            {message.text}
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Signing in..." : mode === "password" ? "Sign In" : "Send Magic Link"}
        </Button>
      </form>
    </div>
  );
}
