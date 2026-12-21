"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

interface SectionToneProps {
  id?: string;
  tone: "light-to-dark" | "dark-to-light";
  children: React.ReactNode;
  className?: string;
}

/**
 * Scroll-linked background/foreground transition as a section enters the viewport.
 */
export function SectionTone({ id, tone, children, className }: SectionToneProps) {
  const ref = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.92", "start 0.35"],
  });

  const fromBg = tone === "light-to-dark" ? "var(--bg)" : "var(--invert-bg)";
  const toBg = tone === "light-to-dark" ? "var(--invert-bg)" : "var(--bg)";

  const backgroundColor = useTransform(scrollYProgress, [0, 1], [fromBg, toBg]);

  if (prefersReduced) {
    return (
      <section
        id={id}
        style={{ backgroundColor: toBg }}
        className={className}
      >
        {children}
      </section>
    );
  }

  return (
    <motion.section
      ref={ref}
      id={id}
      style={{ backgroundColor }}
      className={className}
    >
      {children}
    </motion.section>
  );
}
