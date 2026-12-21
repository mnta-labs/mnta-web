"use client";

import { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { PhotoFrame } from "@/components/photo-frame";
import { DURATIONS, EASINGS } from "@/lib/motion";
import { getPublicStorageUrl } from "@/lib/utils";

interface AboutSectionProps {
  foundedYear: number;
  yearsActive: number;
  projectCount: number;
  teamCount: number;
  paragraphs: string[];
  primaryImagePath: string | null;
  primaryImageAlt: string;
  secondaryImagePath: string | null;
  secondaryImageAlt: string;
}

function ScrubWord({
  word,
  progress,
  range,
}: {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.22, 1]);
  return (
    <motion.span style={{ opacity }} className="mr-[0.28em] inline-block">
      {word}
    </motion.span>
  );
}

function ScrubParagraph({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.88", "end 0.55"],
  });

  const words = text.split(/\s+/);

  if (prefersReduced) {
    return <p className="text-lg leading-relaxed text-[var(--fg)] sm:text-xl">{text}</p>;
  }

  return (
    <p ref={ref} className="text-lg leading-relaxed text-[var(--fg)] sm:text-xl">
      {words.map((word, idx) => {
        const start = idx / words.length;
        const end = Math.min(1, start + 1 / words.length + 0.08);
        return <ScrubWord key={idx} word={word} progress={scrollYProgress} range={[start, end]} />;
      })}
    </p>
  );
}

function CountUpStat({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || prefersReduced) return;
    const controls = animate(0, value, {
      duration: DURATIONS.slowReveal,
      ease: EASINGS.expoOut,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, prefersReduced, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefersReduced ? value : display}
    </span>
  );
}

export function AboutSection({
  foundedYear,
  yearsActive,
  projectCount,
  teamCount,
  paragraphs,
  primaryImagePath,
  primaryImageAlt,
  secondaryImagePath,
  secondaryImageAlt,
}: AboutSectionProps) {
  const primaryUrl = getPublicStorageUrl("site-media", primaryImagePath);
  const secondaryUrl = getPublicStorageUrl("site-media", secondaryImagePath);

  return (
    <section id="about" className="bg-[var(--bg)] py-24 sm:py-32 lg:py-44">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              About
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              Small studio, direct work.
            </h2>

            <div className="mt-8 space-y-6">
              {paragraphs.map((p, i) => (
                <ScrubParagraph key={i} text={p} />
              ))}
            </div>
          </div>

          {/* Editorial two-photo composition */}
          <div className="grid grid-cols-12 gap-5 lg:col-span-6 lg:col-start-7">
            <div className="group relative col-span-8 aspect-[4/5] overflow-hidden border border-[var(--border)] bg-[var(--bg-subtle)]">
              <PhotoFrame
                src={primaryUrl}
                alt={primaryImageAlt || "MNTA studio workspace"}
                placeholderLabel="About photo, 1600 × 2000"
                sizes="(max-width: 1024px) 66vw, 380px"
              />
            </div>

            <div className="group relative col-span-4 mt-16 aspect-[4/5] self-end overflow-hidden border border-[var(--border)] bg-[var(--bg-subtle)]">
              <PhotoFrame
                src={secondaryUrl}
                alt={secondaryImageAlt || "MNTA studio detail"}
                placeholderLabel="Studio detail, 1200 × 1500"
                sizes="(max-width: 1024px) 33vw, 200px"
              />
            </div>
          </div>
        </div>

        <dl className="mt-20 grid grid-cols-2 border-y border-[var(--border)] sm:grid-cols-4">
          <div className="py-7 pr-4">
            <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Founded
            </dt>
            <dd className="mt-3 font-mono text-3xl font-medium tracking-tight tabular-nums sm:text-5xl">
              <CountUpStat value={foundedYear} />
            </dd>
          </div>
          <div className="border-l border-[var(--border)] px-4 py-7 sm:px-8">
            <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Years Active
            </dt>
            <dd className="mt-3 font-mono text-3xl font-medium tracking-tight tabular-nums sm:text-5xl">
              <CountUpStat value={yearsActive} />
            </dd>
          </div>
          <div className="border-t border-[var(--border)] py-7 pr-4 sm:border-l sm:border-t-0 sm:px-8">
            <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Projects
            </dt>
            <dd className="mt-3 font-mono text-3xl font-medium tracking-tight tabular-nums sm:text-5xl">
              <CountUpStat value={projectCount} />
            </dd>
          </div>
          <div className="border-l border-t border-[var(--border)] px-4 py-7 sm:border-t-0 sm:pl-8">
            <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Team
            </dt>
            <dd className="mt-3 font-mono text-3xl font-medium tracking-tight tabular-nums sm:text-5xl">
              <CountUpStat value={teamCount} />
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
