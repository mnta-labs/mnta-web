"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BrandLogo } from "@/components/brand-logo";
import { DURATIONS, EASINGS } from "@/lib/motion";

const STORAGE_KEY = "mnta_preloader_seen";

export function Preloader() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const isAdmin = pathname.startsWith("/admin");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (prefersReduced || isAdmin) return;
    try {
      if (sessionStorage.getItem(STORAGE_KEY)) return;
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      return;
    }

    const rafId = requestAnimationFrame(() => {
      setVisible(true);
    });
    const timer = window.setTimeout(
      () => setVisible(false),
      Math.round((DURATIONS.preloaderHold + 0.35) * 1000),
    );
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [prefersReduced, isAdmin]);

  if (isAdmin) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ y: "0%" }}
          exit={{ y: "-100%" }}
          transition={{ duration: DURATIONS.preloaderExit, ease: EASINGS.sharpInOut }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0a0a0a] text-[#fafafa]"
        >
          <div className="overflow-hidden px-6">
            <motion.div
              initial={{ clipPath: "inset(0 100% 0 0)" }}
              animate={{ clipPath: "inset(0 0% 0 0)" }}
              transition={{ duration: DURATIONS.preloaderHold, ease: EASINGS.sharpInOut }}
              className="flex items-center gap-4"
            >
              <BrandLogo variant="light" priority className="h-12 w-auto sm:h-16" />
              <span className="font-mono text-xs uppercase tracking-widest text-[#737373]">
                Surabaya
              </span>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
