import { NextResponse } from "next/server";
import { logLoginEvent } from "@/lib/audit";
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
      if (data.user) {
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
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/admin/login?error=auth`);
}
