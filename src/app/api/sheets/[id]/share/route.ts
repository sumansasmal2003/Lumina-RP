import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Spreadsheet } from "@/models/Spreadsheet";
import { sendShareInviteEmail } from "@/lib/mailer";

async function ensureSheetToken(sheetId: string) {
  const sheet = await Spreadsheet.findById(sheetId);
  if (!sheet) return null;

  if (!sheet.sharing?.shareToken) {
    sheet.sharing = {
      access: sheet.sharing?.access || "restricted",
      defaultRole: sheet.sharing?.defaultRole || "viewer",
      shareToken: crypto.randomBytes(10).toString("hex"),
      collaborators: sheet.sharing?.collaborators || [],
    };
    await sheet.save();
  }
  return sheet;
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
    const sheet = await ensureSheetToken(id);
    if (!sheet) return NextResponse.json({ error: "Sheet not found" }, { status: 404 });
    return NextResponse.json({ sharing: sheet.sharing });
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
    const sheet = await ensureSheetToken(id);
    if (!sheet) return NextResponse.json({ error: "Sheet not found" }, { status: 404 });

    if (body.access) sheet.sharing.access = body.access;
    if (body.defaultRole) sheet.sharing.defaultRole = body.defaultRole;

    if (body.updateCollaborator) {
      const { email, role } = body.updateCollaborator;
      sheet.sharing.collaborators = sheet.sharing.collaborators.map(
        (c: { email: string; role: string; invitedAt: string }) =>
          c.email === email.toLowerCase() ? { ...c, role } : c
      );
    }

    if (body.removeEmail) {
      sheet.sharing.collaborators = sheet.sharing.collaborators.filter(
        (c: { email: string }) => c.email !== body.removeEmail.toLowerCase()
      );
    }

    if (body.regenerateToken) {
      sheet.sharing.shareToken = crypto.randomBytes(10).toString("hex");
    }

    sheet.markModified("sharing");
    await sheet.save();
    return NextResponse.json({ sharing: sheet.sharing });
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

    const sheet = await ensureSheetToken(id);
    if (!sheet) return NextResponse.json({ error: "Sheet not found" }, { status: 404 });

    const exists = sheet.sharing.collaborators.some(
      (c: { email: string }) => c.email === cleanEmail
    );
    if (exists) {
      sheet.sharing.collaborators = sheet.sharing.collaborators.map(
        (c: { email: string; role: string; invitedAt: string }) =>
          c.email === cleanEmail ? { ...c, role } : c
      );
    } else {
      sheet.sharing.collaborators.unshift({
        email: cleanEmail,
        role,
        invitedAt: new Date().toISOString(),
      });
    }

    sheet.markModified("sharing");
    await sheet.save();

    const origin =
      process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";
    const shareUrl = `${origin}/share/sheet/${sheet.sharing.shareToken}`;

    let emailResult: { sent: boolean } = { sent: false };
    if (notify) {
      emailResult = await sendShareInviteEmail({
        to: cleanEmail,
        docTitle: sheet.title,
        role,
        shareUrl,
        message,
      });
    }

    return NextResponse.json({
      sharing: sheet.sharing,
      emailSent: emailResult.sent,
      shareUrl,
    });
  } catch {
    return NextResponse.json({ error: "Failed to invite collaborator" }, { status: 500 });
  }
}
