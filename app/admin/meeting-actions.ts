"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { requirePmOrAdmin } from "@/lib/auth";
import { sendResendMeetingAnnouncement } from "@/lib/email";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/admin/actions";

const meetingSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  category: z.enum(["meeting", "announcement"]).default("meeting"),
  agenda: z.string().trim().max(5000).default(""),
  meetingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date is required."),
  startTime: z.string().trim().min(1).max(16).default("19:00"),
  durationMinutes: z.coerce.number().int().min(5).max(480).default(60),
  discordChannel: z.string().trim().max(120).default("Studio Voice Lounge"),
  discordLink: z
    .string()
    .trim()
    .refine((v) => !v || /^https?:\/\/.+/i.test(v), "Discord link must start with http:// or https://")
    .nullable()
    .optional(),
  projectId: z.string().uuid().nullable().optional(),
  attendeeIds: z.array(z.string().uuid()).min(1, "Select at least one member to notify."),
  sendEmail: z.boolean().default(true),
});

export async function createMeetingAnnouncementAction(input: {
  title: string;
  category: "meeting" | "announcement";
  agenda: string;
  meetingDate: string;
  startTime: string;
  durationMinutes: number;
  discordChannel: string;
  discordLink?: string | null;
  projectId?: string | null;
  attendeeIds: string[];
  sendEmail: boolean;
}): Promise<ActionResult> {
  const session = await requirePmOrAdmin();
  const parsed = meetingSchema.safeParse({
    ...input,
    discordLink: input.discordLink || null,
    projectId: input.projectId || null,
    attendeeIds: Array.from(new Set(input.attendeeIds)),
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid meeting details." };
  }

  const supabase = await createServerSupabaseClient();

  const { data: invitedUsers } = await supabase
    .from("workspace_users")
    .select("user_id, email, full_name")
    .in("user_id", parsed.data.attendeeIds)
    .eq("is_active", true);

  let projectTitle: string | null = null;
  if (parsed.data.projectId) {
    const { data: proj } = await supabase
      .from("projects")
      .select("title")
      .eq("id", parsed.data.projectId)
      .maybeSingle();
    projectTitle = proj?.title ?? null;
  }

  let emailSentCount = 0;
  let emailNote = "";
  if (parsed.data.sendEmail && invitedUsers && invitedUsers.length > 0) {
    const toEmails = invitedUsers.map((u) => u.email).filter(Boolean);
    const mailRes = await sendResendMeetingAnnouncement({
      toEmails,
      title: parsed.data.title,
      category: parsed.data.category,
      agenda: parsed.data.agenda,
      meetingDate: parsed.data.meetingDate,
      startTime: parsed.data.startTime,
      durationMinutes: parsed.data.durationMinutes,
      discordChannel: parsed.data.discordChannel,
      discordLink: parsed.data.discordLink ?? null,
      projectTitle,
      organizerName: session.fullName,
    });
    emailSentCount = mailRes.sentCount;
    if (mailRes.sentCount > 0) {
      emailNote = ` Sent ${mailRes.sentCount} email(s).`;
    } else if (mailRes.error) {
      emailNote = ` (Email failed: ${mailRes.error})`;
    } else {
      emailNote = " (RESEND_API_KEY not configured; saved without email).";
    }
  }

  const { data: created, error } = await supabase
    .from("workspace_meetings")
    .insert({
      title: parsed.data.title,
      category: parsed.data.category,
      agenda: parsed.data.agenda,
      meeting_date: parsed.data.meetingDate,
      start_time: parsed.data.startTime,
      duration_minutes: parsed.data.durationMinutes,
      discord_channel: parsed.data.discordChannel,
      discord_link: parsed.data.discordLink ?? null,
      project_id: parsed.data.projectId ?? null,
      attendee_ids: parsed.data.attendeeIds,
      email_sent_count: emailSentCount,
      created_by: session.user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false, message: error.message };
  }

  // Send in-app workspace notifications to all invited attendees (except organizer if desired, or all)
  const notifyRecipients = parsed.data.attendeeIds.filter((id) => id !== session.user.id);
  if (notifyRecipients.length > 0) {
    await supabase.from("workspace_notifications").insert(
      notifyRecipients.map((recipient_id) => ({
        recipient_id,
        actor_id: session.user.id,
        project_id: parsed.data.projectId ?? null,
        type: parsed.data.category === "announcement" ? "meeting_announcement" : "meeting_invite",
        title: `${parsed.data.category === "announcement" ? "Announcement" : "Discord Meeting"}: ${parsed.data.title}`,
        body: `${parsed.data.meetingDate} at ${parsed.data.startTime} WIB · Discord: ${parsed.data.discordChannel || "Studio Voice"}`,
        link_url: "/admin/meetings",
      })),
    );
  }

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "meeting.created",
    entityType: "workspace_meeting",
    entityId: created?.id ?? null,
    summary: `Created ${parsed.data.category} "${parsed.data.title}" (${parsed.data.meetingDate} ${parsed.data.startTime} WIB, ${emailSentCount} emails)`,
  });

  revalidatePath("/admin/meetings");
  return {
    ok: true,
    message: `${parsed.data.category === "announcement" ? "Announcement" : "Meeting"} published.${emailNote}`,
  };
}

export async function deleteMeetingAnnouncementAction(id: string): Promise<ActionResult> {
  const session = await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("workspace_meetings").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "meeting.deleted",
    entityType: "workspace_meeting",
    entityId: id,
    summary: `Deleted meeting/announcement ${id}`,
  });

  revalidatePath("/admin/meetings");
  return { ok: true, message: "Meeting removed." };
}
