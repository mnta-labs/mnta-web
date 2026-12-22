-- =============================================================================
-- Jira-Grade Project Board Features:
-- 1. Parent-Child Hierarchy (Epic -> Task -> Sub-task)
-- 2. Issue Dependencies / Links (blocks, duplicates, relates_to)
-- 3. Time Tracking & Worklogs (estimate_minutes + issue_worklogs)
-- 4. Issue History / Changelog (issue_history)
-- 5. Issue-level Attachments (issue_attachments)
-- 6. Project Releases / Fix Versions (project_releases + release_id)
-- 7. Board Config on projects (WIP limits, custom columns, saved filters, automations)
-- =============================================================================

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS board_config jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.project_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'unreleased' CHECK (status IN ('unreleased', 'released', 'archived')),
  release_date date,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS project_releases_project_idx
  ON public.project_releases (project_id, created_at DESC);

ALTER TABLE public.project_issues
  ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES public.project_issues(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS estimate_minutes integer NOT NULL DEFAULT 0 CHECK (estimate_minutes >= 0),
  ADD COLUMN IF NOT EXISTS release_id uuid REFERENCES public.project_releases(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS project_issues_parent_idx
  ON public.project_issues (parent_id)
  WHERE parent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_issues_release_idx
  ON public.project_issues (release_id)
  WHERE release_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.issue_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  source_issue_id uuid NOT NULL REFERENCES public.project_issues(id) ON DELETE CASCADE,
  target_issue_id uuid NOT NULL REFERENCES public.project_issues(id) ON DELETE CASCADE,
  link_type text NOT NULL CHECK (link_type IN ('blocks', 'duplicates', 'relates_to')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT issue_links_no_self CHECK (source_issue_id <> target_issue_id),
  CONSTRAINT issue_links_unique UNIQUE (source_issue_id, target_issue_id, link_type)
);

CREATE INDEX IF NOT EXISTS issue_links_project_idx
  ON public.issue_links (project_id);

CREATE TABLE IF NOT EXISTS public.issue_worklogs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id uuid NOT NULL REFERENCES public.project_issues(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  minutes_spent integer NOT NULL CHECK (minutes_spent > 0 AND minutes_spent <= 1440),
  note text NOT NULL DEFAULT '',
  logged_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS issue_worklogs_issue_idx
  ON public.issue_worklogs (issue_id, logged_date DESC);

CREATE TABLE IF NOT EXISTS public.issue_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id uuid NOT NULL REFERENCES public.project_issues(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_name text NOT NULL DEFAULT '',
  field_name text NOT NULL,
  old_value text,
  new_value text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS issue_history_issue_idx
  ON public.issue_history (issue_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.issue_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id uuid NOT NULL REFERENCES public.project_issues(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_size_bytes bigint NOT NULL DEFAULT 0,
  mime_type text,
  storage_path text NOT NULL,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS issue_attachments_issue_idx
  ON public.issue_attachments (issue_id, created_at DESC);

-- RLS Policies
ALTER TABLE public.project_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_worklogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_attachments ENABLE ROW LEVEL SECURITY;

-- project_releases
DROP POLICY IF EXISTS project_releases_select ON public.project_releases;
CREATE POLICY project_releases_select ON public.project_releases
  FOR SELECT TO authenticated USING (public.is_workspace_member());

DROP POLICY IF EXISTS project_releases_write ON public.project_releases;
CREATE POLICY project_releases_write ON public.project_releases
  FOR ALL TO authenticated
  USING (public.is_pm_or_admin())
  WITH CHECK (public.is_pm_or_admin());

-- issue_links
DROP POLICY IF EXISTS issue_links_select ON public.issue_links;
CREATE POLICY issue_links_select ON public.issue_links
  FOR SELECT TO authenticated USING (public.is_workspace_member());

DROP POLICY IF EXISTS issue_links_write ON public.issue_links;
CREATE POLICY issue_links_write ON public.issue_links
  FOR ALL TO authenticated
  USING (public.is_workspace_member())
  WITH CHECK (public.is_workspace_member());

-- issue_worklogs
DROP POLICY IF EXISTS issue_worklogs_select ON public.issue_worklogs;
CREATE POLICY issue_worklogs_select ON public.issue_worklogs
  FOR SELECT TO authenticated USING (public.is_workspace_member());

DROP POLICY IF EXISTS issue_worklogs_insert ON public.issue_worklogs;
CREATE POLICY issue_worklogs_insert ON public.issue_worklogs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS issue_worklogs_delete ON public.issue_worklogs;
CREATE POLICY issue_worklogs_delete ON public.issue_worklogs
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_pm_or_admin());

-- issue_history
DROP POLICY IF EXISTS issue_history_select ON public.issue_history;
CREATE POLICY issue_history_select ON public.issue_history
  FOR SELECT TO authenticated USING (public.is_workspace_member());

DROP POLICY IF EXISTS issue_history_insert ON public.issue_history;
CREATE POLICY issue_history_insert ON public.issue_history
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member());

-- issue_attachments
DROP POLICY IF EXISTS issue_attachments_select ON public.issue_attachments;
CREATE POLICY issue_attachments_select ON public.issue_attachments
  FOR SELECT TO authenticated USING (public.is_workspace_member());

DROP POLICY IF EXISTS issue_attachments_insert ON public.issue_attachments;
CREATE POLICY issue_attachments_insert ON public.issue_attachments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member());

DROP POLICY IF EXISTS issue_attachments_delete ON public.issue_attachments;
CREATE POLICY issue_attachments_delete ON public.issue_attachments
  FOR DELETE TO authenticated
  USING (uploaded_by = auth.uid() OR public.is_pm_or_admin());
