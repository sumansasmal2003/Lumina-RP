import nodemailer from "nodemailer";
import { MailAttachment } from "@/types/workspace";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendOutboundEmail({
  fromName,
  fromEmail,
  threadId,
  to,
  cc,
  bcc,
  subject,
  body,
  attachments = [],
}: {
  fromName: string;
  fromEmail: string;
  threadId?: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  attachments?: MailAttachment[];
}): Promise<boolean> {
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

  if (!user || !pass) {
    return false;
  }

  try {
    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT || 587);

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    const inboundDomain = (process.env.RESEND_INBOUND_DOMAIN || "")
      .trim()
      .replace(/^@/, "");

    // Route external replies through Resend Inbound with threadId embedded in the address
    const replyTo =
      inboundDomain && threadId
        ? `"${fromName.replace(/"/g, "")}" <reply+${threadId}@${inboundDomain}>`
        : fromEmail;

    const attachmentBlock =
      attachments.length > 0
        ? `<div style="margin-top:20px;padding:12px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
            <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#475569;">Attached Worksuite Files</p>
            <ul style="margin:0;padding-left:18px;font-size:13px;color:#0f172a;">
              ${attachments
                .map(
                  (a) =>
                    `<li style="margin:4px 0;">${escapeHtml(a.title)} <span style="color:#64748b;">(${a.kind})</span></li>`
                )
                .join("")}
            </ul>
          </div>`
        : "";

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;color:#0f172a;line-height:1.6;font-size:14px;">
        <div style="white-space:pre-wrap;">${escapeHtml(body)}</div>
        ${attachmentBlock}
        <hr style="margin:24px 0 12px;border:none;border-top:1px solid #e2e8f0;" />
        <p style="font-size:11px;color:#94a3b8;margin:0;">
          Sent via Worksuite Mail by ${escapeHtml(fromName)} (${escapeHtml(fromEmail)})
        </p>
      </div>
    `;

    await transporter.sendMail({
      from: `"${fromName.replace(/"/g, "")}" <${process.env.SMTP_FROM || user}>`,
      replyTo,
      to: to.join(", "),
      cc: cc && cc.length > 0 ? cc.join(", ") : undefined,
      bcc: bcc && bcc.length > 0 ? bcc.join(", ") : undefined,
      subject: subject || "(no subject)",
      text: body,
      html,
    });

    return true;
  } catch (err) {
    console.warn("[worksuiteMailer] Outbound SMTP skipped/failed:", err);
    return false;
  }
}
