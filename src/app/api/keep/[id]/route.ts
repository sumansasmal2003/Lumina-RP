import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { KeepNoteModel } from "@/models/KeepNote";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));

    const allowed = [
      "title",
      "content",
      "isChecklist",
      "checklist",
      "color",
      "pinned",
      "archived",
      "labels",
      "reminderAt",
      "imageUrl",
      "trashedAt",
    ];
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }

    // Archiving or trashing automatically unpins the note
    if (updates.archived === true || updates.trashedAt) {
      updates.pinned = false;
    }

    const updated = await KeepNoteModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      updates,
      { new: true }
    ).lean();

    if (!updated) return NextResponse.json({ error: "Note not found" }, { status: 404 });
    return NextResponse.json({ note: updated });
  } catch (err) {
    console.error("[PATCH /api/keep/[id]]", err);
    return NextResponse.json({ error: "Failed to update note" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const permanent = req.nextUrl.searchParams.get("permanent") === "true";

    if (id === "empty-trash") {
      await KeepNoteModel.deleteMany({
        ownerId: user.id,
        trashedAt: { $ne: null },
      });
      return NextResponse.json({ emptied: true });
    }

    const existing = await KeepNoteModel.findOne({ _id: id, ownerId: user.id }).lean();
    if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });

    if (permanent) {
      await KeepNoteModel.deleteOne({ _id: id, ownerId: user.id });
      return NextResponse.json({ deleted: true, permanent: true });
    }

    const now = new Date();
    const updated = await KeepNoteModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      { trashedAt: now, pinned: false },
      { new: true }
    ).lean();

    return NextResponse.json({ note: updated });
  } catch (err) {
    console.error("[DELETE /api/keep/[id]]", err);
    return NextResponse.json({ error: "Failed to delete note" }, { status: 500 });
  }
}
