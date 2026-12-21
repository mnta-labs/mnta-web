"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowUp } from "lucide-react";
import { PhotoFrame } from "@/components/photo-frame";
import { getPublicStorageUrl } from "@/lib/utils";

interface SiteFooterProps {
  location?: string;
  bandImagePath?: string | null;
  bandImageAlt?: string;
}

export function SiteFooter({
  location = "Surabaya, Indonesia",
  bandImagePath = null,
  bandImageAlt = "MNTA studio team",
}: SiteFooterProps) {
  const ref = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end end"],
  });

  const y = useTransform(scrollYProgress, [0, 1], [60, 0]);
  const clipPath = useTransform(
    scrollYProgress,
    [0, 0.85],
    ["inset(100% 0 0 0)", "inset(0% 0 0 0)"],
  );

  const bandUrl = getPublicStorageUrl("site-media", bandImagePath);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
  }

  return (
    <footer ref={ref} className="border-t border-[var(--border)] bg-[var(--bg)]">
      {/* Wide studio photo band above footer */}
      <div className="group relative h-[220px] w-full overflow-hidden border-b border-[var(--border)] bg-[#1a1a1a] sm:h-[320px] lg:h-[380px]">
        <PhotoFrame
          src={bandUrl}
          alt={bandImageAlt}
          placeholderLabel="Footer band photo, 2400 × 900"
          sizes="100vw"
        />
      </div>

      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-sm text-[var(--fg-muted)]">
            <Link href="/#about" className="hover:text-[var(--fg)]">
              About
            </Link>
            <Link href="/#services" className="hover:text-[var(--fg)]">
              Services
            </Link>
            <Link href="/#projects" className="hover:text-[var(--fg)]">
              Projects
            </Link>
            <Link href="/#team" className="hover:text-[var(--fg)]">
              Team
            </Link>
            <Link href="/funding" className="hover:text-[var(--fg)]">
              Funding
            </Link>
            <Link href="/#contact" className="hover:text-[var(--fg)]">
              Contact
            </Link>
          </nav>

          <button
            type="button"
            onClick={scrollToTop}
            className="group inline-flex w-fit items-center gap-2 font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)] cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-1 group-hover:text-[var(--brand-mark)]"
              aria-hidden
            />
          </button>
        </div>

        <div className="mt-12 overflow-hidden border-t border-[var(--border)] pt-8">
          <motion.div
            style={prefersReduced ? undefined : { y, clipPath }}
            className="w-fit"
          >
            <Image
              src="/brand/mnta-logo-navy.png"
              alt="MNTA"
              width={2703}
              height={1395}
              sizes="(max-width: 640px) 200px, (max-width: 1024px) 280px, 360px"
              className="h-24 w-auto object-contain sm:h-36 lg:h-[180px] dark:hidden"
            />
            <Image
              src="/brand/mnta-logo-white.png"
              alt="MNTA"
              width={2703}
              height={1395}
              sizes="(max-width: 640px) 200px, (max-width: 1024px) 280px, 360px"
              className="hidden h-24 w-auto object-contain sm:h-36 lg:h-[180px] dark:block"
            />
          </motion.div>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-2 font-mono text-xs text-[var(--fg-muted)] sm:flex-row">
          <span>&copy; 2025&ndash;Present MNTA. {location}.</span>
          <span>Game &amp; Software Development Studio</span>
        </div>
      </div>
    </footer>
  );
}
