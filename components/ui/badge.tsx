import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[2px] border border-[var(--border)] px-2 py-0.5 font-mono text-[11px] text-[var(--fg-muted)]",
        className,
      )}
      {...props}
    />
  );
}
