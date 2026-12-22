"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";

export function CustomCursor() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const isAdmin = pathname.startsWith("/admin");
  const [label, setLabel] = useState<string | null>(null);
  const [hoveringInteractive, setHoveringInteractive] = useState(false);
  const [hidden, setHidden] = useState(true);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const x = useSpring(mouseX, { stiffness: 520, damping: 38, mass: 0.4 });
  const y = useSpring(mouseY, { stiffness: 520, damping: 38, mass: 0.4 });

  useEffect(() => {
    if (prefersReduced || isAdmin) return;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    if (!finePointer) return;

    function onMove(e: MouseEvent) {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setHidden(false);

      const target = e.target as HTMLElement | null;
      if (!target) return;

      const cursorTarget = target.closest<HTMLElement>("[data-cursor]");
      if (cursorTarget) {
        setLabel(cursorTarget.dataset.cursor || "View");
        setHoveringInteractive(true);
        return;
      }

      setLabel(null);
      const interactive = target.closest("a, button, input, textarea, select, [role='button']");
      setHoveringInteractive(Boolean(interactive));
    }

    function onLeave() {
      setHidden(true);
    }

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [mouseX, mouseY, prefersReduced, isAdmin]);

  if (prefersReduced || isAdmin || hidden) return null;

  const size = label ? 64 : hoveringInteractive ? 34 : 8;

  return (
    <motion.div
      aria-hidden="true"
      style={{ x, y }}
      className="pointer-events-none fixed left-0 top-0 z-[90] -translate-x-1/2 -translate-y-1/2"
    >
      <motion.div
        animate={{
          width: size,
          height: size,
        }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className={`flex items-center justify-center rounded-full border transition-colors duration-150 ${
          label
            ? "border-[#fafafa] bg-[#0a0a0a] text-[#fafafa]"
            : hoveringInteractive
              ? "border-[#bf3045] bg-transparent"
              : "border-[var(--fg)] bg-[var(--fg)]"
        }`}
      >
        {label && (
          <span className="font-mono text-[10px] uppercase tracking-widest">{label}</span>
        )}
      </motion.div>
    </motion.div>
  );
}
