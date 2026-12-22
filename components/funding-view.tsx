"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { ArrowUpRight, FileText } from "lucide-react";
import { PhotoFrame } from "@/components/photo-frame";
import { DURATIONS, EASINGS, STAGGERS, VIEWPORT } from "@/lib/motion";
import { formatDateEn, formatFileSize, formatIdr, getPublicStorageUrl, safeHref } from "@/lib/utils";
import type { FundingBundle } from "@/types/content";

interface FundingViewProps {
  funding: FundingBundle;
  contactEmail: string;
  fallbackHeroUrl: string | null;
}

const MILESTONE_STATUS_LABELS: Record<"planned" | "in_progress" | "completed", string> = {
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
};

function CountUpNumber({ target, suffix = "" }: { target: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, VIEWPORT);
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || prefersReduced) return;
    const controls = animate(0, target, {
      duration: 1.0,
      ease: EASINGS.expoOut,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, target, prefersReduced]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefersReduced ? target : display}
      {suffix}
    </span>
  );
}

function MilestoneCheckmark() {
  const prefersReduced = useReducedMotion();
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-[var(--fg)]" fill="none" aria-hidden="true">
      <motion.path
        d="M4 10.5L8 14.5L16 6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
        initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={VIEWPORT}
        transition={{ duration: 0.45, ease: EASINGS.expoOut }}
      />
    </svg>
  );
}

function SafeEmailLink({ email }: { email: string }) {
  return (
    <a
      href={`mailto:${email}`}
      className="inline-block whitespace-nowrap [word-break:keep-all] [overflow-wrap:normal] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:text-[var(--fg)] hover:decoration-[var(--brand-mark)]"
    >
      {email}
    </a>
  );
}

export function FundingView({ funding, contactEmail, fallbackHeroUrl }: FundingViewProps) {
  const prefersReduced = useReducedMotion();
  const { program, budgetItems, milestones, deliverables, updates, documents } = funding;

  if (!program) {
    return (
      <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
          Public Funding
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
          Public funding, in the open.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--fg-muted)]">
          No public funding report is currently published.
        </p>
        <p className="mt-8 text-sm text-[var(--fg-muted)]">
          Questions about this funding? Write to <SafeEmailLink email={contactEmail} />.
        </p>
      </section>
    );
  }

  const heroUrl =
    getPublicStorageUrl("funding-docs", program.hero_image_path) ?? fallbackHeroUrl;

  const totalUsedIdr = budgetItems.reduce((sum, item) => sum + Number(item.used_idr || 0), 0);
  const sumPlannedIdr = budgetItems.reduce((sum, item) => sum + Number(item.planned_idr || 0), 0);
  const totalBudgetIdr =
    Number(program.total_budget_idr) > 0 ? Number(program.total_budget_idr) : sumPlannedIdr;
  const remainingIdr = Math.max(0, totalBudgetIdr - totalUsedIdr);
  const budgetUsedPct =
    totalBudgetIdr > 0 ? Math.min(100, Math.round((totalUsedIdr / totalBudgetIdr) * 100)) : 0;

  const overallCompletion =
    milestones.length > 0
      ? Math.round(
        milestones.reduce((sum, m) => sum + Number(m.progress || 0), 0) / milestones.length,
      )
      : 0;

  return (
    <div className="bg-[var(--bg)]">
      {/* Top Hero Photo */}
      <div className="group relative h-[42vh] min-h-[280px] w-full overflow-hidden border-b border-[var(--border)] bg-[#1a1a1a] sm:h-[54vh]">
        <PhotoFrame
          src={heroUrl}
          alt={program.hero_image_alt || `${program.project_name} at MNTA`}
          placeholderLabel={`${program.project_name} — studio photo, 2400 × 1350`}
          sizes="100vw"
          priority
        />
      </div>

      {/* a) Header & b) Funder and program */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Funding Transparency
            </p>
            <div className="mt-4 overflow-hidden">
              <motion.h1
                initial={prefersReduced ? { opacity: 1 } : { y: "100%" }}
                animate={{ y: "0%", opacity: 1 }}
                transition={{ duration: DURATIONS.reveal, ease: EASINGS.expoOut }}
                className="text-3xl font-semibold tracking-tight sm:text-5xl"
              >
                Public funding, in the open.
              </motion.h1>
            </div>
            <motion.p
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DURATIONS.reveal, delay: 0.1, ease: EASINGS.expoOut }}
              className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg"
            >
              {program.summary}
            </motion.p>
            <p className="mt-6 font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Last updated: {formatDateEn(program.updated_at)}
            </p>
          </div>

          <dl className="space-y-5 border-t border-[var(--border)] pt-6 text-sm lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <div>
              <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                Funder
              </dt>
              <dd className="mt-1 font-medium text-[var(--fg)]">{program.funder_name}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                Program
              </dt>
              <dd className="mt-1 text-[var(--fg)]">{program.program_name}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                Funded Project
              </dt>
              <dd className="mt-1 font-medium text-[var(--fg)]">{program.project_name}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                Grant Period
              </dt>
              <dd className="mt-1 tabular-nums text-[var(--fg-muted)]">
                {formatDateEn(program.start_date)} &ndash; {formatDateEn(program.end_date)}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* c) Overall progress */}
      <section className="border-t border-[var(--border)] bg-[var(--bg-subtle)] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-5">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                Overall Project Completion
              </p>
              <div className="mt-4 flex items-baseline gap-3">
                <span className="text-5xl font-semibold tracking-tight sm:text-6xl">
                  <CountUpNumber target={overallCompletion} suffix="%" />
                </span>
                <span className="font-mono text-xs uppercase tracking-wider text-[var(--fg-muted)]">
                  across {milestones.length} {milestones.length === 1 ? "milestone" : "milestones"}
                </span>
              </div>
              <div
                className="mt-6 h-[3px] w-full overflow-hidden bg-[var(--border)]"
                role="progressbar"
                aria-valuenow={overallCompletion}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Overall project completion"
              >
                <motion.div
                  className="h-full origin-left bg-[var(--fg)]"
                  initial={prefersReduced ? { scaleX: overallCompletion / 100 } : { scaleX: 0 }}
                  whileInView={{ scaleX: overallCompletion / 100 }}
                  viewport={VIEWPORT}
                  transition={{ duration: DURATIONS.slowReveal, ease: EASINGS.expoOut }}
                />
              </div>
            </div>

            <div className="grid gap-6 border-t border-[var(--border)] pt-6 sm:grid-cols-3 lg:col-span-7 lg:border-t-0 lg:pt-0">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                  Total Budget
                </p>
                <p className="mt-2 whitespace-nowrap text-base font-medium tabular-nums sm:text-lg">
                  {formatIdr(totalBudgetIdr)}
                </p>
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                  Used ({budgetUsedPct}%)
                </p>
                <p className="mt-2 whitespace-nowrap text-base font-medium tabular-nums sm:text-lg">
                  {formatIdr(totalUsedIdr)}
                </p>
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                  Remaining
                </p>
                <p className="mt-2 whitespace-nowrap text-base font-medium tabular-nums text-[var(--fg-muted)] sm:text-lg">
                  {formatIdr(remainingIdr)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* d) Budget allocation */}
      {budgetItems.length > 0 && (
        <section className="border-t border-[var(--border)] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                  Budget Allocation
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                  Planned versus used by category
                </h2>
              </div>
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                Amounts in IDR
              </p>
            </div>

            <div className="mt-10 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {budgetItems.map((item, idx) => {
                const planned = Number(item.planned_idr || 0);
                const used = Number(item.used_idr || 0);
                const ratio = planned > 0 ? Math.min(1, used / planned) : 0;
                const pct = planned > 0 ? Math.round((used / planned) * 100) : 0;

                return (
                  <div key={item.id} className="py-5">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
                      <span className="text-base font-medium text-[var(--fg)]">
                        {item.category}
                      </span>
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-[var(--fg-muted)]">
                        <span>Used: {formatIdr(used)}</span>
                        <span>Planned: {formatIdr(planned)}</span>
                        <span className="text-[var(--fg)]">{pct}%</span>
                      </div>
                    </div>
                    <div
                      className="mt-3 h-[2px] w-full overflow-hidden bg-[var(--border)]"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${item.category} budget usage`}
                    >
                      <motion.div
                        className="h-full origin-left bg-[var(--fg)]"
                        initial={prefersReduced ? { scaleX: ratio } : { scaleX: 0 }}
                        whileInView={{ scaleX: ratio }}
                        viewport={VIEWPORT}
                        transition={{
                          duration: DURATIONS.reveal,
                          delay: prefersReduced ? 0 : idx * STAGGERS.gridRow,
                          ease: EASINGS.expoOut,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* e) Milestones (vertical timeline, no numbering) */}
      {milestones.length > 0 && (
        <section className="border-t border-[var(--border)] bg-[var(--bg-subtle)] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Milestones
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              Work timeline
            </h2>

            <div className="relative mt-12 pl-7 sm:pl-10">
              {/* Vertical timeline line */}
              <motion.span
                aria-hidden="true"
                className="absolute bottom-2 left-[5px] top-2 w-[1px] origin-top bg-[var(--border-strong)] sm:left-[7px]"
                initial={prefersReduced ? { scaleY: 1 } : { scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={VIEWPORT}
                transition={{ duration: DURATIONS.slowReveal, ease: EASINGS.sharpInOut }}
              />

              <ul className="space-y-10">
                {milestones.map((m) => {
                  const isCompleted = m.status === "completed";
                  return (
                    <li key={m.id} className="relative">
                      {/* Timeline node */}
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full border sm:-left-[37px] ${isCompleted
                            ? "border-[var(--fg)] bg-[var(--fg)]"
                            : m.status === "in_progress"
                              ? "border-[var(--brand-mark)] bg-[var(--bg)]"
                              : "border-[var(--border-strong)] bg-[var(--bg)]"
                          }`}
                      />

                      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-lg font-medium text-[var(--fg)]">{m.title}</h3>
                          {isCompleted && <MilestoneCheckmark />}
                        </div>
                        <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-wider text-[var(--fg-muted)]">
                          <span>{MILESTONE_STATUS_LABELS[m.status]}</span>
                          <span>&middot;</span>
                          <span className="tabular-nums">{m.progress}%</span>
                          <span>&middot;</span>
                          <span className="tabular-nums">{formatDateEn(m.target_date)}</span>
                        </div>
                      </div>

                      {m.description && (
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--fg-muted)]">
                          {m.description}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* f) Deliverables */}
      {deliverables.length > 0 && (
        <section className="border-t border-[var(--border)] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Deliverables
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              Required outputs
            </h2>

            <ul className="mt-10 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {deliverables.map((d) => {
                const isExternal = Boolean(d.url && /^https?:\/\//.test(d.url));
                return (
                  <li
                    key={d.id}
                    className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                  >
                    <span className="text-base font-medium text-[var(--fg)]">{d.title}</span>
                    <div className="flex items-center gap-4">
                      <span className="rounded-[2px] border border-[var(--border)] px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                        {d.status}
                      </span>
                      {d.url ? (
                        isExternal ? (
                          <a
                            href={safeHref(d.url) ?? "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-[var(--fg)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--brand-mark)]"
                          >
                            View
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                          </a>
                        ) : (
                          <Link
                            href={safeHref(d.url) ?? "#"}
                            className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-[var(--fg)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--brand-mark)]"
                          >
                            View
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                          </Link>
                        )
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* g) Progress updates */}
      {updates.length > 0 && (
        <section className="border-t border-[var(--border)] bg-[var(--bg-subtle)] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Progress Updates
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              Field &amp; build log
            </h2>

            <div className="mt-10 space-y-12">
              {updates.map((u) => {
                const photos = (u.photo_paths ?? [])
                  .map((p) => getPublicStorageUrl("funding-docs", p))
                  .filter((url): url is string => Boolean(url));

                return (
                  <article
                    key={u.id}
                    className="grid gap-6 border-t border-[var(--border)] pt-8 lg:grid-cols-12"
                  >
                    <div className="lg:col-span-3">
                      <time
                        dateTime={u.published_at}
                        className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]"
                      >
                        {formatDateEn(u.published_at)}
                      </time>
                    </div>

                    <div className="lg:col-span-9">
                      <h3 className="text-xl font-medium text-[var(--fg)]">{u.title}</h3>
                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
                        {u.body}
                      </p>

                      {photos.length > 0 && (
                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                          {photos.map((photoUrl, idx) => (
                            <motion.div
                              key={photoUrl}
                              initial={
                                prefersReduced
                                  ? { opacity: 1 }
                                  : { clipPath: "inset(0 0 100% 0)" }
                              }
                              animate={
                                prefersReduced
                                  ? { opacity: 1 }
                                  : { clipPath: "inset(0 0 0% 0)" }
                              }
                              transition={{
                                duration: DURATIONS.reveal,
                                delay: prefersReduced ? 0 : idx * STAGGERS.column,
                                ease: EASINGS.expoOut,
                              }}
                              className="group relative aspect-[16/10] overflow-hidden border border-[var(--border)] bg-[#1a1a1a]"
                            >
                              <PhotoFrame
                                src={photoUrl}
                                alt={`${u.title} photo ${idx + 1}`}
                                placeholderLabel={`${u.title} photo ${idx + 1}`}
                                sizes="(max-width: 640px) 100vw, 420px"
                              />
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* h) Documents */}
      {documents.length > 0 && (
        <section className="border-t border-[var(--border)] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Documents
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              Public reports
            </h2>

            <ul className="mt-10 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {documents.map((doc) => {
                const fileUrl = getPublicStorageUrl("funding-docs", doc.file_path);
                return (
                  <li
                    key={doc.id}
                    className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 shrink-0 text-[var(--fg-muted)]" aria-hidden />
                      <span className="text-base font-medium text-[var(--fg)]">{doc.title}</span>
                    </div>
                    <div className="flex items-center gap-4 font-mono text-xs text-[var(--fg-muted)]">
                      <span>{formatDateEn(doc.published_at)}</span>
                      <span>&middot;</span>
                      <span>{formatFileSize(doc.file_size_bytes)}</span>
                      {fileUrl && (
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 uppercase tracking-wider text-[var(--fg)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--brand-mark)]"
                        >
                          Download
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* i) Contact line */}
      <section className="border-t border-[var(--border)] py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <p className="text-sm text-[var(--fg-muted)]">
            Questions about this funding? Write to <SafeEmailLink email={contactEmail} />.
          </p>
        </div>
      </section>
    </div>
  );
}
