"use client";

import { useState, useTransition } from "react";
import { Download, ExternalLink, GitBranch, GitPullRequest, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  fetchGithubRepoItemsAction,
  importGithubItemAsIssueAction,
  linkProjectGithubRepoAction,
  type GithubRepoItem,
} from "@/app/admin/scrum-github-actions";
import { formatDateEn } from "@/lib/utils";
import type { IssueType } from "@/types/content";

interface ProjectGithubViewProps {
  projectId: string;
  projectSlug: string;
  initialRepo: string | null;
  isPmOrAdmin: boolean;
  onFeedback: (fb: { ok: boolean; text: string }) => void;
}

export function ProjectGithubView({
  projectId,
  projectSlug,
  initialRepo,
  isPmOrAdmin,
  onFeedback,
}: ProjectGithubViewProps) {
  const [repoInput, setRepoInput] = useState(initialRepo ?? "");
  const [items, setItems] = useState<GithubRepoItem[]>([]);
  const [loadedRepo, setLoadedRepo] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSaveRepo(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await linkProjectGithubRepoAction(projectId, projectSlug, repoInput);
      onFeedback({ ok: res.ok, text: res.message });
    });
  }

  function handleFetchIssues() {
    const target = repoInput.trim() || initialRepo;
    if (!target) return;
    startTransition(async () => {
      const res = await fetchGithubRepoItemsAction(target);
      if (res.ok) {
        setItems(res.items);
        setLoadedRepo(target);
      } else {
        onFeedback({ ok: false, text: res.message ?? "Failed to fetch GitHub issues." });
      }
    });
  }

  function handleImport(item: GithubRepoItem, issueType: IssueType) {
    startTransition(async () => {
      const res = await importGithubItemAsIssueAction({
        project_id: projectId,
        project_slug: projectSlug,
        title: `#${item.number} ${item.title}`,
        github_issue_url: item.html_url,
        issue_type: issueType,
        priority: issueType === "bug" ? "high" : "medium",
      });
      onFeedback({ ok: res.ok, text: res.message });
    });
  }

  return (
    <div className="space-y-6">
      {/* Link Repo Card */}
      <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[var(--brand-mark)]" />
            <div>
              <h2 className="text-sm font-semibold">GitHub Repository Integration</h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Link a GitHub repository (<code>owner/repo</code>) to pull open Issues &amp; PRs
                directly into your Board, Bug Tracker, or Development Requests.
              </p>
            </div>
          </div>

          {initialRepo && (
            <a
              href={`https://github.com/${initialRepo}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border)] px-2.5 py-1 font-mono text-xs hover:border-[var(--brand-mark)]"
            >
              {initialRepo}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <form onSubmit={handleSaveRepo} className="flex flex-wrap items-center gap-2">
          <Input
            value={repoInput}
            disabled={!isPmOrAdmin || isPending}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repo or https://github.com/owner/repo"
            className="max-w-md font-mono text-xs"
          />
          {isPmOrAdmin && (
            <Button type="submit" variant="outline" disabled={isPending}>
              Save Repo Link
            </Button>
          )}
          <Button
            type="button"
            disabled={isPending || !(repoInput.trim() || initialRepo)}
            onClick={handleFetchIssues}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Sync Open Issues &amp; PRs
          </Button>
        </form>
      </div>

      {/* GitHub Items List */}
      <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
        <div className="flex items-center justify-between px-4 py-3 bg-[var(--bg-subtle)]">
          <span className="text-xs font-semibold">
            Open GitHub Issues &amp; Pull Requests {loadedRepo ? `(${items.length})` : ""}
          </span>
          <span className="font-mono text-[10px] text-[var(--fg-muted)]">
            For private repos, set GITHUB_TOKEN in Vercel env
          </span>
        </div>

        {items.length === 0 ? (
          <p className="p-6 text-center text-xs text-[var(--fg-muted)]">
            {loadedRepo
              ? "No open issues or PRs found in this repository."
              : "Click 'Sync Open Issues & PRs' to load items from GitHub."}
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.number}
              className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] uppercase">
                    {item.is_pr ? "PR" : "ISSUE"} #{item.number}
                  </span>
                  <a
                    href={item.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium hover:underline inline-flex items-center gap-1"
                  >
                    <GitPullRequest className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                    {item.title}
                  </a>
                </div>
                <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                  by @{item.user_login} · {formatDateEn(item.created_at)}
                  {item.labels.length > 0 ? ` · ${item.labels.join(", ")}` : ""}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handleImport(item, "bug")}
                >
                  <Download className="mr-1 h-3 w-3" />
                  Import as Bug
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handleImport(item, "dev_request")}
                >
                  <Download className="mr-1 h-3 w-3" />
                  Import as Dev Req
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
