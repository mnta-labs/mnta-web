import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { PhotoFrame } from "@/components/photo-frame";
import { SiteNavbar } from "@/components/site-navbar";
import { SiteFooter } from "@/components/site-footer";
import { TransitionLink } from "@/components/motion/transition-link";
import { getPublishedProjectBySlug, getPublishedProjects, getSiteSettings } from "@/lib/data/public";
import { getPublicStorageUrl } from "@/lib/utils";

interface ProjectDetailProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const projects = await getPublishedProjects();
  if (projects.length === 0) {
    return [{ slug: "echoes-of-nusantara" }];
  }
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: ProjectDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublishedProjectBySlug(slug);
  if (!project) {
    return { title: "Project not found" };
  }
  const thumb = getPublicStorageUrl("project-media", project.thumbnail_path);
  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/project/${project.slug}` },
    openGraph: {
      title: `${project.title} — MNTA`,
      description: project.summary,
      images: thumb ? [{ url: thumb, alt: project.title }] : undefined,
    },
  };
}

export default async function ProjectDetailPage({ params }: ProjectDetailProps) {
  const { slug } = await params;
  const [project, settings] = await Promise.all([
    getPublishedProjectBySlug(slug),
    getSiteSettings(),
  ]);

  if (!project) {
    notFound();
  }

  const thumbUrl = getPublicStorageUrl("project-media", project.thumbnail_path);
  const isOngoing = project.status === "ongoing";
  const paragraphs = project.description
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <>
      <SiteNavbar />

      <main id="main-content" className="bg-[var(--bg)] pb-20">
        {/* Full-bleed header image */}
        <div
          style={{ viewTransitionName: `project-thumb-${project.slug}` }}
          className="group relative h-[48vh] min-h-[320px] w-full overflow-hidden border-b border-[var(--border)] bg-[#1a1a1a] sm:h-[62vh]"
        >
          <PhotoFrame
            src={thumbUrl}
            alt={project.title}
            placeholderLabel={`${project.title} cover, 2400 × 1350`}
            sizes="100vw"
            priority
          />
        </div>

        <article className="mx-auto max-w-5xl px-5 pt-12 sm:px-8 sm:pt-16">
          <Link
            href="/#projects"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            All projects
          </Link>

          <header className="mt-8 border-b border-[var(--border)] pb-8">
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-wider text-[var(--fg-muted)]">
              <span>{project.category}</span>
              <span>/</span>
              <span>{isOngoing ? "Ongoing" : "Completed"}</span>
              <span>/</span>
              <span className="tabular-nums">{project.year}</span>
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
              {project.title}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg">
              {project.summary}
            </p>

            {isOngoing && (
              <div className="mt-6 max-w-md">
                <div className="flex items-center justify-between font-mono text-xs uppercase tracking-wider text-[var(--fg-muted)]">
                  <span>Build progress</span>
                  <span className="tabular-nums">{project.progress}%</span>
                </div>
                <div
                  className="mt-2 h-[2px] w-full bg-[var(--border)]"
                  role="progressbar"
                  aria-valuenow={project.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full bg-[var(--fg)]" style={{ width: `${project.progress}%` }} />
                </div>
              </div>
            )}
          </header>

          <div className="mt-14 grid gap-12 lg:grid-cols-12">
            <div className="space-y-5 text-base leading-relaxed text-[var(--fg-muted)] lg:col-span-8">
              {paragraphs.length > 0 ? (
                paragraphs.map((p, i) => <p key={i}>{p}</p>)
              ) : (
                <p>{project.summary}</p>
              )}
            </div>

            <aside className="space-y-8 border-t border-[var(--border)] pt-6 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              {project.tech.length > 0 && (
                <div>
                  <h2 className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                    Stack
                  </h2>
                  <p className="mt-3 font-mono text-xs leading-relaxed text-[var(--fg)]">
                    {project.tech.join(" / ")}
                  </p>
                </div>
              )}

              {project.linksList.length > 0 && (
                <div>
                  <h2 className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                    Links
                  </h2>
                  <ul className="mt-3 space-y-2">
                    {project.linksList.map((link) => (
                      <li key={link.url + link.label}>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--brand-mark)]"
                        >
                          {link.label}
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {project.members.length > 0 && (
                <div>
                  <h2 className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                    Team
                  </h2>
                  <ul className="mt-3 divide-y divide-[var(--border)] border-y border-[var(--border)]">
                    {project.members.map((member) => (
                      <li key={member.id}>
                        <TransitionLink
                          href={`/team/${member.slug}`}
                          className="block py-2.5 transition-colors hover:bg-[var(--bg-subtle)]"
                        >
                          <p className="text-sm font-medium text-[var(--fg)]">{member.name}</p>
                          <p className="text-xs text-[var(--fg-muted)]">{member.role}</p>
                        </TransitionLink>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>

          {project.media.length > 0 && (
            <section aria-label="Project gallery" className="mt-16 border-t border-[var(--border)] pt-10">
              <h2 className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
                Gallery
              </h2>
              {/* Alternating large (every 3rd item spans 2 cols) and small images */}
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                {project.media.map((item, idx) => {
                  const mediaUrl = getPublicStorageUrl("project-media", item.path);
                  const isWide = idx % 3 === 0;
                  return (
                    <figure
                      key={item.id}
                      className={`group overflow-hidden border border-[var(--border)] bg-[var(--bg-subtle)] ${
                        isWide ? "md:col-span-2" : ""
                      }`}
                    >
                      <div className={`relative w-full ${isWide ? "aspect-[21/10]" : "aspect-[16/10]"}`}>
                        <PhotoFrame
                          src={mediaUrl}
                          alt={item.caption || project.title}
                          placeholderLabel={item.caption || "Project media, 1600 × 1000"}
                          sizes={isWide ? "(max-width: 1024px) 100vw, 960px" : "(max-width: 768px) 100vw, 480px"}
                        />
                      </div>
                      {item.caption && (
                        <figcaption className="border-t border-[var(--border)] px-3 py-2 font-mono text-xs text-[var(--fg-muted)]">
                          {item.caption}
                        </figcaption>
                      )}
                    </figure>
                  );
                })}
              </div>
            </section>
          )}
        </article>
      </main>

      <SiteFooter
        location={settings.contact.location}
        bandImagePath={settings.images.footer_band_path}
        bandImageAlt={settings.images.footer_band_alt}
      />
    </>
  );
}
