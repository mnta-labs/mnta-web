import { NextResponse } from "next/server";
import { logLoginEvent } from "@/lib/audit";
import {
  createSessionGuardToken,
  hashUserAgent,
  SESSION_GUARD_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/security-crypto";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/admin";
  // Only same-site absolute paths; reject protocol-relative ("//x") and backslash tricks.
  const safeNext =
    next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/admin";

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(`${origin}${safeNext}`);
      if (data.user) {
        const uaHash = await hashUserAgent(request.headers.get("user-agent"));
        const { token } = await createSessionGuardToken(data.user.id, uaHash);
        response.cookies.set(SESSION_GUARD_COOKIE, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: SESSION_MAX_AGE_SECONDS,
        });

        const { data: wsUser } = await supabase
          .from("workspace_users")
          .select("role")
          .eq("user_id", data.user.id)
          .maybeSingle();
        await logLoginEvent({
          userId: data.user.id,
          email: data.user.email ?? "",
          role: wsUser?.role ?? "admin",
          method: "magic_link",
        });
      }
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/admin/login?error=auth`);
}
