import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";

async function RedirectToTeam({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  permanentRedirect(`/team/${slug}`);
  return null;
}

export default function LegacyTeamRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <RedirectToTeam params={params} />
    </Suspense>
  );
}
