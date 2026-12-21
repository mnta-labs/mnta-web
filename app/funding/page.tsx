import type { Metadata } from "next";
import { SiteNavbar } from "@/components/site-navbar";
import { SiteFooter } from "@/components/site-footer";
import { FundingView } from "@/components/funding-view";
import { getPublicFundingData, getSiteSettings } from "@/lib/data/public";
import { getPublicStorageUrl } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Public Funding Transparency",
  description:
    "Public record of government funding received by MNTA, including budget allocation, milestones, deliverables, progress updates, and downloadable reports.",
  alternates: {
    canonical: "/funding",
  },
  openGraph: {
    title: "Public Funding Transparency — MNTA",
    description:
      "Public record of government funding received by MNTA: budget allocation, milestones, deliverables, and reports.",
  },
};

export default async function FundingPage() {
  const [funding, settings] = await Promise.all([
    getPublicFundingData(),
    getSiteSettings(),
  ]);

  const fallbackHeroUrl = getPublicStorageUrl("site-media", settings.images.hero_path);

  return (
    <>
      <SiteNavbar />

      <main id="main-content">
        <FundingView
          funding={funding}
          contactEmail={settings.contact.email}
          fallbackHeroUrl={fallbackHeroUrl}
        />
      </main>

      <SiteFooter
        location={settings.contact.location}
        bandImagePath={settings.images.footer_band_path}
        bandImageAlt={settings.images.footer_band_alt}
      />
    </>
  );
}
