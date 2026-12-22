"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "motion/react";

function isNestedScrollable(node: HTMLElement | null): boolean {
  let el: HTMLElement | null = node;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.hasAttribute("data-lenis-prevent")) return true;
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const overflowX = style.overflowX;
    const canScrollY =
      (overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight;
    const canScrollX =
      (overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth;
    if (canScrollY || canScrollX) return true;
    el = el.parentElement;
  }
  return false;
}

export function SmoothScroll() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const isAdmin = pathname.startsWith("/admin");

  useEffect(() => {
    if (prefersReduced || isAdmin) return;

    let rafId = 0;
    let lenisInstance: { raf: (time: number) => void; destroy: () => void } | null = null;
    let cancelled = false;

    async function init() {
      const { default: Lenis } = await import("lenis");
      if (cancelled) return;

      const lenis = new Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.5,
        prevent: (node) => isNestedScrollable(node),
      });

      lenisInstance = lenis;

      function raf(time: number) {
        lenis.raf(time);
        rafId = requestAnimationFrame(raf);
      }

      rafId = requestAnimationFrame(raf);
    }

    init();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      lenisInstance?.destroy();
    };
  }, [prefersReduced, isAdmin]);

  return null;
}
