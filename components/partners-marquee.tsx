import type { PartnerItem } from "@/types/content";

function PartnerMark({ partner }: { partner: PartnerItem }) {
  return (
    <div className="group flex shrink-0 items-center gap-3.5 px-2 py-1 opacity-75 transition-opacity duration-300 hover:opacity-100">
      {partner.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={partner.logo_url}
          alt={partner.name}
          loading="lazy"
          className="h-10 w-auto max-w-[130px] object-contain grayscale transition-all duration-300 group-hover:grayscale-0"
        />
      ) : (
        <span
          aria-hidden
          className="h-2 w-2 shrink-0 rotate-45 bg-[var(--brand-mark)] opacity-80 transition-transform duration-300 group-hover:scale-125"
        />
      )}
      <span className="whitespace-nowrap text-sm font-medium tracking-tight text-[var(--fg)] sm:text-base">
        {partner.name}
      </span>
    </div>
  );
}

export function PartnersMarquee({ partners }: { partners: PartnerItem[] }) {
  if (!partners || partners.length === 0) return null;

  return (
    <section
      aria-label="Partners and collaborators"
      className="border-t border-[var(--border)] bg-[var(--bg-subtle)] py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
              Collaborations &amp; Support
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Partners &amp; Institutions
            </h2>
          </div>
          <p className="font-mono text-xs text-[var(--fg-muted)]">
            Ministries, schools, &amp; studios we&apos;ve built with.
          </p>
        </div>
      </div>

      <div className="mnta-marquee-wrap relative mt-10 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[var(--bg-subtle)] to-transparent sm:w-32"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[var(--bg-subtle)] to-transparent sm:w-32"
          aria-hidden
        />

        <div className="mnta-marquee-track gap-12 px-6 sm:gap-16">
          <div className="flex shrink-0 items-center gap-12 sm:gap-16">
            {partners.map((partner) => (
              <PartnerMark key={`a-${partner.id}`} partner={partner} />
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-12 sm:gap-16" aria-hidden="true">
            {partners.map((partner) => (
              <PartnerMark key={`b-${partner.id}`} partner={partner} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
