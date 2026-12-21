"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateSiteSettingAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { SiteSettingsBundle } from "@/types/content";

export function SettingsManager({ initialSettings }: { initialSettings: SiteSettingsBundle }) {
  const router = useRouter();
  const [hero, setHero] = useState(initialSettings.hero);
  const [foundedYear, setFoundedYear] = useState(initialSettings.about.founded_year);
  const [aboutText, setAboutText] = useState(initialSettings.about.paragraphs.join("\n\n"));
  const [contact, setContact] = useState(initialSettings.contact);
  const [social, setSocial] = useState(initialSettings.social);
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
    </div>
  );
}
