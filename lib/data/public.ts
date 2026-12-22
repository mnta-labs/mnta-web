import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { safeHref } from "@/lib/utils";
import { createPublicSupabaseClient } from "@/lib/supabase/server";
import type {
  AboutSettings,
  ContactSettings,
  FundingBundle,
  HeroSettings,
  PartnerItem,
  ProjectLink,
  ProjectWithDetails,
  ServiceRow,
  SiteImagesSettings,
  SiteSettingsBundle,
  SocialSettings,
  TeamMemberRow,
  TeamMemberWithProjects,
} from "@/types/content";

export const CACHE_TAGS = {
  settings: "site-settings",
  services: "services",
  projects: "projects",
  team: "team-members",
  funding: "funding",
} as const;

export async function getCurrentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

const DEFAULT_SETTINGS: SiteSettingsBundle = {
  hero: {
    headline: "Games and software built in Surabaya.",
    description:
      "A small studio shipping PC games, web applications, and internal tools from first sketch to release.",
  },
  about: {
    founded_year: 2025,
    paragraphs: [
      "MNTA started in 2025 in Surabaya as a small group of developers and artists building games for competitions. Today we split our time between original games and client software.",
      "We take on problems with clear local context: Indonesian folklore on PC, offline-first point-of-sale tools for corner shops, and queue systems for community clinics.",
      "We prototype fast, test with real users, clean up the rough edges, and ship. Clients get the full source code and assets with zero vendor lock-in.",
    ],
  },
  contact: {
    email: "masukkannamatimanda@gmail.com",
    phone: "+62 896-1678-0159",
    location: "Surabaya, Indonesia",
    address: "Simo Gunung Kramat Timur, Surabaya 60255",
    maps_url: "https://maps.google.com/?q=Simo+Gunung+Kramat+Timur%2C+Surabaya+60255",
    response_time: "We usually reply within 48 hours.",
  },
  social: {
    instagram: "https://www.instagram.com/mnta_echoesofnusantara",
    linkedin: "https://www.linkedin.com/company/mnta/",
    github: null,
    itch: null,
    youtube: null,
  },
  images: {
    hero_path: null,
    hero_alt: "MNTA studio team working in Surabaya",
    about_primary_path: null,
    about_primary_alt: "MNTA studio workspace and team collaboration",
    about_secondary_path: null,
    about_secondary_alt: "Close-up of hardware and development desk at MNTA",
    services_game_path: null,
    services_game_alt: "Game development production at MNTA",
    services_software_path: null,
    services_software_alt: "Software engineering and interface work at MNTA",
    footer_band_path: null,
    footer_band_alt: "MNTA team in Surabaya",
  },
  partners: [
    { id: "kemenbud", name: "Kementerian Kebudayaan", logo_url: "/partners/kemenbud.svg" },
    { id: "kemenkeu", name: "Kementerian Keuangan", logo_url: "/partners/kemenkeu.svg" },
    { id: "lpdp", name: "LPDP", logo_url: "/partners/lpdp.png" },
    { id: "smkn12", name: "SMK Negeri 12 Surabaya", logo_url: null },
    { id: "infinity-gw", name: "Infinity GameWorks", logo_url: null },
  ],
};

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );
}

function parseLinks(raw: unknown): ProjectLink[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is ProjectLink =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as ProjectLink).label === "string" &&
      typeof (item as ProjectLink).url === "string" &&
      safeHref((item as ProjectLink).url) !== null,
  );
}

export async function getSiteSettings(): Promise<SiteSettingsBundle> {
  "use cache";
  cacheTag(CACHE_TAGS.settings);
  cacheLife("hours");

  if (!hasSupabaseEnv()) return DEFAULT_SETTINGS;

  try {
    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase.from("site_settings").select("key, value");
    if (error || !data) return DEFAULT_SETTINGS;

    const map = new Map<string, unknown>(data.map((row) => [row.key, row.value]));

    return {
      hero: {
        ...DEFAULT_SETTINGS.hero,
        ...(map.get("hero") as Partial<HeroSettings> | undefined),
      },
      about: {
        ...DEFAULT_SETTINGS.about,
        ...(map.get("about") as Partial<AboutSettings> | undefined),
      },
      contact: {
        ...DEFAULT_SETTINGS.contact,
        ...(map.get("contact") as Partial<ContactSettings> | undefined),
      },
      social: {
        ...DEFAULT_SETTINGS.social,
        ...(map.get("social") as Partial<SocialSettings> | undefined),
      },
      images: {
        ...DEFAULT_SETTINGS.images,
        ...(map.get("images") as Partial<SiteImagesSettings> | undefined),
      },
      partners: Array.isArray(map.get("partners"))
        ? (map.get("partners") as PartnerItem[])
        : DEFAULT_SETTINGS.partners,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function getServices(): Promise<ServiceRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.services);
  cacheLife("hours");

  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicSupabaseClient();
  const { data } = await supabase
    .from("services")
    .select("*")
    .order("sort_order", { ascending: true });
  return data ?? [];
}

export async function getPublishedProjects(): Promise<ProjectWithDetails[]> {
  "use cache";
  cacheTag(CACHE_TAGS.projects);
  cacheLife("hours");

  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicSupabaseClient();
  const { data: projects } = await supabase
    .from("projects")
    .select("*")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("year", { ascending: false });

  if (!projects?.length) return [];

  const projectIds = projects.map((p) => p.id);
  const { data: techRows } = await supabase
    .from("project_tech")
    .select("project_id, label")
    .in("project_id", projectIds);

  const techMap = new Map<string, string[]>();
  for (const row of techRows ?? []) {
    const existing = techMap.get(row.project_id) ?? [];
    existing.push(row.label);
    techMap.set(row.project_id, existing);
  }

  return projects.map((project) => ({
    ...project,
    tech: techMap.get(project.id) ?? [],
    linksList: parseLinks(project.links),
    members: [],
    media: [],
  }));
}

export async function getPublishedProjectBySlug(slug: string): Promise<ProjectWithDetails | null> {
  "use cache";
  cacheTag(CACHE_TAGS.projects, `project-${slug}`);
  cacheLife("hours");

  if (!hasSupabaseEnv()) return null;

  const supabase = createPublicSupabaseClient();
  const { data: project } = await supabase
    .from("projects")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (!project) return null;

  const [{ data: techRows }, { data: mediaRows }, { data: memberLinks }] = await Promise.all([
    supabase.from("project_tech").select("label").eq("project_id", project.id),
    supabase
      .from("project_media")
      .select("*")
      .eq("project_id", project.id)
      .order("sort_order", { ascending: true }),
    supabase.from("project_members").select("member_id").eq("project_id", project.id),
  ]);

  const memberIds = (memberLinks ?? []).map((m) => m.member_id);
  let members: Pick<TeamMemberRow, "id" | "slug" | "name" | "role" | "photo_path">[] = [];
  if (memberIds.length > 0) {
    const { data: memberRows } = await supabase
      .from("team_members")
      .select("id, slug, name, role, photo_path")
      .in("id", memberIds)
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    members = memberRows ?? [];
  }

  return {
    ...project,
    tech: (techRows ?? []).map((t) => t.label),
    linksList: parseLinks(project.links),
    members,
    media: mediaRows ?? [],
  };
}

export async function getActiveTeamMembers(): Promise<TeamMemberRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.team);
  cacheLife("hours");

  if (!hasSupabaseEnv()) return [];

  const supabase = createPublicSupabaseClient();
  const { data } = await supabase
    .from("team_members")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  return data ?? [];
}

export async function getActiveTeamMemberBySlug(slug: string): Promise<TeamMemberWithProjects | null> {
  "use cache";
  cacheTag(CACHE_TAGS.team, `team-${slug}`);
  cacheLife("hours");

  if (!hasSupabaseEnv()) return null;

  const supabase = createPublicSupabaseClient();
  const { data: member } = await supabase
    .from("team_members")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!member) return null;

  const { data: projectLinks } = await supabase
    .from("project_members")
    .select("project_id")
    .eq("member_id", member.id);

  const projectIds = (projectLinks ?? []).map((p) => p.project_id);
  let projects: TeamMemberWithProjects["projects"] = [];
  if (projectIds.length > 0) {
    const { data: projectRows } = await supabase
      .from("projects")
      .select("id, slug, title, category, status, year, progress")
      .in("id", projectIds)
      .eq("is_published", true)
      .order("sort_order", { ascending: true });
    projects = projectRows ?? [];
  }

  return {
    ...member,
    projects,
  };
}

export async function getPublicFundingData(): Promise<FundingBundle> {
  "use cache";
  cacheTag(CACHE_TAGS.funding);
  cacheLife("hours");

  const empty: FundingBundle = {
    program: null,
    budgetItems: [],
    milestones: [],
    deliverables: [],
    updates: [],
    documents: [],
  };

  if (!hasSupabaseEnv()) return empty;

  try {
    const supabase = createPublicSupabaseClient();
    const { data: program } = await supabase
      .from("funding_programs")
      .select("*")
      .eq("is_public", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!program) return empty;

    const [
      { data: budgetItems },
      { data: milestones },
      { data: deliverables },
      { data: updates },
      { data: documents },
    ] = await Promise.all([
      supabase
        .from("funding_budget_items")
        .select("*")
        .eq("program_id", program.id)
        .eq("is_public", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("funding_milestones")
        .select("*")
        .eq("program_id", program.id)
        .eq("is_public", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("funding_deliverables")
        .select("*")
        .eq("program_id", program.id)
        .eq("is_public", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("funding_updates")
        .select("*")
        .eq("program_id", program.id)
        .eq("is_public", true)
        .order("published_at", { ascending: false }),
      supabase
        .from("funding_documents")
        .select("*")
        .eq("program_id", program.id)
        .eq("is_public", true)
        .order("published_at", { ascending: false }),
    ]);

    return {
      program,
      budgetItems: budgetItems ?? [],
      milestones: milestones ?? [],
      deliverables: deliverables ?? [],
      updates: updates ?? [],
      documents: documents ?? [],
    };
  } catch {
    return empty;
  }
}
