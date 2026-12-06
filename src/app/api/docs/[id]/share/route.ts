import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { WorkspaceDocument } from "@/models/Document";
import { sendShareInviteEmail } from "@/lib/mailer";

async function ensureShareToken(docId: string) {
  const doc = await WorkspaceDocument.findById(docId);
  if (!doc) return null;

  if (!doc.sharing?.shareToken) {
    doc.sharing = {
      access: doc.sharing?.access || "restricted",
      defaultRole: doc.sharing?.defaultRole || "viewer",
      shareToken: crypto.randomBytes(10).toString("hex"),
      collaborators: doc.sharing?.collaborators || [],
    };
    await doc.save();
  }
  return doc;
}

const user = await getCurrentUser();
if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
if (String(doc.ownerId) !== user.id) {
  return NextResponse.json({ error: "Only the owner can manage sharing" }, { status: 403 });
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await context.params;
    const doc = await ensureShareToken(id);
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    return NextResponse.json({ sharing: doc.sharing });
  } catch {
    return NextResponse.json({ error: "Failed to load sharing settings" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await context.params;
    const body = await req.json();
    const doc = await ensureShareToken(id);
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    if (body.access) doc.sharing.access = body.access;
    if (body.defaultRole) doc.sharing.defaultRole = body.defaultRole;

    if (body.updateCollaborator) {
      const { email, role } = body.updateCollaborator;
      doc.sharing.collaborators = doc.sharing.collaborators.map((c: { email: string; role: string; invitedAt: string }) =>
        c.email === email.toLowerCase() ? { ...c, role } : c
      );
    }

    if (body.removeEmail) {
      doc.sharing.collaborators = doc.sharing.collaborators.filter(
        (c: { email: string }) => c.email !== body.removeEmail.toLowerCase()
      );
    }

    if (body.regenerateToken) {
      doc.sharing.shareToken = crypto.randomBytes(10).toString("hex");
    }

    doc.markModified("sharing");
    await doc.save();
    return NextResponse.json({ sharing: doc.sharing });
  } catch {
    return NextResponse.json({ error: "Failed to update sharing settings" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await context.params;
    const { email, role = "viewer", message = "", notify = true } = await req.json();

    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }

    const doc = await ensureShareToken(id);
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const exists = doc.sharing.collaborators.some(
      (c: { email: string }) => c.email === cleanEmail
    );
    if (exists) {
      doc.sharing.collaborators = doc.sharing.collaborators.map(
        (c: { email: string; role: string; invitedAt: string }) =>
          c.email === cleanEmail ? { ...c, role } : c
      );
    } else {
      doc.sharing.collaborators.unshift({
        email: cleanEmail,
        role,
        invitedAt: new Date().toISOString(),
      });
    }

    doc.markModified("sharing");
    await doc.save();

    const origin =
      process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";
    const shareUrl = `${origin}/share/doc/${doc.sharing.shareToken}`;

    let emailResult: { sent: boolean; reason?: string } = { sent: false };
    if (notify) {
      emailResult = await sendShareInviteEmail({
        to: cleanEmail,
        docTitle: doc.title,
        role,
        shareUrl,
        message,
      });
    }

    return NextResponse.json({
      sharing: doc.sharing,
      emailSent: emailResult.sent,
      shareUrl,
    });
  } catch {
    return NextResponse.json({ error: "Failed to invite collaborator" }, { status: 500 });
  }
}
