"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  Download,
  Eraser,
  Highlighter,
  Minus,
  Pencil,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Type,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { saveProjectWhiteboardAction } from "@/app/admin/workspace-actions";
import { cn } from "@/lib/utils";

type DrawTool = "pen" | "highlighter" | "line" | "rect" | "text" | "eraser";

interface DrawElement {
  tool: DrawTool;
  color: string;
  size: number;
  points: { x: number; y: number }[];
  text?: string;
}

interface ProjectWhiteboardViewProps {
  projectId: string;
  projectSlug: string;
  projectTitle: string;
  initialElements: unknown[];
  onFeedback: (fb: { ok: boolean; text: string }) => void;
}

const COLORS = ["#08122b", "#bf3045", "#10b981", "#f59e0b", "#2563eb", "#71717a"];

function parseElements(raw: unknown[]): DrawElement[] {
  return raw.filter(
    (item): item is DrawElement =>
      typeof item === "object" &&
      item !== null &&
      "tool" in item &&
      "points" in item &&
      Array.isArray((item as DrawElement).points),
  );
}

function drawElement(ctx: CanvasRenderingContext2D, el: DrawElement) {
  if (el.points.length === 0) return;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (el.tool === "eraser") {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = el.size * 4;
  } else if (el.tool === "highlighter") {
    ctx.strokeStyle = el.color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = el.size * 4;
  } else {
    ctx.strokeStyle = el.color;
    ctx.fillStyle = el.color;
    ctx.lineWidth = el.size;
  }

  const first = el.points[0];
  const last = el.points[el.points.length - 1];
  if (!first || !last) {
    ctx.restore();
    return;
  }

  if (el.tool === "text" && el.text) {
    ctx.font = `${Math.max(14, el.size * 5)}px sans-serif`;
    ctx.fillText(el.text, first.x, first.y);
  } else if (el.tool === "line") {
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  } else if (el.tool === "rect") {
    ctx.strokeRect(first.x, first.y, last.x - first.x, last.y - first.y);
  } else {
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < el.points.length; i++) {
      const pt = el.points[i];
      if (pt) ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function ProjectWhiteboardView({
  projectId,
  projectSlug,
  projectTitle,
  initialElements,
  onFeedback,
}: ProjectWhiteboardViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [elements, setElements] = useState<DrawElement[]>(() => parseElements(initialElements));
  const [activeElement, setActiveElement] = useState<DrawElement | null>(null);
  const [tool, setTool] = useState<DrawTool>("pen");
  const [color, setColor] = useState<string>("#08122b");
  const [strokeSize, setStrokeSize] = useState<number>(3);
  const [isPending, startTransition] = useTransition();
  const wbChannelId = useId();

  // Realtime sync when a teammate saves the whiteboard during a Zoom meeting
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`whiteboard-${projectId}-${wbChannelId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "project_whiteboards",
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const nextData = (payload.new as { snapshot_data?: unknown[] } | null)?.snapshot_data;
          if (Array.isArray(nextData)) {
            setElements(parseElements(nextData));
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [projectId, wbChannelId]);

  // Redraw canvas whenever elements or active stroke change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle dot grid for clean diagramming
    ctx.fillStyle = "#e4e4e7";
    for (let x = 24; x < canvas.width; x += 24) {
      for (let y = 24; y < canvas.height; y += 24) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    for (const el of elements) {
      drawElement(ctx, el);
    }
    if (activeElement) {
      drawElement(ctx, activeElement);
    }
  }, [elements, activeElement]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: Math.round((e.clientX - rect.left) * scaleX),
      y: Math.round((e.clientY - rect.top) * scaleY),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const pt = getPoint(e);
    if (tool === "text") {
      const label = window.prompt("Enter text note:");
      if (label && label.trim()) {
        setElements((prev) => [
          ...prev,
          { tool: "text", color, size: strokeSize, points: [pt], text: label.trim() },
        ]);
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveElement({
      tool,
      color,
      size: strokeSize,
      points: [pt],
    });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!activeElement) return;
    const pt = getPoint(e);
    setActiveElement((prev) => {
      if (!prev) return null;
      if (prev.tool === "line" || prev.tool === "rect") {
        const start = prev.points[0] ?? pt;
        return { ...prev, points: [start, pt] };
      }
      return { ...prev, points: [...prev.points, pt] };
    });
  }

  function handlePointerUp() {
    if (!activeElement) return;
    setElements((prev) => [...prev, activeElement]);
    setActiveElement(null);
  }

  function handleExportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectSlug}-whiteboard.png`;
    a.click();
  }

  function handleSave() {
    startTransition(async () => {
      const res = await saveProjectWhiteboardAction(projectId, projectSlug, elements);
      onFeedback({ ok: res.ok, text: res.message });
    });
  }

  const tools: { id: DrawTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "pen", label: "Pen", icon: Pencil },
    { id: "highlighter", label: "Highlighter", icon: Highlighter },
    { id: "line", label: "Line", icon: Minus },
    { id: "rect", label: "Box", icon: Square },
    { id: "text", label: "Text", icon: Type },
    { id: "eraser", label: "Eraser", icon: Eraser },
  ];

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {tools.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTool(t.id)}
                title={t.label}
                className={cn(
                  "inline-flex items-center gap-1 rounded-[2px] border px-2.5 py-1.5 text-xs cursor-pointer transition-colors",
                  tool === t.id
                    ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            );
          })}

          <div className="mx-1 h-5 w-px bg-[var(--border)]" />

          {/* Colors */}
          <div className="flex items-center gap-1">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  if (tool === "eraser") setTool("pen");
                }}
                aria-label={`Color ${c}`}
                style={{ backgroundColor: c }}
                className={cn(
                  "h-5 w-5 rounded-full border-2 cursor-pointer",
                  color === c && tool !== "eraser"
                    ? "border-[var(--fg)] scale-110"
                    : "border-transparent",
                )}
              />
            ))}
          </div>

          <div className="mx-1 h-5 w-px bg-[var(--border)]" />

          {/* Stroke size */}
          <select
            aria-label="Stroke width"
            value={strokeSize}
            onChange={(e) => setStrokeSize(Number(e.target.value))}
            className="h-7 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 font-mono text-[11px]"
          >
            <option value={2}>Thin</option>
            <option value={3}>Normal</option>
            <option value={6}>Thick</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={elements.length === 0}
            onClick={() => setElements((prev) => prev.slice(0, -1))}
            title="Undo"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={elements.length === 0}
            onClick={() => setElements([])}
            title="Clear canvas"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExportPng}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            PNG
          </Button>
          <Button type="button" size="sm" disabled={isPending} onClick={handleSave}>
            <Save className="mr-1.5 h-3.5 w-3.5" />
            {isPending ? "Saving..." : "Save Board"}
          </Button>
        </div>
      </div>

      {/* Canvas */}
      <div className="overflow-hidden rounded-[2px] border border-[var(--border)] bg-white">
        <canvas
          ref={canvasRef}
          width={1400}
          height={760}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="h-[62vh] w-full touch-none cursor-crosshair block"
        />
      </div>

      <p className="font-mono text-[11px] text-[var(--fg-muted)]">
        Whiteboard for {projectTitle} · Click &ldquo;Save Board&rdquo; to sync your sketches with
        teammates in real time during Zoom calls.
      </p>
    </div>
  );
}
