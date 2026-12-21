"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { animate, AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { PhotoFrame } from "@/components/photo-frame";
import { SectionTone } from "@/components/motion/section-tone";
import { TransitionLink } from "@/components/motion/transition-link";
import { DURATIONS, EASINGS, VIEWPORT } from "@/lib/motion";
import { cn, getPublicStorageUrl } from "@/lib/utils";
import type { ProjectCategory, ProjectStatus, ProjectWithDetails } from "@/types/content";

interface ProjectsSectionProps {
  projects: ProjectWithDetails[];
}

type StatusFilter = "all" | ProjectStatus;
type CategoryFilter = "all" | ProjectCategory;

function ProjectProgressBar({ title, progress }: { title: string; progress: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const prefersReduced = useReducedMotion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!inView || prefersReduced) return;
    const controls = animate(0, progress, {
      duration: DURATIONS.slowReveal,
      ease: EASINGS.expoOut,
      onUpdate: (v) => setCount(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, prefersReduced, progress]);

  return (
    <div ref={ref} className="mt-4 border-t border-[var(--invert-border)] pt-3">
      <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[var(--invert-muted)]">
        <span>Progress</span>
        <span className="tabular-nums">{prefersReduced ? progress : count}%</span>
      </div>
      <div
        className="mt-2 h-[2px] w-full bg-neutral-800"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${title} progress`}
      >
        <motion.div
          initial={prefersReduced ? { scaleX: progress / 100 } : { scaleX: 0 }}
          animate={inView ? { scaleX: progress / 100 } : undefined}
          transition={{ duration: DURATIONS.slowReveal, ease: EASINGS.expoOut }}
          className="h-full w-full origin-left bg-[var(--invert-fg)]"
        />
      </div>
    </div>
  );
}

export function ProjectsSection({ projects }: ProjectsSectionProps) {
  const prefersReduced = useReducedMotion();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");

  const pinWrapperRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
      return true;
    });
  }, [projects, statusFilter, categoryFilter]);

  useEffect(() => {
    if (prefersReduced || filtered.length <= 1) return;
    const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    if (!isDesktop) return;

    let ctx: { revert: () => void } | null = null;
    let cancelled = false;

    async function setupPin() {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled || !pinWrapperRef.current || !trackRef.current) return;

      gsap.registerPlugin(ScrollTrigger);

      const wrapper = pinWrapperRef.current;
      const track = trackRef.current;

      ctx = gsap.context(() => {
        const getDistance = () => Math.max(0, track.scrollWidth - wrapper.clientWidth);
        if (getDistance() <= 0) return;

        gsap.to(track, {
          x: () => -getDistance(),
          ease: "none",
          scrollTrigger: {
            trigger: wrapper,
            start: "top 88px",
            end: () => `+=${getDistance()}`,
            scrub: 0.7,
            pin: true,
            invalidateOnRefresh: true,
          },
        });
      }, wrapper);
    }

    setupPin();

    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, [filtered.length, statusFilter, categoryFilter, prefersReduced]);

  return (
    <SectionTone
      id="projects"
      tone="light-to-dark"
      className="border-t border-[var(--invert-border)] py-24 text-[var(--invert-fg)] sm:py-32 lg:py-44"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-8 border-b border-[var(--invert-border)] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--invert-muted)]">
              Projects
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              Active builds and shipped work.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "All"],
                  ["ongoing", "Ongoing"],
                  ["completed", "Completed"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStatusFilter(value)}
                  className={cn(
                    "rounded-[2px] border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer",
                    statusFilter === value
                      ? "border-[var(--invert-fg)] bg-[var(--invert-fg)] text-[var(--invert-bg)]"
                      : "border-[var(--invert-border)] text-[var(--invert-muted)] hover:border-[var(--brand-mark)] hover:text-[var(--invert-fg)]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "All Types"],
                  ["game", "Game"],
                  ["software", "Software"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setCategoryFilter(value)}
                  className={cn(
                    "rounded-[2px] border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer",
                    categoryFilter === value
                      ? "border-[var(--invert-fg)] bg-[var(--invert-fg)] text-[var(--invert-bg)]"
                      : "border-[var(--invert-border)] text-[var(--invert-muted)] hover:border-[var(--brand-mark)] hover:text-[var(--invert-fg)]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="py-20 text-sm text-[var(--invert-muted)]">
            No projects match this filter combination.
          </p>
        ) : (
          <div ref={pinWrapperRef} className="mt-12 overflow-hidden">
            <motion.div
              ref={trackRef}
              layout
              className="grid grid-cols-1 gap-8 lg:flex lg:w-max lg:flex-row lg:gap-8"
            >
              <AnimatePresence mode="popLayout">
                {filtered.map((project, index) => {
                  const thumbUrl = getPublicStorageUrl("project-media", project.thumbnail_path);
                  const isOngoing = project.status === "ongoing";

                  return (
                    <motion.div
                      key={project.id}
                      layout
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                      animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                      transition={{ duration: 0.4, ease: EASINGS.expoOut }}
                      className="w-full lg:w-[440px] lg:shrink-0"
                    >
                      <TransitionLink
                        href={`/project/${project.slug}`}
                        data-cursor="View"
                        className="group flex h-full flex-col justify-between border border-[var(--invert-border)] bg-transparent transition-colors hover:border-[var(--brand-mark)]"
                      >
                        <div>
                          <motion.div
                            initial={
                              prefersReduced
                                ? { opacity: 1 }
                                : { clipPath: "inset(0 0 100% 0)" }
                            }
                            whileInView={{ clipPath: "inset(0 0 0% 0)" }}
                            viewport={VIEWPORT}
                            transition={{
                              duration: DURATIONS.reveal,
                              delay: prefersReduced ? 0 : Math.min(index, 2) * 0.08,
                              ease: EASINGS.sharpInOut,
                            }}
                            style={{ viewTransitionName: `project-thumb-${project.slug}` }}
                            className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--invert-border)] bg-neutral-900"
                          >
                            <PhotoFrame
                              src={thumbUrl}
                              alt={project.title}
                              placeholderLabel={`${project.title}, 1600 × 1000`}
                              sizes="(max-width: 1024px) 100vw, 440px"
                              imageClassName="group-hover:scale-[0.98]"
                            />
                          </motion.div>

                          <div className="p-6">
                            <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--invert-muted)]">
                              <span>
                                {project.category} &mdash; {isOngoing ? "Ongoing" : "Completed"}
                              </span>
                              <span className="tabular-nums">{project.year}</span>
                            </div>

                            <div className="mt-3 flex items-start justify-between gap-2">
                              <h3 className="text-xl font-medium tracking-tight text-[var(--invert-fg)]">
                                {project.title}
                              </h3>
                              <ArrowUpRight
                                className="mt-1 h-4 w-4 shrink-0 text-[var(--invert-muted)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--invert-fg)]"
                                aria-hidden
                              />
                            </div>

                            <p className="mt-2.5 text-sm leading-relaxed text-[var(--invert-muted)]">
                              {project.summary}
                            </p>
                          </div>
                        </div>

                        <div className="px-6 pb-6">
                          {project.tech.length > 0 && (
                            <p className="font-mono text-[11px] text-[var(--invert-muted)]">
                              {project.tech.join(" / ")}
                            </p>
                          )}

                          {isOngoing && (
                            <ProjectProgressBar title={project.title} progress={project.progress} />
                          )}
                        </div>
                      </TransitionLink>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          </div>
        )}
      </div>
    </SectionTone>
  );
}
