"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { PhotoFrame } from "@/components/photo-frame";
import { SectionTone } from "@/components/motion/section-tone";
import { TransitionLink } from "@/components/motion/transition-link";
import { DURATIONS, EASINGS, STAGGERS, VIEWPORT } from "@/lib/motion";
import { getPublicStorageUrl, safeHref } from "@/lib/utils";
import type { TeamMemberRow } from "@/types/content";

interface TeamSectionProps {
  team: TeamMemberRow[];
}

export function TeamSection({ team }: TeamSectionProps) {
  const prefersReduced = useReducedMotion();

  return (
    <SectionTone
      id="team"
      tone="dark-to-light"
      className="border-t border-[var(--border)] py-24 sm:py-32 lg:py-44"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Team
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              People behind the studio.
            </h2>
          </div>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)] tabular-nums">
            {team.length} Members
          </p>
        </div>

        <div className="mt-14 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {team.map((member, index) => {
            const photoUrl = getPublicStorageUrl("team-photos", member.photo_path);
            const columnDelay = (index % 4) * STAGGERS.column;

            return (
              <article key={member.id} className="group flex flex-col">
                <TransitionLink
                  href={`/team/${member.slug}`}
                  data-cursor="View"
                  style={{ viewTransitionName: `team-photo-${member.slug}` }}
                  className="relative block aspect-[4/5] w-full overflow-hidden border border-[var(--border)] bg-[var(--bg-subtle)] transition-colors group-hover:border-[var(--brand-mark)]"
                >
                  <PhotoFrame
                    src={photoUrl}
                    alt={member.name}
                    placeholderLabel={`${member.name}, 1200 × 1500`}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  />

                  {/* Curtain wipe: solid block slides off the image */}
                  {!prefersReduced && (
                    <motion.div
                      aria-hidden="true"
                      initial={{ y: "0%" }}
                      whileInView={{ y: "-100%" }}
                      viewport={VIEWPORT}
                      transition={{
                        duration: DURATIONS.reveal,
                        delay: columnDelay,
                        ease: EASINGS.sharpInOut,
                      }}
                      className="pointer-events-none absolute inset-0 bg-[var(--bg)]"
                    />
                  )}
                </TransitionLink>

                <div className="mt-3.5 flex items-start justify-between gap-2 transition-transform duration-200 group-hover:translate-x-1">
                  <div>
                    <h3 className="text-base font-medium tracking-tight">
                      <TransitionLink
                        href={`/team/${member.slug}`}
                        className="hover:underline hover:decoration-[var(--brand-mark)] hover:underline-offset-4"
                      >
                        {member.name}
                      </TransitionLink>
                    </h3>
                    <p className="mt-0.5 text-sm text-[var(--fg-muted)]">{member.role}</p>
                  </div>
                  <TransitionLink
                    href={`/team/${member.slug}`}
                    aria-label={`${member.name} profile`}
                    className="mt-0.5 text-[var(--fg-muted)] transition-colors group-hover:text-[var(--fg)]"
                  >
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </TransitionLink>
                </div>

                {(member.linkedin_url || member.github_url || member.instagram_url) && (
                  <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                    {member.linkedin_url && (
                      <a
                        href={safeHref(member.linkedin_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[var(--fg)]"
                      >
                        LinkedIn
                      </a>
                    )}
                    {member.github_url && (
                      <a
                        href={safeHref(member.github_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[var(--fg)]"
                      >
                        GitHub
                      </a>
                    )}
                    {member.instagram_url && (
                      <a
                        href={safeHref(member.instagram_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[var(--fg)]"
                      >
                        Instagram
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </SectionTone>
  );
}
