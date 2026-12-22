"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  updateSiteSettingAction,
  uploadPartnerLogoAction,
  upsertPartnersAction,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { FileInput } from "@/components/ui/file-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PartnerItem, SiteSettingsBundle } from "@/types/content";

export function SettingsManager({ initialSettings }: { initialSettings: SiteSettingsBundle }) {
  const router = useRouter();
  const [hero, setHero] = useState(initialSettings.hero);
  const [foundedYear, setFoundedYear] = useState(initialSettings.about.founded_year);
  const [aboutText, setAboutText] = useState(initialSettings.about.paragraphs.join("\n\n"));
  const [contact, setContact] = useState(initialSettings.contact);
  const [social, setSocial] = useState(initialSettings.social);
  const [partners, setPartners] = useState<PartnerItem[]>(initialSettings.partners ?? []);
  const [newPartnerName, setNewPartnerName] = useState("");
  const [newPartnerLogoUrl, setNewPartnerLogoUrl] = useState("");
  const [uploadingLogoId, setUploadingLogoId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save(key: "hero" | "about" | "contact" | "social", value: unknown) {
    startTransition(async () => {
      const res = await updateSiteSettingAction(key, value);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Site Settings</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Edit hero copy, about paragraphs, contact details, and social links.
        </p>
      </div>

      {feedback && <p role="status" className="border-l-2 border-[var(--fg)] pl-3 text-sm">{feedback}</p>}

      <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-medium">Hero</h2>
        <div className="grid gap-4">
          <div>
            <label className="block text-xs font-medium">Headline (max 8 words)</label>
            <Input
              value={hero.headline}
              onChange={(e) => setHero({ ...hero, headline: e.target.value })}
              className="mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium">One-sentence description</label>
            <Textarea
              value={hero.description}
              onChange={(e) => setHero({ ...hero, description: e.target.value })}
              className="mt-1 min-h-[70px]"
            />
          </div>
        </div>
        <Button size="sm" disabled={isPending} onClick={() => save("hero", hero)}>
          Save Hero
        </Button>
      </section>

      <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-medium">About</h2>
        <div className="grid gap-4">
          <div className="max-w-xs">
            <label className="block text-xs font-medium">Founded Year</label>
            <Input
              type="number"
              value={foundedYear}
              onChange={(e) => setFoundedYear(Number(e.target.value))}
              className="mt-1 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium">Paragraphs (separate with a blank line)</label>
            <Textarea
              value={aboutText}
              onChange={(e) => setAboutText(e.target.value)}
              className="mt-1 min-h-[160px]"
            />
          </div>
        </div>
        <Button
          size="sm"
          disabled={isPending}
          onClick={() =>
            save("about", {
              founded_year: foundedYear,
              paragraphs: aboutText
                .split(/\n\n+/)
                .map((p) => p.trim())
                .filter(Boolean),
            })
          }
        >
          Save About
        </Button>
      </section>

      <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-medium">Contact</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium">Email</label>
            <Input
              value={contact.email}
              onChange={(e) => setContact({ ...contact, email: e.target.value })}
              className="mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium">Phone / WhatsApp</label>
            <Input
              value={contact.phone}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
              className="mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium">City</label>
            <Input
              value={contact.location}
              onChange={(e) => setContact({ ...contact, location: e.target.value })}
              className="mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium">Response Time Note</label>
            <Input
              value={contact.response_time}
              onChange={(e) => setContact({ ...contact, response_time: e.target.value })}
              className="mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium">Street Address</label>
            <Input
              value={contact.address}
              onChange={(e) => setContact({ ...contact, address: e.target.value })}
              className="mt-1"
            />
          </div>
        </div>
        <Button size="sm" disabled={isPending} onClick={() => save("contact", contact)}>
          Save Contact
        </Button>
      </section>

      <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-medium">Social Channels</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["instagram", "linkedin", "github", "itch", "youtube"] as const).map((key) => (
            <div key={key}>
              <label className="block text-xs font-medium capitalize">{key}</label>
              <Input
                value={social[key] ?? ""}
                onChange={(e) => setSocial({ ...social, [key]: e.target.value || null })}
                placeholder="https://..."
                className="mt-1"
              />
            </div>
          ))}
        </div>
        <Button size="sm" disabled={isPending} onClick={() => save("social", social)}>
          Save Social Channels
        </Button>
      </section>

      <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium">Partners &amp; Collaborators (Landing Marquee)</h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Add, remove, reorder, or upload logos for companies/institutions shown on the landing page.
            </p>
          </div>
          <Button
            size="sm"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await upsertPartnersAction(partners);
                setFeedback(res.message);
                if (res.ok) router.refresh();
              })
            }
          >
            Save Partners
          </Button>
        </div>

        <div className="space-y-2.5">
          {partners.map((partner, idx) => (
            <div
              key={partner.id}
              className="grid gap-3 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-3 sm:grid-cols-12 sm:items-center"
            >
              <div className="flex items-center gap-3 sm:col-span-4">
                {partner.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={partner.logo_url}
                    alt={partner.name}
                    className="h-8 w-10 shrink-0 object-contain"
                  />
                ) : (
                  <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-[2px] border border-[var(--border)] font-mono text-[10px] text-[var(--fg-muted)]">
                    No logo
                  </span>
                )}
                <Input
                  value={partner.name}
                  onChange={(e) =>
                    setPartners((prev) =>
                      prev.map((p) => (p.id === partner.id ? { ...p, name: e.target.value } : p)),
                    )
                  }
                  placeholder="Company / institution name"
                  className="h-8 text-xs"
                />
              </div>

              <div className="sm:col-span-4">
                <Input
                  value={partner.logo_url ?? ""}
                  onChange={(e) =>
                    setPartners((prev) =>
                      prev.map((p) =>
                        p.id === partner.id ? { ...p, logo_url: e.target.value || null } : p,
                      ),
                    )
                  }
                  placeholder="/partners/logo.svg or https://..."
                  className="h-8 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <FileInput
                  accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                  maxSizeMb={2}
                  onFilesChange={async (files) => {
                    const file = files[0];
                    if (!file) return;
                    setUploadingLogoId(partner.id);
                    const fd = new FormData();
                    fd.set("file", file);
                    const res = await uploadPartnerLogoAction(fd);
                    setUploadingLogoId(null);
                    setFeedback(res.message);
                    if (res.ok && res.url) {
                      setPartners((prev) =>
                        prev.map((p) => (p.id === partner.id ? { ...p, logo_url: res.url! } : p)),
                      );
                    }
                  }}
                />
                {uploadingLogoId === partner.id && (
                  <span className="font-mono text-[10px] text-[var(--fg-muted)]">Uploading...</span>
                )}
              </div>

              <div className="flex items-center justify-end gap-1 sm:col-span-2">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() =>
                    setPartners((prev) => {
                      const next = [...prev];
                      const tmp = next[idx - 1]!;
                      next[idx - 1] = next[idx]!;
                      next[idx] = tmp;
                      return next;
                    })
                  }
                  className="rounded-[2px] border border-[var(--border)] p-1.5 text-[var(--fg-muted)] hover:text-[var(--fg)] disabled:opacity-30 cursor-pointer"
                  title="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === partners.length - 1}
                  onClick={() =>
                    setPartners((prev) => {
                      const next = [...prev];
                      const tmp = next[idx + 1]!;
                      next[idx + 1] = next[idx]!;
                      next[idx] = tmp;
                      return next;
                    })
                  }
                  className="rounded-[2px] border border-[var(--border)] p-1.5 text-[var(--fg-muted)] hover:text-[var(--fg)] disabled:opacity-30 cursor-pointer"
                  title="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPartners((prev) => prev.filter((p) => p.id !== partner.id))}
                  className="rounded-[2px] border border-[var(--border)] p-1.5 text-[var(--fg-muted)] hover:text-red-500 cursor-pointer"
                  title="Remove partner"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-12 sm:items-center">
          <Input
            value={newPartnerName}
            onChange={(e) => setNewPartnerName(e.target.value)}
            placeholder="New partner / company name"
            className="h-8 text-xs sm:col-span-5"
          />
          <Input
            value={newPartnerLogoUrl}
            onChange={(e) => setNewPartnerLogoUrl(e.target.value)}
            placeholder="Optional logo URL (/partners/... or https://...)"
            className="h-8 text-xs sm:col-span-5"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!newPartnerName.trim()}
            onClick={() => {
              const cleanName = newPartnerName.trim();
              if (!cleanName) return;
              setPartners((prev) => [
                ...prev,
                {
                  id: `partner-${Date.now()}`,
                  name: cleanName,
                  logo_url: newPartnerLogoUrl.trim() || null,
                },
              ]);
              setNewPartnerName("");
              setNewPartnerLogoUrl("");
            }}
            className="sm:col-span-2"
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add
          </Button>
        </div>
      </section>
    </div>
  );
}
