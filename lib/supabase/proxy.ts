import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database.types";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/env";
import {
  hashUserAgent,
  SESSION_GUARD_COOKIE,
  verifySessionGuardToken,
} from "@/lib/security-crypto";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(getSupabaseUrl(), getSupabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // getClaims() memvalidasi JWT secara lokal/JWKS dan menyegarkan sesi bila perlu.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  const pathname = request.nextUrl.pathname;
  const isAdminRoute = pathname.startsWith("/admin");
  const isLoginRoute = pathname === "/admin/login";

  // Enforce 12-hour HMAC-signed & UA-bound session guard on protected /admin/* routes (never on /admin/login)
  if (isAdminRoute && !isLoginRoute && userId) {
    const uaHash = await hashUserAgent(request.headers.get("user-agent"));
    const guardToken = request.cookies.get(SESSION_GUARD_COOKIE)?.value;
    const guardCheck = await verifySessionGuardToken(guardToken, userId, uaHash);

    if (!guardCheck.valid) {
      await supabase.auth.signOut();
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      loginUrl.searchParams.set("next", pathname);
      loginUrl.searchParams.set("reason", "session_expired");
      const redirectRes = NextResponse.redirect(loginUrl);
      redirectRes.cookies.delete(SESSION_GUARD_COOKIE);
      for (const c of supabaseResponse.cookies.getAll()) {
        redirectRes.cookies.set(c);
      }
      return redirectRes;
    }
  }

  if (isAdminRoute && !isLoginRoute && !userId) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Only redirect GET /admin/login when BOTH Supabase session and 12h session guard are valid
  if (isLoginRoute && userId && request.method === "GET") {
    const uaHash = await hashUserAgent(request.headers.get("user-agent"));
    const guardToken = request.cookies.get(SESSION_GUARD_COOKIE)?.value;
    const guardCheck = await verifySessionGuardToken(guardToken, userId, uaHash);

    if (guardCheck.valid) {
      const { data: isMember } = await supabase.rpc("is_workspace_member");
      const { data: isAdmin } = isMember ? { data: true } : await supabase.rpc("is_admin");
      if (isMember || isAdmin) {
        const adminUrl = request.nextUrl.clone();
        adminUrl.pathname = "/admin/workspace";
        adminUrl.search = "";
        return NextResponse.redirect(adminUrl);
      }
    }
  }

  return supabaseResponse;
}
