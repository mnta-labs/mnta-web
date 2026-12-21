"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { PhotoFrame } from "@/components/photo-frame";
import { DURATIONS, EASINGS, STAGGERS, VIEWPORT } from "@/lib/motion";
import { getPublicStorageUrl } from "@/lib/utils";
import type { ServiceRow } from "@/types/content";

interface ServicesSectionProps {
  gameServices: ServiceRow[];
  softwareServices: ServiceRow[];
  gameImagePath: string | null;
  gameImageAlt: string;
  softwareImagePath: string | null;
  softwareImageAlt: string;
}

function ServiceColumn({
  title,
  items,
  imageUrl,
  imageAlt,
  placeholderLabel,
}: {
  title: string;
  items: ServiceRow[];
  imageUrl: string | null;
  imageAlt: string;
  placeholderLabel: string;
}) {
  const prefersReduced = useReducedMotion();
  const [activeId, setActiveId] = useState<string | null>(null);
  const isRowHovered = activeId !== null;

  return (
    <div className="space-y-8">
      {/* Group image: reveals/shifts to color when hovering any service row */}
      <div className="group relative aspect-[16/10] w-full overflow-hidden border border-[var(--border)] bg-[var(--bg)]">
        <PhotoFrame
          src={imageUrl}
          alt={imageAlt}
          placeholderLabel={placeholderLabel}
          sizes="(max-width: 1024px) 100vw, 540px"
          imageClassName={
            isRowHovered && !prefersReduced
              ? "grayscale-0 scale-[1.02]"
              : undefined
          }
        />
      </div>

      <div>
        <h3 className="border-b border-[var(--border-strong)] pb-3 text-lg font-medium tracking-tight">
          {title}
        </h3>
        <ul>
          {items.map((service, index) => {
            const isActive = activeId === service.id;
            return (
              <li
                key={service.id}
                onMouseEnter={() => setActiveId(service.id)}
                onMouseLeave={() => setActiveId(null)}
                className="relative py-5"
              >
                <div
                  className={`transition-transform duration-200 ${
                    isActive && !prefersReduced ? "translate-x-2" : ""
                  }`}
                >
                  <h4 className="text-base font-medium text-[var(--fg)]">{service.title}</h4>
                  <motion.div
                    initial={false}
                    animate={
                      prefersReduced
                        ? { opacity: 1 }
                        : {
                            height: isActive ? "auto" : "1.4rem",
                            opacity: isActive ? 1 : 0.72,
                          }
                    }
                    transition={{ duration: DURATIONS.hover, ease: EASINGS.expoOut }}
                    className="mt-1.5 overflow-hidden"
                  >
                    <p
                      className={`text-sm leading-relaxed text-[var(--fg-muted)] ${
                        isActive ? "" : "line-clamp-1"
                      }`}
                    >
                      {service.description}
                    </p>
                  </motion.div>
                </div>

                {/* 1px divider line drawing in on scroll */}
                <motion.div
                  aria-hidden="true"
                  initial={prefersReduced ? { scaleX: 1 } : { scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={VIEWPORT}
                  transition={{
                    duration: DURATIONS.reveal,
                    delay: prefersReduced ? 0 : index * STAGGERS.gridRow,
                    ease: EASINGS.sharpInOut,
                  }}
                  className="absolute bottom-0 left-0 right-0 h-[1px] origin-left bg-[var(--border)]"
                />
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function ServicesSection({
  gameServices,
  softwareServices,
  gameImagePath,
  gameImageAlt,
  softwareImagePath,
  softwareImageAlt,
}: ServicesSectionProps) {
  const gameUrl = getPublicStorageUrl("site-media", gameImagePath);
  const softwareUrl = getPublicStorageUrl("site-media", softwareImagePath);

  return (
    <section
      id="services"
      className="border-t border-[var(--border)] bg-[var(--bg-subtle)] py-24 sm:py-32 lg:py-44"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Services
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              Two disciplines, one team.
            </h2>
          </div>
          <p className="self-end text-sm leading-relaxed text-[var(--fg-muted)] lg:col-span-5 lg:col-start-8">
            We ship both original games and custom software for clients.
          </p>
        </div>

        <div className="mt-16 grid gap-14 lg:grid-cols-2 lg:gap-16">
          <ServiceColumn
            title="Game Development"
            items={gameServices}
            imageUrl={gameUrl}
            imageAlt={gameImageAlt || "Game development at MNTA"}
            placeholderLabel="Game services photo, 1600 × 1000"
          />
          <ServiceColumn
            title="Software Development"
            items={softwareServices}
            imageUrl={softwareUrl}
            imageAlt={softwareImageAlt || "Software development at MNTA"}
            placeholderLabel="Software services photo, 1600 × 1000"
          />
        </div>
      </div>
    </section>
  );
}
