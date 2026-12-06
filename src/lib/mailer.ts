import nodemailer from "nodemailer";

interface SendInviteParams {
  to: string;
  docTitle: string;
  role: string;
  shareUrl: string;
  message?: string;
}

export async function sendShareInviteEmail({
  to,
  docTitle,
  role,
  shareUrl,
  message,
}: SendInviteParams): Promise<{ sent: boolean; reason?: string }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    console.info(`[Worksuite Invite] To: ${to} | Doc: ${docTitle} (${role}) | Link: ${shareUrl}`);
    return { sent: false, reason: "SMTP credentials not configured in .env.local" };
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to,
    subject: `Document shared with you: "${docTitle}"`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 24px auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; color: #0f172a;">
        <p style="font-size: 13px; color: #64748b; margin: 0 0 8px;">Worksuite Docs</p>
        <h2 style="font-size: 18px; margin: 0 0 12px;">"${docTitle}" was shared with you</h2>
        <p style="font-size: 14px; color: #334155; margin: 0 0 16px;">
          You have been invited as a <strong>${role}</strong>.
        </p>
        ${
          message
            ? `<div style="background: #f8fafc; border-left: 3px solid #2563eb; padding: 10px 14px; margin-bottom: 18px; font-size: 13px; color: #475569;">${message}</div>`
            : ""
        }
        <a href="${shareUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 10px 20px; border-radius: 999px;">
          Open Document
        </a>
      </div>
    `,
  });

  return { sent: true };
}

interface SendEventInviteParams {
  to: string[];
  title: string;
  date: string;
  timeRange: string;
  location?: string;
  meetUrl?: string;
  notes?: string;
}

export async function sendCalendarInviteEmail({
  to,
  title,
  date,
  timeRange,
  location,
  meetUrl,
  notes,
}: SendEventInviteParams): Promise<{ sent: boolean }> {
  const recipients = to.map((e) => e.trim()).filter(Boolean);
  if (recipients.length === 0) return { sent: false };

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    console.info(
      `[Worksuite Calendar Invite] To: ${recipients.join(", ")} | ${title} on ${date} (${timeRange}) ${meetUrl ? `| Meet: ${meetUrl}` : ""}`
    );
    return { sent: false };
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to: recipients.join(", "),
    subject: `Invitation: ${title} (${date})`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 540px; margin: 24px auto; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px; color: #0f172a;">
        <p style="font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #2563eb; margin: 0 0 8px;">Worksuite Calendar</p>
        <h2 style="font-size: 19px; margin: 0 0 12px;">${title}</h2>
        <p style="font-size: 14px; color: #334155; margin: 0 0 6px;"><strong>When:</strong> ${date} • ${timeRange}</p>
        ${location ? `<p style="font-size: 14px; color: #334155; margin: 0 0 6px;"><strong>Location:</strong> ${location}</p>` : ""}
        ${notes ? `<div style="background: #f8fafc; border-left: 3px solid #2563eb; padding: 10px 14px; margin: 14px 0; font-size: 13px; color: #475569;">${notes}</div>` : ""}
        ${
          meetUrl
            ? `<a href="${meetUrl}" style="display: inline-block; margin-top: 10px; background: #2563eb; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 10px 20px; border-radius: 999px;">Join with Worksuite Meet</a>`
            : ""
        }
      </div>
    `,
  });

  return { sent: true };
}

export async function sendAuthCodeEmail({
  to,
  name,
  code,
  purpose,
}: {
  to: string;
  name: string;
  code: string;
  purpose: "verify" | "reset";
}): Promise<{ sent: boolean }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  const heading =
    purpose === "verify" ? "Verify your Worksuite Account" : "Reset your Worksuite password";
  const bodyText =
    purpose === "verify"
      ? "Enter this 6-digit verification code to finish creating your Worksuite Account."
      : "Enter this 6-digit recovery code to choose a new password. If you didn't request this, ignore this email.";

  if (!host || !user || !pass) {
    console.info(`[Worksuite Auth ${purpose.toUpperCase()}] ${to} -> Code: ${code}`);
    return { sent: false };
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to,
    subject: `${code} is your Worksuite ${purpose === "verify" ? "verification" : "recovery"} code`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 24px auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px; color: #0f172a;">
        <p style="font-size: 12px; font-weight: 700; color: #2563eb; letter-spacing: 0.04em; margin: 0 0 10px;">WORKSUITE ACCOUNT</p>
        <h2 style="font-size: 20px; margin: 0 0 10px;">${heading}</h2>
        <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 20px;">Hi ${name}, ${bodyText}</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">
          ${code}
        </div>
        <p style="font-size: 12px; color: #94a3b8; margin: 18px 0 0;">This code expires in 10 minutes.</p>
      </div>
    `,
  });

  return { sent: true };
}
