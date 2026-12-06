import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { evaluateMeetAccess, findOrProvisionMeeting } from "@/lib/meetAccess";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    await connectDB();
    const { code } = await context.params;
    const [meeting, user] = await Promise.all([
      findOrProvisionMeeting(code),
      getCurrentUser(),
    ]);

    const accessCheck = evaluateMeetAccess(meeting, user);
    if (!accessCheck.allowed) {
      return NextResponse.json(
        {
          error:
            accessCheck.reason === "not_found"
              ? "Meeting not found"
              : accessCheck.reason === "auth_required"
              ? "Sign in required to join this protected meeting"
              : "Your email is not invited to this protected meeting",
          reason: accessCheck.reason,
          meetingTitle: accessCheck.meetingTitle,
          currentEmail: accessCheck.currentEmail,
        },
        { status: accessCheck.status }
      );
    }

    return NextResponse.json({
      meeting: accessCheck.meeting.toObject(),
      isHost: accessCheck.isHost,
      role: accessCheck.role,
      currentUser: user
        ? { id: user.id, name: user.name, email: user.email }
        : null,
    });
  } catch (err) {
    console.error("[GET /api/meetings/[code]]", err);
    return NextResponse.json({ error: "Failed to load meeting" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    await connectDB();
    const { code } = await context.params;
    const [meeting, user] = await Promise.all([
      findOrProvisionMeeting(code),
      getCurrentUser(),
    ]);

    const accessCheck = evaluateMeetAccess(meeting, user);
    if (!accessCheck.allowed) {
      return NextResponse.json({ error: "Access denied" }, { status: accessCheck.status });
    }

    const body = await req.json().catch(() => ({}));
    const doc = accessCheck.meeting;

    // Any admitted participant can post chat messages
    if (body.message?.text) {
      doc.messages.push({
        id: crypto.randomUUID(),
        sender: String(body.message.sender || user?.name || "Guest").trim(),
        text: String(body.message.text).trim(),
        sentAt: new Date().toISOString(),
      });
    }

    // Host-only access & room controls
    if (accessCheck.isHost) {
      if (body.access === "public" || body.access === "protected") {
        doc.access = body.access;
      }
      if (Array.isArray(body.allowedEmails)) {
        doc.allowedEmails = Array.from(
          new Set(
            body.allowedEmails
              .map((e: string) => String(e).trim().toLowerCase())
              .filter((e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
          )
        );
      }
      if (body.addEmail) {
        const clean = String(body.addEmail).trim().toLowerCase();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) && !doc.allowedEmails.includes(clean)) {
          doc.allowedEmails.push(clean);
        }
      }
      if (body.removeEmail) {
        const clean = String(body.removeEmail).trim().toLowerCase();
        doc.allowedEmails = doc.allowedEmails.filter((e) => e !== clean);
      }
      if (body.status === "live" || body.status === "ended") {
        doc.status = body.status;
      }
    }

    await doc.save();
    return NextResponse.json({ meeting: doc.toObject(), isHost: accessCheck.isHost });
  } catch (err) {
    console.error("[PATCH /api/meetings/[code]]", err);
    return NextResponse.json({ error: "Failed to update meeting" }, { status: 500 });
  }
}
