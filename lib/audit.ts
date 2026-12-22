import "server-only";
import { headers } from "next/headers";
import { createServerSupabaseClient, createServiceSupabaseClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

async function getAuditDbClient() {
  try {
    return createServiceSupabaseClient();
  } catch {
    return createServerSupabaseClient();
  }
}

function parseDeviceFromUa(ua: string): string {
  if (!ua) return "Unknown device";

  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("OPR/") || ua.includes("Opera")) browser = "Opera";
  else if (ua.includes("Chrome/") && !ua.includes("Edg/")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/") && !ua.includes("Chrome/")) browser = "Safari";

  let os = "Unknown OS";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("Mac OS X")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";

  const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  return `${browser} · ${os} (${isMobile ? "Mobile" : "Desktop"})`;
}

export async function getRequestMeta(): Promise<{
  ipAddress: string;
  location: string;
  device: string;
  userAgent: string;
}> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
    const realIp = h.get("x-real-ip")?.trim();
    const ipAddress = forwarded || realIp || "unknown";

    const rawCity = h.get("x-vercel-ip-city");
    const country = h.get("x-vercel-ip-country");
    const region = h.get("x-vercel-ip-country-region");

    const city = rawCity ? decodeURIComponent(rawCity) : "";
    const locationParts = [city, region, country].filter(Boolean);
    const location = locationParts.length > 0 ? locationParts.join(", ") : "Unknown";

    const userAgent = (h.get("user-agent") ?? "").slice(0, 400);
    const device = parseDeviceFromUa(userAgent);

    return { ipAddress, location, device, userAgent };
  } catch {
    return {
      ipAddress: "unknown",
      location: "Unknown",
      device: "Unknown device",
      userAgent: "",
    };
  }
}

export async function logLoginEvent(params: {
  userId: string;
  email: string;
  role: string;
  method: "password" | "magic_link";
}) {
  try {
    const [supabase, meta] = await Promise.all([
      getAuditDbClient(),
      getRequestMeta(),
    ]);

    const { error } = await supabase.from("workspace_login_logs").insert({
      user_id: params.userId,
      email: params.email,
      role: params.role,
      login_method: params.method,
      ip_address: meta.ipAddress,
      location: meta.location,
      device: meta.device,
      user_agent: meta.userAgent,
    });
    if (error) {
      console.error("[audit] workspace_login_logs insert error:", error.message);
    }
  } catch {
    // Non-blocking
  }
}

export async function ensureRecentLoginLogged(params: {
  userId: string;
  email: string;
  role: string;
}) {
  try {
    const supabase = await getAuditDbClient();
    const twoHoursAgoIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { data: recent } = await supabase
      .from("workspace_login_logs")
      .select("id")
      .eq("user_id", params.userId)
      .gte("created_at", twoHoursAgoIso)
      .limit(1)
      .maybeSingle();

    if (!recent) {
      await logLoginEvent({
        userId: params.userId,
        email: params.email,
        role: params.role,
        method: "password",
      });
    }
  } catch {
    // Non-blocking
  }
}

export async function logAuditEvent(params: {
  actorId: string | null;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, Json | undefined>;
}) {
  try {
    const [supabase, meta] = await Promise.all([
      getAuditDbClient(),
      getRequestMeta(),
    ]);

    const { error } = await supabase.from("workspace_audit_logs").insert({
      actor_id: params.actorId,
      actor_email: params.actorEmail,
      actor_name: params.actorName,
      actor_role: params.actorRole,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      summary: params.summary.slice(0, 500),
      metadata: (params.metadata ?? {}) as Json,
      ip_address: meta.ipAddress,
    });
    if (error) {
      console.error("[audit] workspace_audit_logs insert error:", error.message);
    }
  } catch {
    // Non-blocking
  }
}
