import type { Database } from "@/types/database.types";

export type ProjectCategory = Database["public"]["Enums"]["project_category"];
export type ProjectStatus = Database["public"]["Enums"]["project_status"];
export type ServiceGroup = Database["public"]["Enums"]["service_group"];

export type TeamMemberRow = Database["public"]["Tables"]["team_members"]["Row"];
export type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
export type ServiceRow = Database["public"]["Tables"]["services"]["Row"];
export type ContactMessageRow = Database["public"]["Tables"]["contact_messages"]["Row"];
export type ProjectMediaRow = Database["public"]["Tables"]["project_media"]["Row"];

export interface ProjectLink {
  label: string;
  url: string;
}

export interface ProjectWithDetails extends ProjectRow {
  tech: string[];
  linksList: ProjectLink[];
  members: Pick<TeamMemberRow, "id" | "slug" | "name" | "role" | "photo_path">[];
  media: ProjectMediaRow[];
}

export interface TeamMemberWithProjects extends TeamMemberRow {
  projects: Pick<ProjectRow, "id" | "slug" | "title" | "category" | "status" | "year" | "progress">[];
}

export interface HeroSettings {
  headline: string;
  description: string;
}

export interface AboutSettings {
  founded_year: number;
  paragraphs: string[];
}

export interface ContactSettings {
  email: string;
  phone: string;
  location: string;
  address: string;
  maps_url: string | null;
  response_time: string;
}

export interface SocialSettings {
  instagram: string | null;
  linkedin: string | null;
  github: string | null;
  itch: string | null;
  youtube: string | null;
}

export interface SiteImagesSettings {
  hero_path: string | null;
  hero_alt: string;
  about_primary_path: string | null;
  about_primary_alt: string;
  about_secondary_path: string | null;
  about_secondary_alt: string;
  services_game_path: string | null;
  services_game_alt: string;
  services_software_path: string | null;
  services_software_alt: string;
  footer_band_path: string | null;
  footer_band_alt: string;
}

export interface PartnerItem {
  id: string;
  name: string;
  logo_url: string | null;
}

export interface SiteSettingsBundle {
  hero: HeroSettings;
  about: AboutSettings;
  contact: ContactSettings;
  social: SocialSettings;
  images: SiteImagesSettings;
  partners: PartnerItem[];
}

export type FundingProgramRow = Database["public"]["Tables"]["funding_programs"]["Row"];
export type FundingBudgetItemRow = Database["public"]["Tables"]["funding_budget_items"]["Row"];
export type FundingMilestoneRow = Database["public"]["Tables"]["funding_milestones"]["Row"];
export type FundingDeliverableRow = Database["public"]["Tables"]["funding_deliverables"]["Row"];
export type FundingUpdateRow = Database["public"]["Tables"]["funding_updates"]["Row"];
export type FundingDocumentRow = Database["public"]["Tables"]["funding_documents"]["Row"];

export interface FundingBundle {
  program: FundingProgramRow | null;
  budgetItems: FundingBudgetItemRow[];
  milestones: FundingMilestoneRow[];
  deliverables: FundingDeliverableRow[];
  updates: FundingUpdateRow[];
  documents: FundingDocumentRow[];
}

export type WorkspaceRole = Database["public"]["Enums"]["workspace_role"];
export type IssueState = Database["public"]["Enums"]["issue_state"];
export type IssuePriority = Database["public"]["Enums"]["issue_priority"];

export type WorkspaceUserRow = Database["public"]["Tables"]["workspace_users"]["Row"];
export type ProjectIssueRow = Database["public"]["Tables"]["project_issues"]["Row"];
export type IssueCommentRow = Database["public"]["Tables"]["issue_comments"]["Row"];
export type ProjectDocumentRow = Database["public"]["Tables"]["project_documents"]["Row"];
export type ProjectMessageRow = Database["public"]["Tables"]["project_messages"]["Row"];
export type WorkspaceNotificationRow =
  Database["public"]["Tables"]["workspace_notifications"]["Row"];
export type WorkspaceLoginLogRow =
  Database["public"]["Tables"]["workspace_login_logs"]["Row"];
export type WorkspaceAuditLogRow =
  Database["public"]["Tables"]["workspace_audit_logs"]["Row"];
export type DriveItemRow = Database["public"]["Tables"]["drive_items"]["Row"];
export type ProjectSprintRow = Database["public"]["Tables"]["project_sprints"]["Row"];
export type IssueType = "task" | "epic" | "incident" | "dev_request" | "bug";
export type IncidentSeverity = "sev1" | "sev2" | "sev3" | "sev4";
export type ContentCalendarItemRow =
  Database["public"]["Tables"]["content_calendar_items"]["Row"];
export type WorkspaceMeetingRow =
  Database["public"]["Tables"]["workspace_meetings"]["Row"];
export type ProjectReleaseRow = Database["public"]["Tables"]["project_releases"]["Row"];
export type IssueLinkRow = Database["public"]["Tables"]["issue_links"]["Row"];
export type IssueWorklogRow = Database["public"]["Tables"]["issue_worklogs"]["Row"];
export type IssueHistoryRow = Database["public"]["Tables"]["issue_history"]["Row"];
export type IssueAttachmentRow = Database["public"]["Tables"]["issue_attachments"]["Row"];

export interface BoardSavedFilter {
  id: string;
  name: string;
  query?: string;
  state?: string;
  issueType?: string;
  priority?: string;
  assigneeId?: string;
  sprintId?: string;
  releaseId?: string;
}

export interface BoardAutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: "subtasks_all_done" | "issue_assigned" | "moved_to_in_review";
  action: "complete_parent" | "move_to_todo" | "notify_pm";
}

export interface ProjectBoardConfig {
  wipLimits?: Partial<Record<IssueState, number>>;
  columnLabels?: Partial<Record<IssueState, string>>;
  savedFilters?: BoardSavedFilter[];
  automations?: BoardAutomationRule[];
}
