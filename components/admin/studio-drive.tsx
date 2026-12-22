"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import {
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileArchive,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  Link2,
  List,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createDriveFileRecordAction,
  createDriveFolderAction,
  deleteDriveItemAction,
  getDriveDownloadUrlAction,
  getDriveUploadUrlAction,
  moveDriveItemAction,
  renameDriveItemAction,
  toggleDriveStarAction,
} from "@/app/admin/drive-actions";
import { cn, formatDateEn, safeHref } from "@/lib/utils";
import type { DriveItemRow, WorkspaceRole, WorkspaceUserRow } from "@/types/content";

interface StudioDriveProps {
  initialItems: DriveItemRow[];
  workspaceUsers: WorkspaceUserRow[];
  currentUser: { id: string; role: WorkspaceRole; fullName: string };
  r2Enabled: boolean;
}

type DriveSection = "my-drive" | "starred" | "recent";
type TypeFilter = "all" | "folder" | "doc" | "image" | "archive" | "link";

const MAX_BYTES = 75 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(item: DriveItemRow) {
  if (item.item_type === "folder") {
    return <Folder className="h-5 w-5 fill-amber-500/20 text-amber-500" />;
  }
  if (item.item_type === "link") {
    return <Link2 className="h-5 w-5 text-sky-500" />;
  }
  const mime = (item.mime_type ?? "").toLowerCase();
  const name = item.name.toLowerCase();
  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|svg)$/.test(name)) {
    return <FileImage className="h-5 w-5 text-emerald-500" />;
  }
  if (mime.includes("zip") || mime.includes("rar") || /\.(zip|rar|7z|tar|gz)$/.test(name)) {
    return <FileArchive className="h-5 w-5 text-amber-500" />;
  }
  if (mime.includes("sheet") || mime.includes("csv") || /\.(xlsx?|csv)$/.test(name)) {
    return <FileSpreadsheet className="h-5 w-5 text-emerald-600" />;
  }
  if (/\.(ts|tsx|js|json|cs|py|md)$/.test(name)) {
    return <FileCode2 className="h-5 w-5 text-violet-500" />;
  }
  return <FileText className="h-5 w-5 text-[var(--brand-mark)]" />;
}

function matchesTypeFilter(item: DriveItemRow, filter: TypeFilter): boolean {
  if (filter === "all") return true;
  if (filter === "folder") return item.item_type === "folder";
  if (filter === "link") return item.item_type === "link";
  if (item.item_type !== "file") return false;
  const mime = (item.mime_type ?? "").toLowerCase();
  const name = item.name.toLowerCase();
  if (filter === "image") {
    return mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|svg)$/.test(name);
  }
  if (filter === "archive") {
    return mime.includes("zip") || mime.includes("rar") || /\.(zip|rar|7z|tar|gz)$/.test(name);
  }
  if (filter === "doc") {
    return (
      mime.includes("pdf") ||
      mime.includes("word") ||
      mime.includes("text") ||
      /\.(pdf|docx?|txt|md|xlsx?|pptx?)$/.test(name)
    );
  }
  return true;
}

export function StudioDrive({
  initialItems,
  workspaceUsers,
  currentUser,
  r2Enabled,
}: StudioDriveProps) {
  const [section, setSection] = useState<DriveSection>("my-drive");
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Modals
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [renameTarget, setRenameTarget] = useState<DriveItemRow | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [moveTarget, setMoveTarget] = useState<DriveItemRow | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isPmOrAdmin = currentUser.role === "admin" || currentUser.role === "pm";

  const userMap = useMemo(
    () => new Map(workspaceUsers.map((u) => [u.user_id, u])),
    [workspaceUsers],
  );

  const itemMap = useMemo(
    () => new Map(initialItems.map((i) => [i.id, i])),
    [initialItems],
  );

  const breadcrumbs = useMemo(() => {
    const trail: DriveItemRow[] = [];
    let cursor = currentFolderId;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      const found = itemMap.get(cursor);
      if (!found) break;
      trail.unshift(found);
      cursor = found.parent_id;
    }
    return trail;
  }, [currentFolderId, itemMap]);

  const totalStorageBytes = useMemo(
    () => initialItems.reduce((sum, i) => sum + (i.size_bytes || 0), 0),
    [initialItems],
  );

  const visibleItems = useMemo(() => {
    let list = initialItems;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((i) => i.name.toLowerCase().includes(q));
    } else if (section === "starred") {
      list = list.filter((i) => i.is_starred);
    } else if (section === "recent") {
      list = [...list]
        .filter((i) => i.item_type !== "folder")
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(0, 40);
    } else {
      list = list.filter((i) => i.parent_id === currentFolderId);
    }

    return list.filter((i) => matchesTypeFilter(i, typeFilter));
  }, [initialItems, search, section, currentFolderId, typeFilter]);

  const folders = visibleItems.filter((i) => i.item_type === "folder");
  const filesAndLinks = visibleItems.filter((i) => i.item_type !== "folder");
  const allFolders = useMemo(
    () => initialItems.filter((i) => i.item_type === "folder"),
    [initialItems],
  );

  async function uploadFilesToCurrentFolder(fileList: File[]) {
    if (fileList.length === 0) return;
    if (!r2Enabled) {
      setFeedback({
        ok: false,
        text: "Cloudflare R2 is not configured yet. Add R2 env vars or use 'Add Link'.",
      });
      return;
    }

    setFeedback(null);
    setUploading(true);
    let uploadedCount = 0;

    try {
      for (const file of fileList) {
        if (file.size > MAX_BYTES) {
          setFeedback({
            ok: false,
            text: `"${file.name}" exceeds the 75 MB maximum per upload.`,
          });
          continue;
        }

        const presign = await getDriveUploadUrlAction(file.name, file.size);
        if (!presign.ok || !presign.uploadUrl || !presign.objectKey) {
          setFeedback({ ok: false, text: presign.message ?? "Failed to get upload URL." });
          continue;
        }

        const putRes = await fetch(presign.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });

        if (!putRes.ok) {
          setFeedback({ ok: false, text: `Upload failed for "${file.name}" (${putRes.status}).` });
          continue;
        }

        const saveRes = await createDriveFileRecordAction({
          parent_id: currentFolderId,
          item_type: "file",
          name: file.name,
          storage_provider: "r2",
          storage_path: presign.objectKey,
          mime_type: file.type || null,
          size_bytes: file.size,
        });

        if (saveRes.ok) {
          uploadedCount++;
        } else {
          setFeedback({ ok: false, text: saveRes.message });
        }
      }

      if (uploadedCount > 0) {
        setFeedback({
          ok: true,
          text: `Uploaded ${uploadedCount} file(s) to Drive.`,
        });
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleOpenItem(item: DriveItemRow) {
    if (item.item_type === "folder") {
      setSection("my-drive");
      setCurrentFolderId(item.id);
      setOpenMenuId(null);
      return;
    }
    if (item.item_type === "link") {
      const safe = safeHref(item.storage_path);
      if (safe) window.open(safe, "_blank", "noopener,noreferrer");
      return;
    }
    const res = await getDriveDownloadUrlAction(item.id);
    if (res.ok && res.downloadUrl) {
      window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
    } else {
      setFeedback({ ok: false, text: res.message ?? "Could not open file." });
    }
  }

  function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createDriveFolderAction(currentFolderId, folderName);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setFolderName("");
        setFolderModalOpen(false);
      }
    });
  }

  function handleCreateLink(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createDriveFileRecordAction({
        parent_id: currentFolderId,
        item_type: "link",
        name: linkName,
        storage_provider: "external_link",
        storage_path: linkUrl,
        mime_type: null,
        size_bytes: 0,
      });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setLinkName("");
        setLinkUrl("");
        setLinkModalOpen(false);
      }
    });
  }

  function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (!renameTarget) return;
    startTransition(async () => {
      const res = await renameDriveItemAction(renameTarget.id, renameValue);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setRenameTarget(null);
        setRenameValue("");
      }
    });
  }

  function renderItemMenu(item: DriveItemRow) {
    const canDelete = isPmOrAdmin || item.owner_id === currentUser.id;
    return (
      <div className="relative">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpenMenuId(openMenuId === item.id ? null : item.id);
          }}
          className="rounded-full p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)] cursor-pointer"
          aria-label="Item options"
        >
          <MoreVertical className="h-4 w-4" />
        </button>

        {openMenuId === item.id && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-7 z-30 w-44 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] py-1 shadow-lg text-xs"
          >
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                handleOpenItem(item);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {item.item_type === "file" ? (
                <>
                  <Download className="h-3.5 w-3.5" /> Download
                </>
              ) : (
                <>
                  <ExternalLink className="h-3.5 w-3.5" /> Open
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                startTransition(async () => {
                  await toggleDriveStarAction(item.id, !item.is_starred);
                });
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Star className={cn("h-3.5 w-3.5", item.is_starred && "fill-amber-500 text-amber-500")} />
              {item.is_starred ? "Remove star" : "Add to Starred"}
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                setRenameTarget(item);
                setRenameValue(item.name);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" /> Rename
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                setMoveTarget(item);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <FolderInput className="h-3.5 w-3.5" /> Move to...
            </button>

            {canDelete && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  startTransition(async () => {
                    const res = await deleteDriveItemAction(item.id);
                    setFeedback({ ok: res.ok, text: res.message });
                  });
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[var(--brand-mark)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="space-y-4"
      onClick={() => {
        setNewMenuOpen(false);
        setOpenMenuId(null);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (e.dataTransfer.types.includes("Files")) {
          setIsDraggingFile(true);
        }
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const dropped = Array.from(e.dataTransfer.files ?? []);
        if (dropped.length > 0) {
          uploadFilesToCurrentFolder(dropped);
        }
      }}
    >
      {/* Hidden native file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="sr-only"
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []);
          e.target.value = "";
          uploadFilesToCurrentFolder(picked);
        }}
      />

      {/* Top Google-Drive-style Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <HardDrive className="h-5 w-5 text-[var(--brand-mark)]" />
          <h1 className="text-xl font-semibold tracking-tight">Studio Drive</h1>
          <span className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
            Max 75 MB / upload
          </span>
        </div>

        <div className="flex flex-1 max-w-md items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5">
          <Search className="h-4 w-4 text-[var(--fg-muted)] shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search in Drive"
            className="w-full bg-transparent text-xs focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            title="List view"
            className={cn(
              "rounded-[2px] p-1.5 cursor-pointer",
              viewMode === "list"
                ? "bg-[var(--fg)] text-[var(--bg)]"
                : "text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            title="Grid view"
            className={cn(
              "rounded-[2px] p-1.5 cursor-pointer",
              viewMode === "grid"
                ? "bg-[var(--fg)] text-[var(--bg)]"
                : "text-[var(--fg-muted)] hover:text-[var(--fg)]",
            )}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`border-l-2 bg-[var(--surface)] px-4 py-3 text-xs ${
            feedback.ok ? "border-emerald-500" : "border-[var(--brand-mark)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Main Google Drive Split Layout */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Drive Rail */}
        <aside className="space-y-4 lg:col-span-3 xl:col-span-2">
          <div className="relative">
            <button
              type="button"
              disabled={uploading}
              onClick={(e) => {
                e.stopPropagation();
                setNewMenuOpen((o) => !o);
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-medium shadow-sm hover:border-[var(--brand-mark)] cursor-pointer transition-colors"
            >
              <Plus className="h-4 w-4 text-[var(--brand-mark)]" />
              {uploading ? "Uploading..." : "New"}
            </button>

            {newMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-13 z-30 w-56 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] py-1.5 shadow-lg text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setNewMenuOpen(false);
                    setFolderModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <FolderPlus className="h-4 w-4 text-amber-500" />
                  New folder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-[var(--brand-mark)]" />
                  File upload (max 75 MB)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewMenuOpen(false);
                    setLinkModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <Link2 className="h-4 w-4 text-sky-500" />
                  Add external link
                </button>
              </div>
            )}
          </div>

          <nav className="space-y-1 text-xs">
            {[
              { id: "my-drive" as const, label: "My Drive", icon: HardDrive },
              { id: "starred" as const, label: "Starred", icon: Star },
              { id: "recent" as const, label: "Recent", icon: Clock },
            ].map((nav) => {
              const Icon = nav.icon;
              const active = section === nav.id && !search;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    setSection(nav.id);
                    if (nav.id !== "my-drive") setCurrentFolderId(null);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-full px-3.5 py-2 text-left font-medium cursor-pointer transition-colors",
                    active
                      ? "bg-[var(--fg)] text-[var(--bg)]"
                      : "text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {nav.label}
                </button>
              );
            })}
          </nav>

          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-3 space-y-1.5 text-[11px]">
            <p className="font-mono uppercase tracking-wider text-[10px] text-[var(--fg-muted)]">
              Storage
            </p>
            <p className="font-mono font-medium">
              {formatBytes(totalStorageBytes)} used
            </p>
            <p className="text-[10px] text-[var(--fg-muted)]">
              {r2Enabled
                ? "Cloudflare R2 active · 75 MB max/file"
                : "External link mode (set R2 env vars for 75 MB direct uploads)"}
            </p>
          </div>
        </aside>

        {/* Main Drive Canvas */}
        <section
          className={cn(
            "min-h-[68vh] rounded-[2px] border bg-[var(--surface)] p-4 sm:p-5 lg:col-span-9 xl:col-span-10 space-y-5 transition-colors",
            isDraggingFile
              ? "border-dashed border-[var(--brand-mark)] bg-[var(--brand-mark)]/5"
              : "border-[var(--border)]",
          )}
        >
          {/* Breadcrumbs + Filter Chips */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
            <div className="flex flex-wrap items-center gap-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setSection("my-drive");
                  setCurrentFolderId(null);
                }}
                className="rounded-[2px] px-1.5 py-0.5 hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                {section === "starred"
                  ? "Starred"
                  : section === "recent"
                    ? "Recent"
                    : "My Drive"}
              </button>
              {section === "my-drive" &&
                breadcrumbs.map((folder) => (
                  <div key={folder.id} className="flex items-center gap-1">
                    <ChevronRight className="h-4 w-4 text-[var(--fg-muted)]" />
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(folder.id)}
                      className="rounded-[2px] px-1.5 py-0.5 hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      {folder.name}
                    </button>
                  </div>
                ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ["all", "All"],
                  ["folder", "Folders"],
                  ["doc", "Docs / PDF"],
                  ["image", "Images"],
                  ["archive", "Archives"],
                  ["link", "Links"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTypeFilter(key)}
                  className={cn(
                    "rounded-[2px] border px-2 py-1 text-[11px] cursor-pointer",
                    typeFilter === key
                      ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                      : "border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {isDraggingFile && (
            <div className="rounded-[2px] border border-dashed border-[var(--brand-mark)] p-6 text-center text-xs font-medium text-[var(--brand-mark)]">
              Drop files here to upload to {breadcrumbs.at(-1)?.name ?? "My Drive"} (Max 75 MB)
            </div>
          )}

          {visibleItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-2">
              <HardDrive className="h-10 w-10 text-[var(--fg-muted)]/40" />
              <p className="text-sm font-medium">This folder is empty</p>
              <p className="text-xs text-[var(--fg-muted)]">
                Drag and drop files here, or click <strong>+ New</strong> to create a folder or
                upload (max 75 MB).
              </p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="space-y-6">
              {folders.length > 0 && (
                <div className="space-y-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[var(--fg-muted)]">
                    Folders
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                    {folders.map((folder) => (
                      <div
                        key={folder.id}
                        onClick={() => handleOpenItem(folder)}
                        className="group flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 hover:border-[var(--brand-mark)] cursor-pointer transition-colors"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {getFileIcon(folder)}
                          <span className="truncate text-xs font-medium">{folder.name}</span>
                          {folder.is_starred && (
                            <Star className="h-3 w-3 shrink-0 fill-amber-500 text-amber-500" />
                          )}
                        </div>
                        {renderItemMenu(folder)}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {filesAndLinks.length > 0 && (
                <div className="space-y-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[var(--fg-muted)]">
                    Files
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                    {filesAndLinks.map((item) => {
                      const owner = item.owner_id ? userMap.get(item.owner_id) : null;
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleOpenItem(item)}
                          className="group flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 hover:border-[var(--brand-mark)] cursor-pointer transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              {getFileIcon(item)}
                              <span className="truncate text-xs font-medium">{item.name}</span>
                            </div>
                            {renderItemMenu(item)}
                          </div>

                          <div className="my-4 flex h-20 items-center justify-center rounded-[2px] bg-[var(--bg-subtle)]">
                            <div className="scale-150">{getFileIcon(item)}</div>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-[var(--fg-muted)]">
                            <span className="truncate">
                              {owner?.full_name || owner?.email || "Member"}
                            </span>
                            <span className="font-mono shrink-0">
                              {item.item_type === "link" ? "LINK" : formatBytes(item.size_bytes)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 px-3">Owner</th>
                    <th className="py-2 px-3">Last modified</th>
                    <th className="py-2 px-3">File size</th>
                    <th className="py-2 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {visibleItems.map((item) => {
                    const owner = item.owner_id ? userMap.get(item.owner_id) : null;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => handleOpenItem(item)}
                        className="hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            {getFileIcon(item)}
                            <span className="font-medium">{item.name}</span>
                            {item.is_starred && (
                              <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[var(--fg-muted)]">
                          {owner?.full_name || owner?.email || "Member"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--fg-muted)]">
                          {formatDateEn(item.updated_at)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--fg-muted)]">
                          {item.item_type === "folder"
                            ? "—"
                            : item.item_type === "link"
                              ? "Link"
                              : formatBytes(item.size_bytes)}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <div className="inline-block">{renderItemMenu(item)}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Modal: New Folder */}
      {folderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleCreateFolder}
            className="w-full max-w-sm rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold">New folder</h2>
            <Input
              autoFocus
              required
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Untitled folder"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setFolderModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Create
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add External Link */}
      {linkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleCreateLink}
            className="w-full max-w-md rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold">Add external link</h2>
            <Input
              autoFocus
              required
              value={linkName}
              onChange={(e) => setLinkName(e.target.value)}
              placeholder="File or folder name"
            />
            <Input
              type="url"
              required
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setLinkModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Save Link
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Rename */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleRename}
            className="w-full max-w-sm rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold">Rename</h2>
            <Input
              autoFocus
              required
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Save
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Move to Folder */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-5 space-y-4">
            <h2 className="text-sm font-semibold">Move &ldquo;{moveTarget.name}&rdquo;</h2>
            <div className="max-h-60 divide-y divide-[var(--border)] overflow-y-auto rounded-[2px] border border-[var(--border)]">
              <button
                type="button"
                onClick={() => {
                  startTransition(async () => {
                    await moveDriveItemAction(moveTarget.id, null);
                    setMoveTarget(null);
                  });
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <HardDrive className="h-4 w-4" /> My Drive (Root)
              </button>
              {allFolders
                .filter((f) => f.id !== moveTarget.id)
                .map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      startTransition(async () => {
                        await moveDriveItemAction(moveTarget.id, f.id);
                        setMoveTarget(null);
                      });
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Folder className="h-4 w-4 text-amber-500" /> {f.name}
                  </button>
                ))}
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={() => setMoveTarget(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
