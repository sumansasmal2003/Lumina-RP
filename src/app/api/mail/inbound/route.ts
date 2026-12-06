import crypto from "crypto";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { MailModel } from "@/models/Mail";
import { MailAttachment } from "@/types/workspace";

interface ResendWebhookEvent {
  type: string;
  created_at?: string;
  data?: {
    email_id?: string;
    from?: string;
    to?: string[];
    cc?: string[];
    bcc?: string[];
    subject?: string;
    message_id?: string;
    created_at?: string;
    attachments?: {
      id: string;
      filename: string;
      content_type?: string;
    }[];
  };
}

interface ResendReceivedEmail {
  id?: string;
  from?: string;
  to?: string[];
  cc?: string[];
  bcc?: string[];
  subject?: string;
  text?: string | null;
  html?: string | null;
  headers?: Record<string, string>;
  created_at?: string;
  attachments?: {
    id: string;
    filename: string;
    content_type?: string;
    download_url?: string;
  }[];
}

/** Verify Svix webhook signature (HMAC-SHA256 + 5-minute replay tolerance) over raw body. */
function verifyResendSignature(req: NextRequest, rawBody: string): boolean {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    // Allow unsigned testing only in local development if secret isn't configured yet
    return process.env.NODE_ENV !== "production";
  }

  const svixId = req.headers.get("svix-id") || req.headers.get("webhook-id");
  const svixTimestamp =
    req.headers.get("svix-timestamp") || req.headers.get("webhook-timestamp");
  const svixSignature =
    req.headers.get("svix-signature") || req.headers.get("webhook-signature");

  if (!svixId || !svixTimestamp || !svixSignature) return false;

  const tsNum = Number(svixTimestamp);
  if (!Number.isFinite(tsNum)) return false;

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) return false;

  const keyBase64 = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const keyBytes = Buffer.from(keyBase64, "base64");
  const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expected = crypto
    .createHmac("sha256", keyBytes)
    .update(signedContent)
    .digest("base64");

  const expectedBuf = Buffer.from(expected);
  const candidates = svixSignature.split(" ");

  for (const token of candidates) {
    const [version, sig] = token.split(",");
    if (version !== "v1" || !sig) continue;
    const sigBuf = Buffer.from(sig);
    if (
      sigBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return true;
    }
  }

  return false;
}

function parseFromHeader(rawFrom: string): { name: string; email: string } {
  const trimmed = rawFrom.trim();
  const angleMatch = trimmed.match(/^(?:"?([^"<]+)"?\s*)?<([^>]+)>$/);
  if (angleMatch) {
    const email = angleMatch[2].trim().toLowerCase();
    const name = angleMatch[1]?.trim() || email.split("@")[0];
    return { name, email };
  }
  const cleanEmail = trimmed.toLowerCase();
  return { name: cleanEmail.split("@")[0] || "External Sender", email: cleanEmail };
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function fetchResendReceivedEmail(
  emailId: string
): Promise<ResendReceivedEmail | null> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as ResendReceivedEmail;
  } catch {
    return null;
  }
}

async function fetchResendAttachments(emailId: string): Promise<MailAttachment[]> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return [];

  try {
    const res = await fetch(
      `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}/attachments`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return [];
    const json = await res.json();
    const list = Array.isArray(json?.data) ? json.data : [];
    return list.map(
      (att: { id?: string; filename?: string; download_url?: string }) => ({
        id: String(att.id || crypto.randomUUID()),
        kind: "link" as const,
        title: String(att.filename || "Attachment"),
        url: String(att.download_url || ""),
      })
    );
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();

    if (!verifyResendSignature(req, rawBody)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
    }

    const event = JSON.parse(rawBody) as ResendWebhookEvent;
    if (event.type !== "email.received" || !event.data?.email_id) {
      return NextResponse.json({ ignored: true });
    }

    await connectDB();

    const emailId = event.data.email_id;

    // Idempotency check so webhook retries never create duplicate messages
    const existing = await MailModel.exists({ externalId: emailId });
    if (existing) {
      return NextResponse.json({ duplicate: true });
    }

    // Fetch full body, headers & attachment download links from Resend Receiving API
    const [fullEmail, fetchedAttachments] = await Promise.all([
      fetchResendReceivedEmail(emailId),
      (event.data.attachments?.length ?? 0) > 0
        ? fetchResendAttachments(emailId)
        : Promise.resolve([]),
    ]);

    const rawFrom =
      fullEmail?.headers?.from ||
      fullEmail?.headers?.From ||
      fullEmail?.from ||
      event.data.from ||
      "unknown@external";
    const sender = parseFromHeader(rawFrom);

    const toAddresses = (fullEmail?.to || event.data.to || []).map((e) =>
      e.trim().toLowerCase()
    );
    const ccAddresses = (fullEmail?.cc || event.data.cc || []).map((e) =>
      e.trim().toLowerCase()
    );

    const subject =
      (fullEmail?.subject || event.data.subject || "(no subject)").trim();
    const plainBody =
      fullEmail?.text?.trim() ||
      (fullEmail?.html ? htmlToPlainText(fullEmail.html) : "") ||
      "(no content)";
    const snippet = plainBody.replace(/\s+/g, " ").trim().slice(0, 140);

    // Resolve destination Worksuite user(s) & threadId
    let resolvedThreadId = crypto.randomUUID();
    const targetOwnerEmails = new Set<string>();

    // Route 1: Reply to a Worksuite thread (`reply+<threadId>@<domain>`)
    for (const addr of [...toAddresses, ...ccAddresses]) {
      const replyMatch = addr.match(/^reply\+([^@]+)@/i);
      if (replyMatch?.[1]) {
        const candidateThreadId = replyMatch[1];
        const origSent = await MailModel.findOne({
          threadId: candidateThreadId,
          folder: "sent",
        })
          .select("ownerEmail threadId")
          .lean();

        if (origSent?.ownerEmail) {
          resolvedThreadId = origSent.threadId;
          targetOwnerEmails.add(origSent.ownerEmail.toLowerCase());
        }
      }
    }

    // Route 2: Match local username before `@` against registered Worksuite users
    if (targetOwnerEmails.size === 0 && mongoose.connection.db) {
      const usersCol = mongoose.connection.db.collection("users");
      for (const addr of [...toAddresses, ...ccAddresses]) {
        // Exact email match (custom domain) OR prefix match (e.g. suman@xyz.resend.app -> suman...@gmail.com)
        const localPart = addr.split("@")[0]?.split("+")[0] || "";
        const escapedLocal = localPart.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const matchedUser = await usersCol.findOne({
          $or: [
            { email: addr },
            ...(localPart.length >= 3
              ? [{ email: { $regex: `^${escapedLocal}@`, $options: "i" } }]
              : []),
          ],
        });
        if (matchedUser?.email) {
          targetOwnerEmails.add(String(matchedUser.email).toLowerCase());
        }
      }
    }

    // Route 3: Fallback to primary workspace owner email so no inbound mail is ever lost
    if (targetOwnerEmails.size === 0) {
      const fallback = (
        process.env.WORKSUITE_INBOUND_FALLBACK_EMAIL ||
        process.env.SMTP_USER ||
        process.env.EMAIL_USER ||
        ""
      )
        .trim()
        .toLowerCase();
      if (fallback) targetOwnerEmails.add(fallback);
    }

    if (targetOwnerEmails.size === 0) {
      return NextResponse.json(
        { error: "No matching Worksuite recipient configured" },
        { status: 200 }
      );
    }

    const sentAt = new Date(
      fullEmail?.created_at || event.data.created_at || Date.now()
    );

    const docs = Array.from(targetOwnerEmails).map((ownerEmail) => ({
      ownerEmail,
      threadId: resolvedThreadId,
      externalId: emailId,
      folder: "inbox" as const,
      fromName: sender.name,
      fromEmail: sender.email,
      to: toAddresses,
      cc: ccAddresses,
      bcc: [],
      subject,
      body: plainBody,
      snippet,
      attachments: fetchedAttachments,
      labels: ["External"],
      isRead: false,
      starred: false,
      deliveryStatus: "sent_smtp" as const,
      sentAt,
    }));

    await MailModel.insertMany(docs);

    return NextResponse.json({
      received: true,
      deliveredTo: docs.length,
      threadId: resolvedThreadId,
    });
  } catch (err) {
    console.error("[POST /api/mail/inbound]", err);
    return NextResponse.json({ error: "Inbound processing failed" }, { status: 500 });
  }
}
