import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { KeepNoteModel } from "@/models/KeepNote";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const notes = await KeepNoteModel.find({ ownerId: user.id })
      .sort({ pinned: -1, updatedAt: -1 })
      .lean();

    return NextResponse.json({ notes });
  } catch (err) {
    console.error("[GET /api/keep]", err);
    return NextResponse.json({ error: "Failed to load notes" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));

    const checklist = Array.isArray(body.checklist)
      ? body.checklist
          .map((item: { id?: string; text?: string; checked?: boolean }) => ({
            id: String(item.id || crypto.randomUUID()),
            text: String(item.text || "").trim(),
            checked: Boolean(item.checked),
          }))
          .filter((item: { text: string }) => item.text.length > 0)
      : [];

    const labels = Array.isArray(body.labels)
      ? Array.from(
          new Set(
            body.labels
              .map((l: string) => String(l).trim())
              .filter(Boolean)
          )
        )
      : [];

    const created = await KeepNoteModel.create({
      ownerId: user.id,
      title: String(body.title || "").trim(),
      content: String(body.content || ""),
      isChecklist: Boolean(body.isChecklist),
      checklist,
      color: String(body.color || "#FFFFFF"),
      pinned: Boolean(body.pinned),
      archived: Boolean(body.archived),
      labels,
      reminderAt: body.reminderAt ? new Date(body.reminderAt) : null,
      imageUrl: String(body.imageUrl || ""),
      trashedAt: null,
    });

    return NextResponse.json({ note: created.toObject() }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/keep]", err);
    return NextResponse.json({ error: "Failed to create note" }, { status: 500 });
  }
}
