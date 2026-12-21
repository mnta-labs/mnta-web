"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { submitContactMessage, type ContactActionState } from "@/app/actions/contact";
import { Button } from "@/components/ui/button";
import { DURATIONS, EASINGS } from "@/lib/motion";
import { safeHref } from "@/lib/utils";
import type { ContactSettings, SocialSettings } from "@/types/content";

interface ContactSectionProps {
  contact: ContactSettings;
  social: SocialSettings;
}

const INITIAL_STATE: ContactActionState = {
  status: "idle",
  message: "",
};

function TextRollEmail({ email }: { email: string }) {
  const prefersReduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);

  const baseClass =
    "inline-block whitespace-nowrap [word-break:keep-all] [overflow-wrap:normal] font-medium tracking-tight text-[clamp(0.95rem,5.5cqw,2.5rem)] leading-[1.2]";

  if (prefersReduced) {
    return (
      <a
        href={`mailto:${email}`}
        className={`${baseClass} underline decoration-[var(--border)] underline-offset-8 hover:decoration-[var(--brand-mark)]`}
      >
        {email}
      </a>
    );
  }

  return (
    <a
      href={`mailto:${email}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={baseClass}
      aria-label={`Email ${email}`}
    >
      <span className="inline-flex whitespace-nowrap">
        {email.split("").map((char, i) => (
          <span
            key={i}
            className="relative inline-block overflow-hidden align-bottom leading-[1.15]"
          >
            <motion.span
              className="inline-block"
              animate={{ y: hovered ? "-100%" : "0%" }}
              transition={{
                duration: 0.28,
                delay: i * 0.012,
                ease: EASINGS.sharpInOut,
              }}
            >
              {char === " " ? "\u00A0" : char}
            </motion.span>
            <motion.span
              aria-hidden="true"
              className="absolute left-0 top-full inline-block text-[var(--brand-mark)]"
              animate={{ y: hovered ? "-100%" : "0%" }}
              transition={{
                duration: 0.28,
                delay: i * 0.012,
                ease: EASINGS.sharpInOut,
              }}
            >
              {char === " " ? "\u00A0" : char}
            </motion.span>
          </span>
        ))}
      </span>
    </a>
  );
}

function UnderlineField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: (onFocusChange: (focused: boolean) => void) => React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="block font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
        {label}
      </label>
      <div className="relative mt-2 border-b border-[var(--border)]">
        {children(setFocused)}
        <motion.span
          aria-hidden="true"
          initial={false}
          animate={{ scaleX: focused ? 1 : 0 }}
          transition={{ duration: DURATIONS.hover, ease: EASINGS.sharpInOut }}
          className="pointer-events-none absolute bottom-[-1px] left-0 right-0 h-[1.5px] origin-left bg-[var(--fg)]"
        />
      </div>
      {error && <p className="mt-1.5 text-xs text-[var(--brand-mark)]">{error}</p>}
    </div>
  );
}

function AnimatedCheckmark() {
  const prefersReduced = useReducedMotion();
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[var(--fg)]" fill="none" aria-hidden="true">
      <motion.path
        d="M5 12.5L9.5 17L19 7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
        initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.45, ease: EASINGS.expoOut }}
      />
    </svg>
  );
}

export function ContactSection({ contact, social }: ContactSectionProps) {
  const [state, formAction, isPending] = useActionState(submitContactMessage, INITIAL_STATE);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state.status]);

  const socialLinks = [
    { label: "Instagram", url: social.instagram },
    { label: "LinkedIn", url: social.linkedin },
    { label: "GitHub", url: social.github },
    { label: "itch.io", url: social.itch },
    { label: "YouTube", url: social.youtube },
  ].filter((item): item is { label: string; url: string } => Boolean(item.url));

  return (
    <section id="contact" className="border-t border-[var(--border)] bg-[var(--bg)] py-24 sm:py-32 lg:py-44">
      <div className="mx-auto grid max-w-6xl gap-14 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
            Contact
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            Bring us a problem worth building.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[var(--fg-muted)]">
            {contact.response_time}
          </p>

          <div className="mt-10 border-t border-[var(--border)] pt-6">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Direct Email
            </p>
            <div className="mt-2 [container-type:inline-size]">
              <TextRollEmail email={contact.email} />
            </div>
          </div>

          <dl className="mt-8 space-y-5 text-sm">
            {contact.phone && (
              <div>
                <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                  Phone
                </dt>
                <dd className="mt-1 tabular-nums">
                  <a
                    href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                    className="whitespace-nowrap underline decoration-[var(--border)] underline-offset-4 transition-colors hover:decoration-[var(--brand-mark)]"
                  >
                    {contact.phone}
                  </a>
                </dd>
              </div>
            )}
            <div>
              <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                Location
              </dt>
              <dd className="mt-1">
                {contact.location}
                {contact.address ? (
                  <a
                    href={
                      safeHref(contact.maps_url) ??
                      `https://maps.google.com/?q=${encodeURIComponent(contact.address)}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block break-normal [overflow-wrap:normal] text-[var(--fg-muted)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:text-[var(--fg)] hover:decoration-[var(--brand-mark)]"
                  >
                    {contact.address}
                  </a>
                ) : null}
              </dd>
            </div>
            {socialLinks.length > 0 && (
              <div>
                <dt className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                  Channels
                </dt>
                <dd className="mt-2 flex flex-wrap gap-2">
                  {socialLinks.map((item) => (
                    <a
                      key={item.label}
                      href={safeHref(item.url) ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-[2px] border border-[var(--border)] px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)] transition-colors hover:border-[var(--brand-mark)] hover:text-[var(--fg)]"
                    >
                      {item.label}
                    </a>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          <form
            ref={formRef}
            action={formAction}
            className="space-y-8 border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10"
          >
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>

            <UnderlineField id="contact-name" label="Name" error={state.fieldErrors?.name}>
              {(onFocusChange) => (
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  onFocus={() => onFocusChange(true)}
                  onBlur={() => onFocusChange(false)}
                  placeholder="Your name or organization"
                  className="w-full bg-transparent py-2.5 text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none"
                />
              )}
            </UnderlineField>

            <UnderlineField id="contact-email" label="Email" error={state.fieldErrors?.email}>
              {(onFocusChange) => (
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  required
                  maxLength={200}
                  onFocus={() => onFocusChange(true)}
                  onBlur={() => onFocusChange(false)}
                  placeholder="you@company.com"
                  className="w-full bg-transparent py-2.5 text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none"
                />
              )}
            </UnderlineField>

            <UnderlineField id="contact-message" label="Message" error={state.fieldErrors?.message}>
              {(onFocusChange) => (
                <textarea
                  id="contact-message"
                  name="message"
                  required
                  minLength={10}
                  maxLength={4000}
                  rows={4}
                  onFocus={() => onFocusChange(true)}
                  onBlur={() => onFocusChange(false)}
                  placeholder="Briefly describe the project, timeline, or question."
                  className="w-full resize-y bg-transparent py-2.5 text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none"
                />
              )}
            </UnderlineField>

            {state.status !== "idle" && (
              <div
                role="status"
                aria-live="polite"
                className={`flex items-center gap-3 border-l-2 pl-3 text-sm ${
                  state.status === "success"
                    ? "border-[var(--fg)] text-[var(--fg)]"
                    : "border-[var(--brand-mark)] text-[var(--fg)]"
                }`}
              >
                {state.status === "success" && <AnimatedCheckmark />}
                <span>{state.message}</span>
              </div>
            )}

            <Button type="submit" disabled={isPending} size="lg">
              {isPending ? "Sending..." : "Send Message"}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
