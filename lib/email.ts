import "server-only";
import { getSiteUrl } from "@/lib/env";
import type { WorkspaceRole } from "@/types/content";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface SendInviteParams {
  toEmail: string;
  fullName: string;
  role: WorkspaceRole;
  tempPassword?: string;
}

export async function sendResendWorkspaceInvite({
  toEmail: rawEmail,
  fullName: rawName,
  role,
  tempPassword: rawPassword,
}: SendInviteParams): Promise<{ sent: boolean; provider: "resend" | "none"; error?: string }> {
  const toEmail = escapeHtml(rawEmail);
  const fullName = escapeHtml(rawName);
  const tempPassword = rawPassword ? escapeHtml(rawPassword) : undefined;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, provider: "none" };
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL || "MNTA Workspace <onboarding@resend.dev>";
  const siteUrl = getSiteUrl();
  const loginUrl = `${siteUrl}/admin/login`;
  const roleLabel = role.toUpperCase();

  const passwordBlock = tempPassword
    ? `
      <div style="margin:20px 0;padding:16px;background-color:#f4f4f5;border:1px solid #e4e4e7;border-radius:2px;font-family:monospace;font-size:12px;color:#08122b;">
        <div style="margin-bottom:6px;"><strong>Email:</strong> ${toEmail}</div>
        <div style="margin-bottom:6px;"><strong>Role:</strong> ${roleLabel}</div>
        <div><strong>Temporary Password:</strong> ${tempPassword}</div>
      </div>
      <p style="margin:0 0 20px 0;font-size:13px;line-height:1.6;color:#52525b;">
        For security, you will be required to change this temporary password immediately on your first sign-in.
      </p>
    `
    : `
      <p style="margin:0 0 20px 0;font-size:13px;line-height:1.6;color:#52525b;">
        Your workspace role is <strong>${roleLabel}</strong>. Use your email to sign in via Magic Link or your current password.
      </p>
    `;

  const html = `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>
  <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#08122b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f5;padding:40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:2px;overflow:hidden;">
            <tr>
              <td style="background-color:#08122b;padding:24px 32px;border-bottom:3px solid #bf3045;">
                <span style="font-size:18px;font-weight:700;letter-spacing:0.12em;color:#ffffff;text-transform:uppercase;">MNTA</span>
                <span style="display:inline-block;margin-left:8px;font-family:monospace;font-size:11px;letter-spacing:0.08em;color:#a1a1aa;text-transform:uppercase;">/ Workspace</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 8px 0;font-family:monospace;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#71717a;">
                  Team Invitation
                </p>
                <h1 style="margin:0 0 14px 0;font-size:20px;font-weight:600;color:#08122b;">
                  Welcome to MNTA Workspace, ${fullName}
                </h1>
                <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#52525b;">
                  An administrator has added your account to the MNTA project management workspace.
                </p>
                ${passwordBlock}
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="background-color:#08122b;border-radius:2px;">
                      <a href="${loginUrl}" target="_blank" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:500;color:#ffffff;text-decoration:none;">
                        Sign in to Workspace &rarr;
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px;background-color:#fafafa;border-top:1px solid #e4e4e7;">
                <p style="margin:0;font-size:11px;color:#a1a1aa;">
                  MNTA Studio · Surabaya, Indonesia
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [rawEmail],
        subject: "You have been invited to MNTA Workspace",
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { sent: false, provider: "resend", error: errText };
    }
    return { sent: true, provider: "resend" };
  } catch (err) {
    return {
      sent: false,
      provider: "resend",
      error: err instanceof Error ? err.message : "Failed to send email via Resend.",
    };
  }
}
