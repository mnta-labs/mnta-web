"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { PhotoFrame } from "@/components/photo-frame";
import { DURATIONS, EASINGS, STAGGERS } from "@/lib/motion";
import { getPublicStorageUrl } from "@/lib/utils";

interface HeroSectionProps {
  headline: string;
  description: string;
  imagePath: string | null;
  imageAlt: string;
}

function splitHeadlineLines(text: string): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length <= 3) return [text];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

function MagneticLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className: string;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLAnchorElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 280, damping: 22 });
  const y = useSpring(my, { stiffness: 280, damping: 22 });

  function onMove(e: React.MouseEvent<HTMLAnchorElement>) {
    if (prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    mx.set((e.clientX - (rect.left + rect.width / 2)) * 0.16);
    my.set((e.clientY - (rect.top + rect.height / 2)) * 0.16);
  }

  function onLeave() {
    mx.set(0);
    my.set(0);
  }

  return (
    <motion.div style={prefersReduced ? undefined : { x, y }} className="inline-block">
      <Link ref={ref} href={href} onMouseMove={onMove} onMouseLeave={onLeave} className={className}>
        {children}
      </Link>
    </motion.div>
  );
}

export function HeroSection({ headline, description, imagePath, imageAlt }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();
  const lines = splitHeadlineLines(headline);
  const [trackingOffset, setTrackingOffset] = useState(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], ["0%", "8%"]);

  const imageUrl = getPublicStorageUrl("site-media", imagePath);

  function handleMouseMove(e: React.MouseEvent<HTMLElement>) {
    if (prefersReduced) return;
    const ratio = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
    setTrackingOffset(Number((ratio * 0.015).toFixed(4)));
  }

  return (
    <section
      ref={sectionRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTrackingOffset(0)}
      className="relative min-h-[82vh] overflow-hidden border-b border-[var(--border)] bg-[#0a0a0a] text-[#fafafa] flex items-end"
    >
      {/* Full-bleed photography centerpiece with slow scale-in & gentle 8% parallax */}
      <motion.div
        style={prefersReduced ? undefined : { y: parallaxY }}
        initial={prefersReduced ? { scale: 1 } : { scale: 1.08 }}
        animate={{ scale: 1 }}
        transition={{ duration: 2, ease: EASINGS.expoOut }}
        className="absolute inset-0 -top-[4%] -bottom-[4%]"
      >
        <PhotoFrame
          src={imageUrl}
          alt={imageAlt || "MNTA studio in Surabaya"}
          placeholderLabel="Hero photo, 2400 × 1350"
          sizes="100vw"
          priority
          hoverColor={false}
        />
      </motion.div>

      {/* Solid black overlay (50% opacity, never a colored gradient) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/50" />

      {/* Architectural 1px grid lines drawing in */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 mx-auto max-w-6xl">
        <motion.div
          initial={prefersReduced ? { scaleY: 1 } : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: DURATIONS.slowReveal, ease: EASINGS.sharpInOut }}
          className="absolute bottom-0 left-0 top-0 w-[1px] origin-top bg-white/15"
        />
        <motion.div
          initial={prefersReduced ? { scaleY: 1 } : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: DURATIONS.slowReveal, delay: 0.1, ease: EASINGS.sharpInOut }}
          className="absolute bottom-0 right-0 top-0 w-[1px] origin-top bg-white/15"
        />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:py-32">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-12">
            <motion.p
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: DURATIONS.reveal, ease: EASINGS.expoOut }}
              className="font-mono text-xs uppercase tracking-widest text-neutral-300"
            >
              Game &amp; Software Studio &mdash; Surabaya
            </motion.p>

            <h1
              style={prefersReduced ? undefined : { letterSpacing: `${-0.03 + trackingOffset}em` }}
              className="mt-6 text-[clamp(2.75rem,8.5vw,6.75rem)] font-semibold leading-[0.98] text-white transition-[letter-spacing] duration-200"
            >
              {lines.map((line, i) => (
                <span key={i} className="block overflow-hidden pb-1">
                  <motion.span
                    className="block"
                    initial={prefersReduced ? { opacity: 0 } : { y: "105%" }}
                    animate={prefersReduced ? { opacity: 1 } : { y: "0%" }}
                    transition={{
                      duration: DURATIONS.reveal,
                      delay: prefersReduced ? 0 : 0.12 + i * STAGGERS.line,
                      ease: EASINGS.expoOut,
                    }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </h1>
          </div>

          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: DURATIONS.reveal,
              delay: prefersReduced ? 0 : 0.34,
              ease: EASINGS.expoOut,
            }}
            className="lg:col-span-6 lg:col-start-1"
          >
            <p className="max-w-lg text-base leading-relaxed text-neutral-200 sm:text-lg">
              {description}
            </p>
          </motion.div>

          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: DURATIONS.reveal,
              delay: prefersReduced ? 0 : 0.44,
              ease: EASINGS.expoOut,
            }}
            className="flex flex-wrap items-center gap-3 lg:col-span-6 lg:justify-end"
          >
            <MagneticLink
              href="#projects"
              className="inline-flex h-11 items-center justify-center rounded-[2px] border border-white bg-white px-6 text-sm font-medium text-[#0a0a0a] transition-colors duration-200 hover:bg-transparent hover:text-white"
            >
              View Projects
            </MagneticLink>
            <MagneticLink
              href="#contact"
              className="inline-flex h-11 items-center justify-center rounded-[2px] border border-white/40 bg-transparent px-6 text-sm font-medium text-white transition-colors duration-200 hover:border-[#bf3045]"
            >
              Get in Touch
            </MagneticLink>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
