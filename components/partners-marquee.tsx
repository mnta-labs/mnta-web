import type { PartnerItem } from "@/types/content";

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function PartnerChip({ partner }: { partner: PartnerItem }) {
  return (
    <div className="flex shrink-0 items-center gap-3 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3">
      {partner.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={partner.logo_url}
          alt={partner.name}
          loading="lazy"
          className="h-8 w-auto max-w-[110px] object-contain"
        />
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-[var(--border)] bg-[var(--bg)] font-mono text-[10px] font-semibold tracking-wider text-[var(--fg)]">
          {getInitials(partner.name)}
        </span>
      )}
      <span className="whitespace-nowrap text-xs font-medium tracking-tight text-[var(--fg)] sm:text-sm">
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
      className="border-t border-[var(--border)] bg-[var(--bg)] py-10 sm:py-12"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
            Partners &amp; Collaborators
          </p>
          <p className="font-mono text-[11px] text-[var(--fg-muted)]">
            Institutions, ministries, &amp; studios we&apos;ve worked with
          </p>
        </div>
      </div>

      <div className="mnta-marquee-wrap relative mt-5 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[var(--bg)] to-transparent sm:w-24"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[var(--bg)] to-transparent sm:w-24"
          aria-hidden
        />

        <div className="mnta-marquee-track gap-4 px-2">
          <div className="flex shrink-0 items-center gap-4">
            {partners.map((partner) => (
              <PartnerChip key={`a-${partner.id}`} partner={partner} />
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-4" aria-hidden="true">
            {partners.map((partner) => (
              <PartnerChip key={`b-${partner.id}`} partner={partner} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
