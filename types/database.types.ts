// File ini mengikuti format keluaran `supabase gen types typescript`.
// Regenerasi setelah mengubah skema: `pnpm db:types` (butuh `supabase link`).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5";
  };
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      contact_messages: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          ip_hash: string | null;
          is_read: boolean;
          message: string;
          name: string;
        };
        Insert: {
          created_at?: string;
          email: string;
          id?: string;
          ip_hash?: string | null;
          is_read?: boolean;
          message: string;
          name: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          ip_hash?: string | null;
          is_read?: boolean;
          message?: string;
          name?: string;
        };
        Relationships: [];
      };
      project_media: {
        Row: {
          caption: string | null;
          id: string;
          path: string;
          project_id: string;
          sort_order: number;
        };
        Insert: {
          caption?: string | null;
          id?: string;
          path: string;
          project_id: string;
          sort_order?: number;
        };
        Update: {
          caption?: string | null;
          id?: string;
          path?: string;
          project_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "project_media_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_members: {
        Row: {
          member_id: string;
          project_id: string;
        };
        Insert: {
          member_id: string;
          project_id: string;
        };
        Update: {
          member_id?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_members_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "team_members";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_tech: {
        Row: {
          id: string;
          label: string;
          project_id: string;
        };
        Insert: {
          id?: string;
          label: string;
          project_id: string;
        };
        Update: {
          id?: string;
          label?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_tech_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          board_config: Json;
          category: Database["public"]["Enums"]["project_category"];
          created_at: string;
          description: string;
          github_repo: string | null;
          id: string;
          is_published: boolean;
          links: Json;
          project_key: string | null;
          progress: number;
          slug: string;
          sort_order: number;
          status: Database["public"]["Enums"]["project_status"];
          summary: string;
          thumbnail_path: string | null;
          title: string;
          year: number;
        };
        Insert: {
          board_config?: Json;
          category: Database["public"]["Enums"]["project_category"];
          created_at?: string;
          description?: string;
          github_repo?: string | null;
          id?: string;
          is_published?: boolean;
          links?: Json;
          project_key?: string | null;
          progress?: number;
          slug: string;
          sort_order?: number;
          status?: Database["public"]["Enums"]["project_status"];
          summary?: string;
          thumbnail_path?: string | null;
          title: string;
          year: number;
        };
        Update: {
          board_config?: Json;
          category?: Database["public"]["Enums"]["project_category"];
          created_at?: string;
          description?: string;
          github_repo?: string | null;
          id?: string;
          is_published?: boolean;
          links?: Json;
          project_key?: string | null;
          progress?: number;
          slug?: string;
          sort_order?: number;
          status?: Database["public"]["Enums"]["project_status"];
          summary?: string;
          thumbnail_path?: string | null;
          title?: string;
          year?: number;
        };
        Relationships: [];
      };
      services: {
        Row: {
          description: string;
          group: Database["public"]["Enums"]["service_group"];
          id: string;
          sort_order: number;
          title: string;
        };
        Insert: {
          description?: string;
          group: Database["public"]["Enums"]["service_group"];
          id?: string;
          sort_order?: number;
          title: string;
        };
        Update: {
          description?: string;
          group?: Database["public"]["Enums"]["service_group"];
          id?: string;
          sort_order?: number;
          title?: string;
        };
        Relationships: [];
      };
      content_calendar_items: {
        Row: {
          asset_url: string | null;
          campaign_name: string;
          content_format: string;
          created_at: string;
          created_by: string | null;
          cta_link: string | null;
          hashtags: string;
          hook_or_caption: string;
          id: string;
          pic_id: string | null;
          platform: string;
          project_id: string | null;
          scheduled_date: string;
          scheduled_time: string | null;
          status: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          asset_url?: string | null;
          campaign_name?: string;
          content_format?: string;
          created_at?: string;
          created_by?: string | null;
          cta_link?: string | null;
          hashtags?: string;
          hook_or_caption?: string;
          id?: string;
          pic_id?: string | null;
          platform?: string;
          project_id?: string | null;
          scheduled_date: string;
          scheduled_time?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          asset_url?: string | null;
          campaign_name?: string;
          content_format?: string;
          created_at?: string;
          created_by?: string | null;
          cta_link?: string | null;
          hashtags?: string;
          hook_or_caption?: string;
          id?: string;
          pic_id?: string | null;
          platform?: string;
          project_id?: string | null;
          scheduled_date?: string;
          scheduled_time?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      drive_items: {
        Row: {
          created_at: string;
          id: string;
          is_starred: boolean;
          item_type: string;
          mime_type: string | null;
          name: string;
          owner_id: string | null;
          parent_id: string | null;
          size_bytes: number;
          storage_path: string | null;
          storage_provider: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_starred?: boolean;
          item_type: string;
          mime_type?: string | null;
          name: string;
          owner_id?: string | null;
          parent_id?: string | null;
          size_bytes?: number;
          storage_path?: string | null;
          storage_provider?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_starred?: boolean;
          item_type?: string;
          mime_type?: string | null;
          name?: string;
          owner_id?: string | null;
          parent_id?: string | null;
          size_bytes?: number;
          storage_path?: string | null;
          storage_provider?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      funding_budget_items: {
        Row: {
          category: string;
          id: string;
          is_public: boolean;
          planned_idr: number;
          program_id: string;
          sort_order: number;
          used_idr: number;
        };
        Insert: {
          category: string;
          id?: string;
          is_public?: boolean;
          planned_idr?: number;
          program_id: string;
          sort_order?: number;
          used_idr?: number;
        };
        Update: {
          category?: string;
          id?: string;
          is_public?: boolean;
          planned_idr?: number;
          program_id?: string;
          sort_order?: number;
          used_idr?: number;
        };
        Relationships: [
          {
            foreignKeyName: "funding_budget_items_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "funding_programs";
            referencedColumns: ["id"];
          },
        ];
      };
      funding_deliverables: {
        Row: {
          id: string;
          is_public: boolean;
          program_id: string;
          sort_order: number;
          status: string;
          title: string;
          url: string | null;
        };
        Insert: {
          id?: string;
          is_public?: boolean;
          program_id: string;
          sort_order?: number;
          status?: string;
          title: string;
          url?: string | null;
        };
        Update: {
          id?: string;
          is_public?: boolean;
          program_id?: string;
          sort_order?: number;
          status?: string;
          title?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "funding_deliverables_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "funding_programs";
            referencedColumns: ["id"];
          },
        ];
      };
      funding_documents: {
        Row: {
          file_path: string;
          file_size_bytes: number;
          id: string;
          is_public: boolean;
          program_id: string;
          published_at: string;
          title: string;
        };
        Insert: {
          file_path: string;
          file_size_bytes?: number;
          id?: string;
          is_public?: boolean;
          program_id: string;
          published_at?: string;
          title: string;
        };
        Update: {
          file_path?: string;
          file_size_bytes?: number;
          id?: string;
          is_public?: boolean;
          program_id?: string;
          published_at?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "funding_documents_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "funding_programs";
            referencedColumns: ["id"];
          },
        ];
      };
      funding_milestones: {
        Row: {
          description: string;
          id: string;
          is_public: boolean;
          program_id: string;
          progress: number;
          sort_order: number;
          status: Database["public"]["Enums"]["funding_milestone_status"];
          target_date: string;
          title: string;
        };
        Insert: {
          description?: string;
          id?: string;
          is_public?: boolean;
          program_id: string;
          progress?: number;
          sort_order?: number;
          status?: Database["public"]["Enums"]["funding_milestone_status"];
          target_date: string;
          title: string;
        };
        Update: {
          description?: string;
          id?: string;
          is_public?: boolean;
          program_id?: string;
          progress?: number;
          sort_order?: number;
          status?: Database["public"]["Enums"]["funding_milestone_status"];
          target_date?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "funding_milestones_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "funding_programs";
            referencedColumns: ["id"];
          },
        ];
      };
      funding_programs: {
        Row: {
          end_date: string;
          funder_name: string;
          hero_image_alt: string;
          hero_image_path: string | null;
          id: string;
          is_public: boolean;
          program_name: string;
          project_id: string | null;
          project_name: string;
          start_date: string;
          summary: string;
          total_budget_idr: number;
          updated_at: string;
        };
        Insert: {
          end_date: string;
          funder_name: string;
          hero_image_alt?: string;
          hero_image_path?: string | null;
          id?: string;
          is_public?: boolean;
          program_name: string;
          project_id?: string | null;
          project_name: string;
          start_date: string;
          summary?: string;
          total_budget_idr?: number;
          updated_at?: string;
        };
        Update: {
          end_date?: string;
          funder_name?: string;
          hero_image_alt?: string;
          hero_image_path?: string | null;
          id?: string;
          is_public?: boolean;
          program_name?: string;
          project_id?: string | null;
          project_name?: string;
          start_date?: string;
          summary?: string;
          total_budget_idr?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      funding_updates: {
        Row: {
          body: string;
          id: string;
          is_public: boolean;
          photo_paths: string[];
          program_id: string;
          published_at: string;
          title: string;
        };
        Insert: {
          body: string;
          id?: string;
          is_public?: boolean;
          photo_paths?: string[];
          program_id: string;
          published_at?: string;
          title: string;
        };
        Update: {
          body?: string;
          id?: string;
          is_public?: boolean;
          photo_paths?: string[];
          program_id?: string;
          published_at?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "funding_updates_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "funding_programs";
            referencedColumns: ["id"];
          },
        ];
      };
      site_settings: {
        Row: {
          key: string;
          value: Json;
        };
        Insert: {
          key: string;
          value?: Json;
        };
        Update: {
          key?: string;
          value?: Json;
        };
        Relationships: [];
      };
      workspace_audit_logs: {
        Row: {
          action: string;
          actor_email: string;
          actor_id: string | null;
          actor_name: string;
          actor_role: string;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
          ip_address: string;
          metadata: Json;
          summary: string;
        };
        Insert: {
          action: string;
          actor_email?: string;
          actor_id?: string | null;
          actor_name?: string;
          actor_role?: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          ip_address?: string;
          metadata?: Json;
          summary: string;
        };
        Update: {
          action?: string;
          actor_email?: string;
          actor_id?: string | null;
          actor_name?: string;
          actor_role?: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          ip_address?: string;
          metadata?: Json;
          summary?: string;
        };
        Relationships: [];
      };
      workspace_login_logs: {
        Row: {
          created_at: string;
          device: string;
          email: string;
          id: string;
          ip_address: string;
          location: string;
          login_method: string;
          role: string;
          user_agent: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          device?: string;
          email: string;
          id?: string;
          ip_address?: string;
          location?: string;
          login_method?: string;
          role?: string;
          user_agent?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          device?: string;
          email?: string;
          id?: string;
          ip_address?: string;
          location?: string;
          login_method?: string;
          role?: string;
          user_agent?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      workspace_notifications: {
        Row: {
          actor_id: string | null;
          body: string;
          created_at: string;
          id: string;
          is_read: boolean;
          link_url: string;
          project_id: string | null;
          recipient_id: string;
          title: string;
          type: string;
        };
        Insert: {
          actor_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          link_url?: string;
          project_id?: string | null;
          recipient_id: string;
          title: string;
          type: string;
        };
        Update: {
          actor_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          link_url?: string;
          project_id?: string | null;
          recipient_id?: string;
          title?: string;
          type?: string;
        };
        Relationships: [];
      };
      workspace_users: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          email: string;
          full_name: string;
          is_active: boolean;
          must_change_password: boolean;
          role: Database["public"]["Enums"]["workspace_role"];
          team_member_id: string | null;
          user_id: string;
        };
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          email: string;
          full_name?: string;
          is_active?: boolean;
          must_change_password?: boolean;
          role?: Database["public"]["Enums"]["workspace_role"];
          team_member_id?: string | null;
          user_id: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          is_active?: boolean;
          must_change_password?: boolean;
          role?: Database["public"]["Enums"]["workspace_role"];
          team_member_id?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      project_documents: {
        Row: {
          category: string;
          created_at: string;
          file_size_label: string | null;
          id: string;
          notes: string;
          project_id: string;
          storage_provider: string;
          title: string;
          uploaded_by: string | null;
          url: string;
        };
        Insert: {
          category?: string;
          created_at?: string;
          file_size_label?: string | null;
          id?: string;
          notes?: string;
          project_id: string;
          storage_provider?: string;
          title: string;
          uploaded_by?: string | null;
          url: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          file_size_label?: string | null;
          id?: string;
          notes?: string;
          project_id?: string;
          storage_provider?: string;
          title?: string;
          uploaded_by?: string | null;
          url?: string;
        };
        Relationships: [];
      };
      project_sprints: {
        Row: {
          created_at: string;
          end_date: string;
          goal: string;
          id: string;
          name: string;
          project_id: string;
          start_date: string;
          status: string;
        };
        Insert: {
          created_at?: string;
          end_date: string;
          goal?: string;
          id?: string;
          name: string;
          project_id: string;
          start_date: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          end_date?: string;
          goal?: string;
          id?: string;
          name?: string;
          project_id?: string;
          start_date?: string;
          status?: string;
        };
        Relationships: [];
      };
      workspace_meetings: {
        Row: {
          agenda: string;
          attendee_ids: string[];
          category: string;
          created_at: string;
          created_by: string | null;
          discord_channel: string;
          discord_link: string | null;
          duration_minutes: number;
          email_sent_count: number;
          id: string;
          meeting_date: string;
          project_id: string | null;
          start_time: string;
          title: string;
        };
        Insert: {
          agenda?: string;
          attendee_ids?: string[];
          category?: string;
          created_at?: string;
          created_by?: string | null;
          discord_channel?: string;
          discord_link?: string | null;
          duration_minutes?: number;
          email_sent_count?: number;
          id?: string;
          meeting_date: string;
          project_id?: string | null;
          start_time?: string;
          title: string;
        };
        Update: {
          agenda?: string;
          attendee_ids?: string[];
          category?: string;
          created_at?: string;
          created_by?: string | null;
          discord_channel?: string;
          discord_link?: string | null;
          duration_minutes?: number;
          email_sent_count?: number;
          id?: string;
          meeting_date?: string;
          project_id?: string | null;
          start_time?: string;
          title?: string;
        };
        Relationships: [];
      };
      project_whiteboards: {
        Row: {
          project_id: string;
          snapshot_data: Json;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          project_id: string;
          snapshot_data?: Json;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          project_id?: string;
          snapshot_data?: Json;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      project_messages: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          project_id: string;
        };
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          project_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          project_id?: string;
        };
        Relationships: [];
      };
      project_issues: {
        Row: {
          assignee_id: string | null;
          assignee_ids: string[];
          created_at: string;
          deliverable_id: string | null;
          description: string;
          due_date: string | null;
          estimate_minutes: number;
          github_issue_url: string | null;
          id: string;
          issue_type: string;
          labels: string[];
          milestone_id: string | null;
          parent_id: string | null;
          priority: Database["public"]["Enums"]["issue_priority"];
          project_id: string;
          release_id: string | null;
          reporter_id: string | null;
          sequence_id: number;
          severity: string | null;
          sort_order: number;
          sprint_id: string | null;
          state: Database["public"]["Enums"]["issue_state"];
          story_points: number;
          title: string;
          updated_at: string;
        };
        Insert: {
          assignee_id?: string | null;
          assignee_ids?: string[];
          created_at?: string;
          deliverable_id?: string | null;
          description?: string;
          due_date?: string | null;
          estimate_minutes?: number;
          github_issue_url?: string | null;
          id?: string;
          issue_type?: string;
          labels?: string[];
          milestone_id?: string | null;
          parent_id?: string | null;
          priority?: Database["public"]["Enums"]["issue_priority"];
          project_id: string;
          release_id?: string | null;
          reporter_id?: string | null;
          sequence_id?: number;
          severity?: string | null;
          sort_order?: number;
          sprint_id?: string | null;
          state?: Database["public"]["Enums"]["issue_state"];
          story_points?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          assignee_id?: string | null;
          assignee_ids?: string[];
          created_at?: string;
          deliverable_id?: string | null;
          description?: string;
          due_date?: string | null;
          estimate_minutes?: number;
          github_issue_url?: string | null;
          id?: string;
          issue_type?: string;
          labels?: string[];
          milestone_id?: string | null;
          parent_id?: string | null;
          priority?: Database["public"]["Enums"]["issue_priority"];
          project_id?: string;
          release_id?: string | null;
          reporter_id?: string | null;
          sequence_id?: number;
          severity?: string | null;
          sort_order?: number;
          sprint_id?: string | null;
          state?: Database["public"]["Enums"]["issue_state"];
          story_points?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_releases: {
        Row: {
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          name: string;
          project_id: string;
          release_date: string | null;
          status: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          name: string;
          project_id: string;
          release_date?: string | null;
          status?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          name?: string;
          project_id?: string;
          release_date?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      issue_links: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          link_type: string;
          project_id: string;
          source_issue_id: string;
          target_issue_id: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          link_type: string;
          project_id: string;
          source_issue_id: string;
          target_issue_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          link_type?: string;
          project_id?: string;
          source_issue_id?: string;
          target_issue_id?: string;
        };
        Relationships: [];
      };
      issue_worklogs: {
        Row: {
          created_at: string;
          id: string;
          issue_id: string;
          logged_date: string;
          minutes_spent: number;
          note: string;
          project_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          issue_id: string;
          logged_date?: string;
          minutes_spent: number;
          note?: string;
          project_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          issue_id?: string;
          logged_date?: string;
          minutes_spent?: number;
          note?: string;
          project_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      issue_history: {
        Row: {
          actor_id: string | null;
          actor_name: string;
          created_at: string;
          field_name: string;
          id: string;
          issue_id: string;
          new_value: string | null;
          old_value: string | null;
          project_id: string;
        };
        Insert: {
          actor_id?: string | null;
          actor_name?: string;
          created_at?: string;
          field_name: string;
          id?: string;
          issue_id: string;
          new_value?: string | null;
          old_value?: string | null;
          project_id: string;
        };
        Update: {
          actor_id?: string | null;
          actor_name?: string;
          created_at?: string;
          field_name?: string;
          id?: string;
          issue_id?: string;
          new_value?: string | null;
          old_value?: string | null;
          project_id?: string;
        };
        Relationships: [];
      };
      issue_attachments: {
        Row: {
          created_at: string;
          file_name: string;
          file_size_bytes: number;
          id: string;
          issue_id: string;
          mime_type: string | null;
          project_id: string;
          storage_path: string;
          uploaded_by: string | null;
        };
        Insert: {
          created_at?: string;
          file_name: string;
          file_size_bytes?: number;
          id?: string;
          issue_id: string;
          mime_type?: string | null;
          project_id: string;
          storage_path: string;
          uploaded_by?: string | null;
        };
        Update: {
          created_at?: string;
          file_name?: string;
          file_size_bytes?: number;
          id?: string;
          issue_id?: string;
          mime_type?: string | null;
          project_id?: string;
          storage_path?: string;
          uploaded_by?: string | null;
        };
        Relationships: [];
      };
      issue_comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          issue_id: string;
        };
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          issue_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          issue_id?: string;
        };
        Relationships: [];
      };
      team_members: {
        Row: {
          bio: string | null;
          created_at: string;
          github_url: string | null;
          id: string;
          instagram_url: string | null;
          is_active: boolean;
          linkedin_url: string | null;
          name: string;
          photo_path: string | null;
          role: string;
          slug: string;
          sort_order: number;
        };
        Insert: {
          bio?: string | null;
          created_at?: string;
          github_url?: string | null;
          id?: string;
          instagram_url?: string | null;
          is_active?: boolean;
          linkedin_url?: string | null;
          name: string;
          photo_path?: string | null;
          role: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          bio?: string | null;
          created_at?: string;
          github_url?: string | null;
          id?: string;
          instagram_url?: string | null;
          is_active?: boolean;
          linkedin_url?: string | null;
          name?: string;
          photo_path?: string | null;
          role?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      complete_initial_password_change: {
        Args: never;
        Returns: undefined;
      };
      contact_recent_count: {
        Args: { p_ip_hash: string; p_minutes?: number };
        Returns: number;
      };
      get_my_workspace_role: {
        Args: never;
        Returns: string | null;
      };
      is_admin: {
        Args: never;
        Returns: boolean;
      };
      is_pm_or_admin: {
        Args: never;
        Returns: boolean;
      };
      is_workspace_member: {
        Args: never;
        Returns: boolean;
      };
      update_my_workspace_profile: {
        Args: { p_avatar_path?: string | null; p_full_name: string };
        Returns: undefined;
      };
    };
    Enums: {
      funding_milestone_status: "planned" | "in_progress" | "completed";
      issue_priority: "urgent" | "high" | "medium" | "low" | "none";
      issue_state: "backlog" | "todo" | "in_progress" | "in_review" | "done" | "cancelled";
      project_category: "game" | "software";
      project_status: "ongoing" | "completed";
      service_group: "game" | "software";
      workspace_role: "admin" | "pm" | "member";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      project_category: ["game", "software"],
      project_status: ["ongoing", "completed"],
      service_group: ["game", "software"],
    },
  },
} as const;
