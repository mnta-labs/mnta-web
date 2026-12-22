"use client";

import { useMemo, useState } from "react";
import { Activity, Globe, Laptop, ShieldAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { WorkspaceAuditLogRow, WorkspaceLoginLogRow } from "@/types/content";

interface SecurityLogsViewerProps {
  loginLogs: WorkspaceLoginLogRow[];
  auditLogs: WorkspaceAuditLogRow[];
}

function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(iso));
}

export function SecurityLogsViewer({ loginLogs, auditLogs }: SecurityLogsViewerProps) {
  const [tab, setTab] = useState<"logins" | "audit">("logins");
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState<string>("all");

  const filteredLogins = useMemo(() => {
    if (!search.trim()) return loginLogs;
    const q = search.toLowerCase();
    return loginLogs.filter(
      (l) =>
        l.email.toLowerCase().includes(q) ||
        l.device.toLowerCase().includes(q) ||
        l.location.toLowerCase().includes(q) ||
        l.ip_address.toLowerCase().includes(q),
    );
  }, [loginLogs, search]);

  const entityTypes = useMemo(() => {
    return Array.from(new Set(auditLogs.map((a) => a.entity_type))).sort();
  }, [auditLogs]);

  const filteredAudit = useMemo(() => {
    return auditLogs.filter((a) => {
      if (entityFilter !== "all" && a.entity_type !== entityFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        a.summary.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.actor_email.toLowerCase().includes(q) ||
        a.actor_name.toLowerCase().includes(q) ||
        a.ip_address.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, entityFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[var(--brand-mark)]" />
          <h1 className="text-2xl font-semibold tracking-tight">Security &amp; Audit Logs</h1>
        </div>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Monitor user sign-in devices, IP addresses, locations, and all system-wide changes.
        </p>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)]">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab("logins")}
            className={cn(
              "inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium cursor-pointer",
              tab === "logins"
                ? "border-[var(--brand-mark)] text-[var(--fg)]"
                : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
          >
            <Laptop className="h-3.5 w-3.5" />
            Login Devices &amp; Locations ({loginLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={cn(
              "inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium cursor-pointer",
              tab === "audit"
                ? "border-[var(--brand-mark)] text-[var(--fg)]"
                : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
          >
            <Activity className="h-3.5 w-3.5" />
            System Audit Logs ({auditLogs.length})
          </button>
        </div>

        <div className="flex items-center gap-2 pb-2">
          {tab === "audit" && (
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="all">All Entities</option>
              {entityTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search email, IP, device, action..."
            className="h-8 w-56 text-xs"
          />
        </div>
      </div>

      {/* TAB 1: LOGIN DEVICES & LOCATIONS */}
      {tab === "logins" && (
        <div className="overflow-x-auto rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                <th className="px-4 py-2.5">User</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Device / Browser</th>
                <th className="px-4 py-2.5">Location</th>
                <th className="px-4 py-2.5">IP Address</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredLogins.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--fg-muted)]">
                    No login records recorded yet.
                  </td>
                </tr>
              ) : (
                filteredLogins.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="px-4 py-2.5 font-medium">{log.email}</td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] uppercase">
                        {log.role}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--fg-muted)]">{log.device}</td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="h-3 w-3 text-[var(--fg-muted)]" />
                        {log.location}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--fg-muted)]">
                      {log.ip_address}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                      {log.login_method}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--fg-muted)] whitespace-nowrap">
                      {formatTimestamp(log.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: SYSTEM AUDIT LOGS */}
      {tab === "audit" && (
        <div className="overflow-x-auto rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Summary</th>
                <th className="px-4 py-2.5">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredAudit.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--fg-muted)]">
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                filteredAudit.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--fg-muted)] whitespace-nowrap">
                      {formatTimestamp(log.created_at)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{log.actor_name || log.actor_email}</div>
                      <div className="font-mono text-[10px] text-[var(--fg-muted)]">
                        {log.actor_role.toUpperCase()} · {log.actor_email}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[10px]">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--fg-muted)]">
                      {log.entity_type}
                    </td>
                    <td className="px-4 py-2.5">{log.summary}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--fg-muted)]">
                      {log.ip_address}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
