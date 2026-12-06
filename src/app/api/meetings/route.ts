import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { MeetingModel } from "@/models/Meeting";
import { CalendarEventModel } from "@/models/Event";
import { WorkspaceDocument } from "@/models/Document";
import { getCurrentUser } from "@/lib/auth";

function generateMeetCode(): string {
  const seg = (len: number) =>
    Array.from({ length: len }, () =>
      "abcdefghjkmnpqrstuvwxyz"[Math.floor(Math.random() * 23)]
    ).join("");
  return `${seg(3)}-${seg(4)}-${seg(3)}`;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const docId = req.nextUrl.searchParams.get("docId");
    const includeEnded = req.nextUrl.searchParams.get("includeEnded") === "true";

    const filter: Record<string, unknown> = {
      $or: [{ ownerId: user.id }, { ownerId: "" }, { ownerId: { $exists: false } }],
    };
    if (docId) filter.docId = docId;
    if (!includeEnded) filter.status = { $ne: "ended" };

    const rawMeetings = await MeetingModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    // Attach document titles for meetings linked to a Worksuite Doc
    const docIds = Array.from(
      new Set(
        rawMeetings
          .map((m) => m.docId)
          .filter((id): id is string => Boolean(id && /^[0-9a-fA-F]{24}$/.test(id)))
      )
    );

    const docTitleMap = new Map<string, string>();
    if (docIds.length > 0) {
      const linkedDocs = await WorkspaceDocument.find({ _id: { $in: docIds } })
        .select("title")
        .lean();
      linkedDocs.forEach((d) => docTitleMap.set(String(d._id), d.title));
    }

    const meetings = rawMeetings.map((m) => ({
      ...m,
      attachedDocTitle: m.docId ? docTitleMap.get(String(m.docId)) : undefined,
    }));

    return NextResponse.json({ meetings });
  } catch (err) {
    console.error("[GET /api/meetings]", err);
    return NextResponse.json({ error: "Failed to load meetings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    await connectDB();
    const body = await req.json().catch(() => ({}));

    const code = generateMeetCode();
    const isScheduled = Boolean(body.scheduledDate);

    const access = body.access === "protected" ? "protected" : "public";
    const allowedEmails: string[] = Array.isArray(body.allowedEmails)
      ? Array.from(
          new Set(
            body.allowedEmails
              .map((e: string) => String(e).trim().toLowerCase())
              .filter((e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
          )
        )
      : [];

    const meeting = await MeetingModel.create({
      ownerId: user?.id || "",
      ownerEmail: user?.email || "",
      code,
      title: String(body.title || "").trim() || "Instant Meeting",
      docId: body.docId || undefined,
      hostName: body.hostName || user?.name || "Workspace Owner",
      status: isScheduled ? "scheduled" : "live",
      access,
      allowedEmails,
      scheduledDate: body.scheduledDate || "",
      scheduledTime: body.scheduledTime || "",
      messages: [
        {
          id: crypto.randomUUID(),
          sender: "System",
          text: isScheduled
            ? `Meeting scheduled for ${body.scheduledDate} at ${body.scheduledTime || "10:00 AM"}.`
            : "Meeting room is live. Share the code or link to invite teammates.",
          sentAt: new Date().toISOString(),
        },
      ],
    });

    let calendarEvent = null;
    if (isScheduled && user) {
      calendarEvent = await CalendarEventModel.create({
        ownerId: user.id,
        title: meeting.title,
        date: body.scheduledDate,
        time: body.scheduledTime || "10:00 AM",
        startTime: body.startTime || "10:00",
        endTime: body.endTime || "11:00",
        tag: "Meeting",
        meetCode: code,
        notes: `Worksuite Meet room: /meet/${code}`,
      });
    }

    return NextResponse.json({ meeting, calendarEvent }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/meetings]", err);
    return NextResponse.json({ error: "Failed to create meeting" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing meeting ID" }, { status: 400 });

    await MeetingModel.findOneAndDelete({
      _id: id,
      $or: [{ ownerId: user.id }, { ownerId: "" }, { ownerId: { $exists: false } }],
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("[DELETE /api/meetings]", err);
    return NextResponse.json({ error: "Failed to delete meeting" }, { status: 500 });
  }
}
