"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { DURATIONS, EASINGS, STAGGERS } from "@/lib/motion";

const NAV_ITEMS = [
  { href: "/#about", label: "About" },
  { href: "/#services", label: "Services" },
  { href: "/#projects", label: "Projects" },
  { href: "/#team", label: "Team" },
  { href: "/funding", label: "Funding" },
  { href: "/#contact", label: "Contact" },
];

export function SiteNavbar() {
  const prefersReduced = useReducedMotion();
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    if (prefersReduced || mobileOpen) {
      setHidden(false);
      return;
    }
    const prev = scrollY.getPrevious() ?? 0;
    if (latest > 120 && latest > prev) {
      setHidden(true);
    } else if (latest < prev) {
      setHidden(false);
    }
  });

  return (
    <>
      <motion.header
        initial={false}
        animate={{ y: hidden ? "-100%" : "0%" }}
        transition={{ duration: DURATIONS.hover, ease: EASINGS.sharpInOut }}
        className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]"
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center" aria-label="MNTA Home">
            <BrandLogo variant="auto" priority />
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group relative py-1 text-sm text-[var(--fg-muted)] transition-colors duration-200 hover:text-[var(--fg)]"
              >
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 h-[1px] w-full origin-right scale-x-0 bg-[var(--brand-mark)] transition-transform duration-250 ease-[cubic-bezier(0.76,0,0.24,1)] group-hover:origin-left group-hover:scale-x-100"
                />
              </Link>
            ))}
            <ThemeToggle />
          </nav>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-overlay"
              aria-label="Open menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[var(--border)] text-[var(--fg)]"
            >
              <Menu className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            initial={prefersReduced ? { opacity: 0 } : { y: "-100%" }}
            animate={prefersReduced ? { opacity: 1 } : { y: "0%" }}
            exit={prefersReduced ? { opacity: 0 } : { y: "-100%" }}
            transition={{ duration: 0.4, ease: EASINGS.sharpInOut }}
            className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--bg)] px-6 py-6 md:hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
              <BrandLogo variant="auto" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[var(--border)] text-[var(--fg)]"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <nav aria-label="Mobile menu links" className="my-auto">
              <ul className="space-y-4">
                {NAV_ITEMS.map((item, idx) => (
                  <li key={item.href} className="overflow-hidden">
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { y: "100%" }}
                      animate={prefersReduced ? { opacity: 1 } : { y: "0%" }}
                      transition={{
                        duration: 0.45,
                        delay: prefersReduced ? 0 : 0.1 + idx * STAGGERS.navItem,
                        ease: EASINGS.expoOut,
                      }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className="block text-4xl font-semibold tracking-tight text-[var(--fg)]"
                      >
                        {item.label}
                      </Link>
                    </motion.div>
                  </li>
                ))}
              </ul>
            </nav>

            <p className="border-t border-[var(--border)] pt-4 font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              MNTA — Surabaya, Indonesia
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
