import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { PresentationModel } from "@/models/Presentation";
import { getCurrentUser } from "@/lib/auth";
import { sendShareInviteEmail } from "@/lib/mailer";

async function ensureSlideToken(deckId: string, ownerId: string) {
  const deck = await PresentationModel.findById(deckId);
  if (!deck) return { error: "Presentation not found", status: 404 as const };
  if (String(deck.ownerId) !== ownerId) {
    return { error: "Only the owner can manage sharing", status: 403 as const };
  }

  if (!deck.sharing?.shareToken) {
    deck.sharing = {
      access: deck.sharing?.access || "restricted",
      defaultRole: deck.sharing?.defaultRole || "viewer",
      shareToken: crypto.randomBytes(10).toString("hex"),
      collaborators: deck.sharing?.collaborators || [],
    };
    await deck.save();
  }
  return { deck };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const { id } = await context.params;
  const res = await ensureSlideToken(id, user.id);
  if ("error" in res) return NextResponse.json({ error: res.error }, { status: res.status });
  return NextResponse.json({ sharing: res.deck.sharing });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const { id } = await context.params;
  const res = await ensureSlideToken(id, user.id);
  if ("error" in res) return NextResponse.json({ error: res.error }, { status: res.status });

  const body = await req.json();
  const { deck } = res;
  if (body.access) deck.sharing.access = body.access;
  if (body.defaultRole) deck.sharing.defaultRole = body.defaultRole;
  if (body.updateCollaborator) {
    const { email, role } = body.updateCollaborator;
    deck.sharing.collaborators = deck.sharing.collaborators.map(
      (c: { email: string; role: string; invitedAt: string }) =>
        c.email === email.toLowerCase() ? { ...c, role } : c
    );
  }
  if (body.removeEmail) {
    deck.sharing.collaborators = deck.sharing.collaborators.filter(
      (c: { email: string }) => c.email !== body.removeEmail.toLowerCase()
    );
  }
  if (body.regenerateToken) {
    deck.sharing.shareToken = crypto.randomBytes(10).toString("hex");
  }

  deck.markModified("sharing");
  await deck.save();
  return NextResponse.json({ sharing: deck.sharing });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const { id } = await context.params;
  const res = await ensureSlideToken(id, user.id);
  if ("error" in res) return NextResponse.json({ error: res.error }, { status: res.status });

  const { email, role = "viewer", message = "", notify = true } = await req.json();
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  const { deck } = res;
  const exists = deck.sharing.collaborators.some(
    (c: { email: string }) => c.email === cleanEmail
  );
  if (exists) {
    deck.sharing.collaborators = deck.sharing.collaborators.map(
      (c: { email: string; role: string; invitedAt: string }) =>
        c.email === cleanEmail ? { ...c, role } : c
    );
  } else {
    deck.sharing.collaborators.unshift({
      email: cleanEmail,
      role,
      invitedAt: new Date().toISOString(),
    });
  }

  deck.markModified("sharing");
  await deck.save();

  const origin =
    process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";
  const shareUrl = `${origin}/share/slide/${deck.sharing.shareToken}`;

  let emailResult = { sent: false };
  if (notify) {
    emailResult = await sendShareInviteEmail({
      to: cleanEmail,
      docTitle: deck.title,
      role,
      shareUrl,
      message,
    });
  }

  return NextResponse.json({ sharing: deck.sharing, emailSent: emailResult.sent, shareUrl });
}
