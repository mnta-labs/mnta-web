"use client";

import { useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileInputProps {
  name?: string;
  accept?: string;
  multiple?: boolean;
  required?: boolean;
  maxSizeMb?: number;
  className?: string;
  onFilesChange?: (files: File[]) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileInput({
  name,
  accept,
  multiple = false,
  required = false,
  maxSizeMb = 25,
  className,
  onFilesChange,
}: FileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []);
    const maxBytes = maxSizeMb * 1024 * 1024;
    const oversized = selected.find((f) => f.size > maxBytes);

    if (oversized) {
      setError(`"${oversized.name}" exceeds the ${maxSizeMb} MB limit.`);
      e.target.value = "";
      setFiles([]);
      onFilesChange?.([]);
      return;
    }

    setError(null);
    setFiles(selected);
    onFilesChange?.(selected);
  }

  function handleClear(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    setFiles([]);
    setError(null);
    onFilesChange?.([]);
  }

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const firstFile = files[0];

  return (
    <div className={cn("space-y-1", className)}>
      <label
        className={cn(
          "flex w-full cursor-pointer items-center justify-between gap-3 rounded-[2px] border border-dashed bg-[var(--surface)] px-3 py-2 transition-colors hover:border-[var(--brand-mark)]",
          error ? "border-[var(--brand-mark)]" : "border-[var(--border)]",
        )}
      >
        <input
          ref={inputRef}
          name={name}
          type="file"
          accept={accept}
          multiple={multiple}
          required={required}
          onChange={handleChange}
          className="sr-only"
        />

        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--fg)]">
            <Upload className="h-3.5 w-3.5" />
            {multiple ? "Choose Files" : "Choose File"}
          </span>

          {files.length === 0 ? (
            <span className="truncate text-xs text-[var(--fg-muted)]">No file chosen</span>
          ) : files.length === 1 && firstFile ? (
            <span className="truncate text-xs font-medium text-[var(--fg)]">
              {firstFile.name}{" "}
              <span className="font-mono text-[11px] font-normal text-[var(--fg-muted)]">
                ({formatBytes(firstFile.size)})
              </span>
            </span>
          ) : (
            <span className="truncate text-xs font-medium text-[var(--fg)]">
              {files.length} files selected{" "}
              <span className="font-mono text-[11px] font-normal text-[var(--fg-muted)]">
                ({formatBytes(totalBytes)})
              </span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-[10px] text-[var(--fg-muted)]">
            Max {maxSizeMb} MB
          </span>
          {files.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear selected file"
              className="rounded-[2px] p-0.5 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </label>

      {error && (
        <p role="alert" className="text-[11px] text-[var(--brand-mark)]">
          {error}
        </p>
      )}
    </div>
  );
}
