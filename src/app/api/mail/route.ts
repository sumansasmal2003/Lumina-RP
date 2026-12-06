import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { MailModel } from "@/models/Mail";
import { sendOutboundEmail } from "@/lib/worksuiteMailer";

function normalizeEmails(input: unknown): string[] {
  const list = Array.isArray(input)
    ? input
    : typeof input === "string"
    ? input.split(/[,;\s]+/)
    : [];
  return Array.from(
    new Set(
      list
        .map((e) => String(e).trim().toLowerCase())
        .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    )
  );
}

function makeSnippet(body: string): string {
  return body.replace(/\s+/g, " ").trim().slice(0, 140);
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const ownerEmail = user.email.toLowerCase();

    // Wake up any snoozed emails whose snooze timer has elapsed
    await MailModel.updateMany(
      {
        ownerEmail,
        folder: "snoozed",
        snoozedUntil: { $lte: new Date() },
      },
      {
        $set: { folder: "inbox", isRead: false, snoozedUntil: null },
      }
    );

    const emails = await MailModel.find({ ownerEmail })
      .sort({ sentAt: -1 })
      .limit(300)
      .lean();

    return NextResponse.json({ emails });
  } catch (err) {
    console.error("[GET /api/mail]", err);
    return NextResponse.json({ error: "Failed to load mailbox" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));
    const ownerEmail = user.email.toLowerCase();

    const to = normalizeEmails(body.to);
    const cc = normalizeEmails(body.cc);
    const bcc = normalizeEmails(body.bcc);
    const subject = String(body.subject || "").trim() || "(no subject)";
    const textBody = String(body.body || "");
    const snippet = makeSnippet(textBody);
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const threadId = String(body.threadId || crypto.randomUUID());
    const draftId = body.draftId ? String(body.draftId) : null;
    const isDraft = Boolean(body.isDraft);

    // 1. Save or update Draft
    if (isDraft) {
      if (draftId) {
        const updated = await MailModel.findOneAndUpdate(
          { _id: draftId, ownerEmail, folder: "drafts" },
          {
            to,
            cc,
            bcc,
            subject,
            body: textBody,
            snippet,
            attachments,
            sentAt: new Date(),
          },
          { new: true }
        ).lean();
        if (updated) return NextResponse.json({ email: updated });
      }

      const draft = await MailModel.create({
        ownerEmail,
        threadId,
        folder: "drafts",
        fromName: user.name,
        fromEmail: ownerEmail,
        to,
        cc,
        bcc,
        subject,
        body: textBody,
        snippet,
        attachments,
        labels: [],
        isRead: true,
        starred: false,
        deliveryStatus: "draft",
        sentAt: new Date(),
      });

      return NextResponse.json({ email: draft.toObject() }, { status: 201 });
    }

    // 2. Send Email (Internal Worksuite delivery + Outbound Nodemailer SMTP)
    if (to.length === 0) {
      return NextResponse.json(
        { error: "Add at least one valid recipient email address" },
        { status: 400 }
      );
    }

    const sentAt = new Date();
    const smtpSent = await sendOutboundEmail({
      fromName: user.name,
      fromEmail: ownerEmail,
      threadId,
      to,
      cc,
      bcc,
      subject,
      body: textBody,
      attachments,
    });

    const deliveryStatus = smtpSent ? "sent_smtp" : "internal";

    // Remove the draft copy if sending an existing draft
    if (draftId) {
      await MailModel.deleteOne({ _id: draftId, ownerEmail, folder: "drafts" });
    }

    // Sender's Sent copy
    const sentDoc = await MailModel.create({
      ownerEmail,
      threadId,
      folder: "sent",
      fromName: user.name,
      fromEmail: ownerEmail,
      to,
      cc,
      bcc,
      subject,
      body: textBody,
      snippet,
      attachments,
      labels: [],
      isRead: true,
      starred: false,
      deliveryStatus,
      sentAt,
    });

    // Deliver inbox copy to every recipient (including self if CC/To includes self)
    const allRecipients = Array.from(new Set([...to, ...cc, ...bcc]));
    if (allRecipients.length > 0) {
      await MailModel.insertMany(
        allRecipients.map((recipientEmail) => ({
          ownerEmail: recipientEmail,
          threadId,
          folder: "inbox",
          fromName: user.name,
          fromEmail: ownerEmail,
          to,
          cc,
          bcc: recipientEmail === ownerEmail ? bcc : [],
          subject,
          body: textBody,
          snippet,
          attachments,
          labels: [],
          isRead: false,
          starred: false,
          deliveryStatus,
          sentAt,
        }))
      );
    }

    return NextResponse.json(
      {
        email: sentDoc.toObject(),
        smtpSent,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/mail]", err);
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
  }
}
