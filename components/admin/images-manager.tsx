"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateSiteImageSlotAction } from "@/app/admin/actions";
import { PhotoFrame } from "@/components/photo-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getPublicStorageUrl } from "@/lib/utils";
import type { SiteImagesSettings } from "@/types/content";

interface SlotDef {
  slot:
    | "hero"
    | "about_primary"
    | "about_secondary"
    | "services_game"
    | "services_software"
    | "footer_band";
  title: string;
  recommended: string;
  aspectClass: string;
}

const SLOTS: SlotDef[] = [
  {
    slot: "hero",
    title: "Hero Centerpiece",
    recommended: "2400 × 1350 (16:9 landscape)",
    aspectClass: "aspect-[16/9]",
  },
  {
    slot: "about_primary",
    title: "About — Primary",
    recommended: "1600 × 2000 (4:5 portrait)",
    aspectClass: "aspect-[4/5]",
  },
  {
    slot: "about_secondary",
    title: "About — Secondary",
    recommended: "1200 × 1500 (4:5 portrait)",
    aspectClass: "aspect-[4/5]",
  },
  {
    slot: "services_game",
    title: "Services — Game Development",
    recommended: "1600 × 1000 (16:10 landscape)",
    aspectClass: "aspect-[16/10]",
  },
  {
    slot: "services_software",
    title: "Services — Software Development",
    recommended: "1600 × 1000 (16:10 landscape)",
    aspectClass: "aspect-[16/10]",
  },
  {
    slot: "footer_band",
    title: "Footer Wide Band",
    recommended: "2400 × 900 (wide landscape)",
    aspectClass: "aspect-[21/9]",
  },
];

export function ImagesManager({ initialImages }: { initialImages: SiteImagesSettings }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateSiteImageSlotAction(formData);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  function handleClear(slot: SlotDef["slot"], alt: string) {
    const formData = new FormData();
    formData.set("slot", slot);
    formData.set("alt", alt);
    formData.set("clear", "true");
    startTransition(async () => {
      const res = await updateSiteImageSlotAction(formData);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Site Images</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Upload photography to the <code className="font-mono text-xs">site-media</code> bucket and manage alt text.
          Photos render grayscale by default and reveal color on hover.
        </p>
      </div>

      {feedback && (
        <p role="status" className="border-l-2 border-[var(--fg)] pl-3 text-sm">
          {feedback}
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {SLOTS.map((item) => {
          const path = initialImages[`${item.slot}_path`];
          const alt = initialImages[`${item.slot}_alt`];
          const url = getPublicStorageUrl("site-media", path);

          return (
            <form
              key={item.slot}
              onSubmit={handleSubmit}
              className="flex flex-col justify-between gap-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <input type="hidden" name="slot" value={item.slot} />

              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-medium">{item.title}</h2>
                  <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                    {item.recommended}
                  </span>
                </div>

                <div className={`group relative w-full overflow-hidden border border-[var(--border)] ${item.aspectClass}`}>
                  <PhotoFrame
                    src={url}
                    alt={alt || item.title}
                    placeholderLabel={`${item.title}, ${item.recommended}`}
                    sizes="(max-width: 768px) 100vw, 500px"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium">Alt Text</label>
                  <Input
                    name="alt"
                    defaultValue={alt}
                    placeholder={`Describe ${item.title.toLowerCase()}`}
                    className="mt-1"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium">Upload Image (max 10 MB)</label>
                  <input
                    name="file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="mt-1.5 block w-full text-xs file:mr-3 file:rounded-[2px] file:border file:border-[var(--border)] file:bg-transparent file:px-3 file:py-1.5 file:text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Button type="submit" size="sm" disabled={isPending}>
                  {isPending ? "Saving..." : "Save Slot"}
                </Button>
                {path && (
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={isPending}
                    onClick={() => handleClear(item.slot, alt)}
                  >
                    Remove Photo
                  </Button>
                )}
              </div>
            </form>
          );
        })}
      </div>
    </div>
  );
}
