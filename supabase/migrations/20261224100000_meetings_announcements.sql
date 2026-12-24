-- =============================================================================
-- Migration: Studio-wide Meetings & Announcements (/admin/meetings)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.workspace_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  category text NOT NULL DEFAULT 'meeting' CHECK (category IN ('meeting', 'announcement')),
  agenda text NOT NULL DEFAULT '',
  meeting_date date NOT NULL,
  start_time text NOT NULL DEFAULT '19:00',
  duration_minutes integer NOT NULL DEFAULT 60 CHECK (duration_minutes BETWEEN 5 AND 480),
  discord_channel text NOT NULL DEFAULT '',
  discord_link text,
  project_id uuid REFERENCES public.projects (id) ON DELETE SET NULL,
  attendee_ids uuid[] NOT NULL DEFAULT '{}',
  email_sent_count integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workspace_meetings_date_idx
  ON public.workspace_meetings (meeting_date DESC, start_time DESC);

ALTER TABLE public.workspace_meetings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workspace_meetings: member read" ON public.workspace_meetings;
CREATE POLICY "workspace_meetings: member read"
  ON public.workspace_meetings FOR SELECT
  to authenticated
  USING (public.is_workspace_member());

DROP POLICY IF EXISTS "workspace_meetings: pm or admin write" ON public.workspace_meetings;
CREATE POLICY "workspace_meetings: pm or admin write"
  ON public.workspace_meetings FOR ALL
  to authenticated
  USING (public.is_pm_or_admin())
  WITH CHECK (public.is_pm_or_admin());
