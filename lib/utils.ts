import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Returns the URL only when it is safe to put in an href: http(s), mailto, tel,
 * or a same-site absolute path ("/x", never protocol-relative "//x").
 * Blocks javascript:, data:, vbscript: and similar XSS vectors.
 */
export function safeHref(url: string | null | undefined): string | null {
  if (!url) return null;
  const value = url.trim();
  if (!value) return null;
  if (value.startsWith("/")) {
    return value.startsWith("//") || value.startsWith("/\\") ? null : value;
  }
  try {
    const parsed = new URL(value);
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol) ? value : null;
  } catch {
    return null;
  }
}

export function getPublicStorageUrl(
  bucket: "team-photos" | "project-media" | "site-media" | "funding-docs",
  path: string | null | undefined,
): string | null {
  if (!path) return null;
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!baseUrl) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    // Only trust absolute URLs that point at our own Supabase Storage. Anything
    // else (tracking pixels, hosts that next/image rejects and crashes on) is dropped.
    return path.startsWith(`${baseUrl}/storage/v1/object/public/`) ? path : null;
  }
  const cleanPath = path.replace(/^\/+/, "");
  if (cleanPath.includes("..")) return null;
  return `${baseUrl}/storage/v1/object/public/${bucket}/${cleanPath}`;
}

export function formatDateEn(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatIdr(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(amount)}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "PDF";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
