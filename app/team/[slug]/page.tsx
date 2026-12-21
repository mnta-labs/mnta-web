import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { PhotoFrame } from "@/components/photo-frame";
import { SiteNavbar } from "@/components/site-navbar";
import { SiteFooter } from "@/components/site-footer";
import { TransitionLink } from "@/components/motion/transition-link";
import { getActiveTeamMemberBySlug, getActiveTeamMembers, getSiteSettings } from "@/lib/data/public";
import { getPublicStorageUrl, safeHref } from "@/lib/utils";

interface TeamDetailProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const members = await getActiveTeamMembers();
  if (members.length === 0) {
    return [{ slug: "raka-pradipta" }];
  }
  return members.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: TeamDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const member = await getActiveTeamMemberBySlug(slug);
  if (!member) {
    return { title: "Team member not found" };
  }
  const photo = getPublicStorageUrl("team-photos", member.photo_path);
  return {
    title: `${member.name} — ${member.role}`,
    description: member.bio || `${member.name}, ${member.role} at MNTA Surabaya.`,
    alternates: { canonical: `/team/${member.slug}` },
    openGraph: {
      title: `${member.name} — MNTA`,
      description: member.bio || `${member.name}, ${member.role} at MNTA.`,
      images: photo ? [{ url: photo, alt: member.name }] : undefined,
    },
  };
}

export default async function TeamDetailPage({ params }: TeamDetailProps) {
  const { slug } = await params;
  const [member, settings] = await Promise.all([
    getActiveTeamMemberBySlug(slug),
    getSiteSettings(),
  ]);

  if (!member) {
    notFound();
  }

  const photoUrl = getPublicStorageUrl("team-photos", member.photo_path);

  return (
    <>
      <SiteNavbar />

      <main id="main-content" className="bg-[var(--bg)] py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <Link
            href="/#team"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            All team members
          </Link>

          <div className="mt-8 grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <div
                style={{ viewTransitionName: `team-photo-${member.slug}` }}
                className="group relative aspect-[4/5] w-full overflow-hidden border border-[var(--border)] bg-[var(--bg-subtle)]"
              >
                <PhotoFrame
                  src={photoUrl}
                  alt={member.name}
                  placeholderLabel={`${member.name}, 1200 × 1500`}
                  sizes="(max-width: 768px) 100vw, 400px"
                  priority
                />
              </div>
            </div>

            <div className="md:col-span-7">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                {member.role}
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                {member.name}
              </h1>

              {member.bio && (
                <p className="mt-6 text-base leading-relaxed text-[var(--fg-muted)]">{member.bio}</p>
              )}

              {(member.linkedin_url || member.github_url || member.instagram_url) && (
                <div className="mt-6 flex flex-wrap gap-3">
                  {member.linkedin_url && (
                    <a
                      href={safeHref(member.linkedin_url) ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-[2px] border border-[var(--border)] px-3 py-1.5 font-mono text-xs uppercase tracking-wider hover:border-[var(--brand-mark)]"
                    >
                      LinkedIn
                    </a>
                  )}
                  {member.github_url && (
                    <a
                      href={safeHref(member.github_url) ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-[2px] border border-[var(--border)] px-3 py-1.5 font-mono text-xs uppercase tracking-wider hover:border-[var(--brand-mark)]"
                    >
                      GitHub
                    </a>
                  )}
                  {member.instagram_url && (
                    <a
                      href={safeHref(member.instagram_url) ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-[2px] border border-[var(--border)] px-3 py-1.5 font-mono text-xs uppercase tracking-wider hover:border-[var(--brand-mark)]"
                    >
                      Instagram
                    </a>
                  )}
                </div>
              )}

              <section className="mt-12 border-t border-[var(--border)] pt-8">
                <h2 className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                  Projects
                </h2>
                {member.projects.length === 0 ? (
                  <p className="mt-3 text-sm text-[var(--fg-muted)]">
                    No linked projects yet.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
                    {member.projects.map((p) => (
                      <li key={p.id}>
                        <TransitionLink
                          href={`/project/${p.slug}`}
                          className="flex items-center justify-between gap-4 px-2 py-3.5 transition-colors hover:bg-[var(--bg-subtle)]"
                        >
                          <div>
                            <p className="text-sm font-medium text-[var(--fg)]">{p.title}</p>
                            <p className="font-mono text-xs text-[var(--fg-muted)]">
                              {p.category} &mdash;{" "}
                              {p.status === "ongoing" ? `Ongoing (${p.progress}%)` : "Completed"} &mdash;{" "}
                              <span className="tabular-nums">{p.year}</span>
                            </p>
                          </div>
                          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--fg-muted)]" aria-hidden />
                        </TransitionLink>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter
        location={settings.contact.location}
        bandImagePath={settings.images.footer_band_path}
        bandImageAlt={settings.images.footer_band_alt}
      />
    </>
  );
}
