import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { WhiteboardModel } from "@/models/Whiteboard";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const boards = await WhiteboardModel.find({
      ownerId: user.id,
      trashedAt: null,
    })
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({ boards });
  } catch (err) {
    console.error("[GET /api/whiteboards]", err);
    return NextResponse.json({ error: "Failed to load whiteboards" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));

    const created = await WhiteboardModel.create({
      ownerId: user.id,
      title: String(body.title || "Untitled Whiteboard").trim(),
      background: ["dots", "grid", "blank"].includes(body.background)
        ? body.background
        : "dots",
      elements: Array.isArray(body.elements) ? body.elements : [],
      starred: Boolean(body.starred),
      folderId: body.folderId || null,
      trashedAt: null,
    });

    return NextResponse.json({ board: created.toObject() }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/whiteboards]", err);
    return NextResponse.json({ error: "Failed to create whiteboard" }, { status: 500 });
  }
}
