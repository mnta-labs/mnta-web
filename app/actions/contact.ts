"use server";

import crypto from "node:crypto";
import { headers } from "next/headers";
import { contactFormSchema } from "@/lib/validations/schemas";
import { createServiceSupabaseClient } from "@/lib/supabase/server";

export interface ContactActionState {
  status: "idle" | "success" | "error";
  message: string;
  fieldErrors?: Partial<Record<"name" | "email" | "message", string>>;
}

const RATE_LIMIT_WINDOW_MINUTES = 10;
const RATE_LIMIT_MAX_MESSAGES = 3;

function hashClientIp(ip: string): string | null {
  // Secret key for the HMAC. Never fall back to a hard-coded value: a public salt
  // would make the stored IP hashes trivially reversible (IPv4 space is tiny).
  const secret = process.env.CONTACT_IP_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  return crypto.createHmac("sha256", secret).update(ip).digest("hex");
}

export async function submitContactMessage(
  _prevState: ContactActionState,
  formData: FormData,
): Promise<ContactActionState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    message: String(formData.get("message") ?? ""),
    website: String(formData.get("website") ?? ""),
  };

  if (raw.website.trim().length > 0) {
    return {
      status: "success",
      message: "Message received.",
    };
  }

  const parsed = contactFormSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: ContactActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "name" || key === "email" || key === "message") {
        fieldErrors[key] ??= issue.message;
      }
    }
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors,
    };
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return {
      status: "error",
      message: "Backend configuration is not available yet.",
    };
  }

  const headerStore = await headers();
  const forwardedFor = headerStore.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = headerStore.get("x-real-ip")?.trim();
  const ip = forwardedFor || realIp || "unknown";
  const ipHash = hashClientIp(ip);

  // Writes go through the service role on the server only. The public (anon) role has no
  // INSERT policy on contact_messages, so nobody can bypass the rate limit by calling
  // the REST API directly with the publishable key.
  let supabase;
  try {
    supabase = createServiceSupabaseClient();
  } catch {
    return {
      status: "error",
      message: "Backend configuration is not available yet.",
    };
  }

  if (!ipHash) {
    return {
      status: "error",
      message: "Backend configuration is not available yet.",
    };
  }

  const { data: recentCount, error: rateError } = await supabase.rpc("contact_recent_count", {
    p_ip_hash: ipHash,
    p_minutes: RATE_LIMIT_WINDOW_MINUTES,
  });

  // Fail closed: if the limiter cannot answer, do not accept the message.
  if (rateError || typeof recentCount !== "number") {
    return {
      status: "error",
      message: "Could not send message. Please email us directly.",
    };
  }

  if (recentCount >= RATE_LIMIT_MAX_MESSAGES) {
    return {
      status: "error",
      message: "Too many messages sent recently. Please try again in a few minutes.",
    };
  }

  const { error: insertError } = await supabase.from("contact_messages").insert({
    name: parsed.data.name,
    email: parsed.data.email,
    message: parsed.data.message,
    ip_hash: ipHash,
    is_read: false,
  });

  if (insertError) {
    return {
      status: "error",
      message: "Could not send message. Please email us directly.",
    };
  }

  return {
    status: "success",
    message: "Message sent. We will reply within 48 hours.",
  };
}
