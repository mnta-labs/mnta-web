import { SiteNavbar } from "@/components/site-navbar";
import { SiteFooter } from "@/components/site-footer";
import { HeroSection } from "@/components/hero-section";
import { PartnersMarquee } from "@/components/partners-marquee";
import { AboutSection } from "@/components/about-section";
import { ServicesSection } from "@/components/services-section";
import { ProjectsSection } from "@/components/projects-section";
import { TeamSection } from "@/components/team-section";
import { ContactSection } from "@/components/contact-section";
import { getSiteUrl } from "@/lib/env";
import {
  getActiveTeamMembers,
  getCurrentYear,
  getPublishedProjects,
  getServices,
  getSiteSettings,
} from "@/lib/data/public";

export default async function HomePage() {
  const [settings, services, projects, team, currentYear] = await Promise.all([
    getSiteSettings(),
    getServices(),
    getPublishedProjects(),
    getActiveTeamMembers(),
    getCurrentYear(),
  ]);

  const gameServices = services.filter((s) => s.group === "game");
  const softwareServices = services.filter((s) => s.group === "software");
  const yearsActive = Math.max(1, currentYear - settings.about.founded_year + 1);

  const siteUrl = getSiteUrl();
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "MNTA",
    url: siteUrl,
    foundingDate: String(settings.about.founded_year),
    logo: `${siteUrl}/brand/mnta-logo-navy.png`,
    email: settings.contact.email,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Surabaya",
      addressRegion: "East Java",
      addressCountry: "ID",
    },
    sameAs: Object.values(settings.social).filter((v): v is string => Boolean(v)),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(orgJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <SiteNavbar />

      <main id="main-content">
        <HeroSection
          headline={settings.hero.headline}
          description={settings.hero.description}
          imagePath={settings.images.hero_path}
          imageAlt={settings.images.hero_alt}
        />

        <PartnersMarquee partners={settings.partners} />

        <AboutSection
          foundedYear={settings.about.founded_year}
          yearsActive={yearsActive}
          projectCount={projects.length}
          teamCount={team.length}
          paragraphs={settings.about.paragraphs}
          primaryImagePath={settings.images.about_primary_path}
          primaryImageAlt={settings.images.about_primary_alt}
          secondaryImagePath={settings.images.about_secondary_path}
          secondaryImageAlt={settings.images.about_secondary_alt}
        />

        <ServicesSection
          gameServices={gameServices}
          softwareServices={softwareServices}
          gameImagePath={settings.images.services_game_path}
          gameImageAlt={settings.images.services_game_alt}
          softwareImagePath={settings.images.services_software_path}
          softwareImageAlt={settings.images.services_software_alt}
        />

        <ProjectsSection projects={projects} />

        <TeamSection team={team} />

        <ContactSection contact={settings.contact} social={settings.social} />
      </main>

      <SiteFooter
        location={settings.contact.location}
        bandImagePath={settings.images.footer_band_path}
        bandImageAlt={settings.images.footer_band_alt}
      />
    </>
  );
}
