import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { WhiteboardModel } from "@/models/Whiteboard";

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
      "background",
      "elements",
      "starred",
      "folderId",
      "trashedAt",
    ];
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }

    const updated = await WhiteboardModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      updates,
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Whiteboard not found" }, { status: 404 });
    }
    return NextResponse.json({ board: updated });
  } catch (err) {
    console.error("[PATCH /api/whiteboards/[id]]", err);
    return NextResponse.json({ error: "Failed to save whiteboard" }, { status: 500 });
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

    const existing = await WhiteboardModel.findOne({ _id: id, ownerId: user.id }).lean();
    if (!existing) {
      return NextResponse.json({ error: "Whiteboard not found" }, { status: 404 });
    }

    if (permanent) {
      await WhiteboardModel.deleteOne({ _id: id, ownerId: user.id });
      return NextResponse.json({ deleted: true });
    }

    await WhiteboardModel.updateOne(
      { _id: id, ownerId: user.id },
      { trashedAt: new Date() }
    );
    return NextResponse.json({ trashed: true });
  } catch (err) {
    console.error("[DELETE /api/whiteboards/[id]]", err);
    return NextResponse.json({ error: "Failed to delete whiteboard" }, { status: 500 });
  }
}
