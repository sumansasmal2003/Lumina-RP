import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { ChatMessageModel, ChatRoomModel } from "@/models/Chat";

function isRoomMember(
  room: { members: { userId?: string; email: string }[] },
  user: { id: string; email: string }
): boolean {
  const em = user.email.toLowerCase();
  return room.members.some(
    (m) => m.userId === user.id || m.email.toLowerCase() === em
  );
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const room = await ChatRoomModel.findById(id);
    if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
    if (!isRoomMember(room, user)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));

    // Star / Unstar for current user
    if (body.action === "toggle_star") {
      const starred = room.starredBy.includes(user.id);
      room.starredBy = starred
        ? room.starredBy.filter((uid: string) => uid !== user.id)
        : [...room.starredBy, user.id];
      await room.save();
      return NextResponse.json({ room: room.toObject() });
    }

    // Add member to Space
    if (body.action === "add_member" && room.type === "space") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });
      }
      if (!room.members.some((m) => m.email.toLowerCase() === email)) {
        room.members.push({
          userId: "",
          name: String(body.name || email.split("@")[0]).trim(),
          email,
          role: "member",
          joinedAt: new Date().toISOString(),
        });
        await room.save();
      }
      return NextResponse.json({ room: room.toObject() });
    }

    // Remove member from Space
    if (body.action === "remove_member" && room.type === "space") {
      const targetEmail = String(body.email || "").trim().toLowerCase();
      room.members = room.members.filter(
        (m) => m.email.toLowerCase() !== targetEmail
      );
      await room.save();
      return NextResponse.json({ room: room.toObject() });
    }

    // Rename or update Space description
    if (room.type === "space") {
      if (typeof body.name === "string" && body.name.trim()) {
        room.name = body.name.trim();
      }
      if (typeof body.description === "string") {
        room.description = body.description.trim();
      }
      await room.save();
    }

    return NextResponse.json({ room: room.toObject() });
  } catch (err) {
    console.error("[PATCH /api/chat/[id]]", err);
    return NextResponse.json({ error: "Failed to update room" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const room = await ChatRoomModel.findById(id);
    if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
    if (!isRoomMember(room, user)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Creator deletes Space/DM; other members leave cleanly
    if (String(room.createdBy) === user.id || room.members.length <= 1) {
      await Promise.all([
        ChatRoomModel.deleteOne({ _id: id }),
        ChatMessageModel.deleteMany({ roomId: id }),
      ]);
      return NextResponse.json({ deleted: true });
    }

    room.members = room.members.filter(
      (m) =>
        m.userId !== user.id &&
        m.email.toLowerCase() !== user.email.toLowerCase()
    );
    await room.save();
    return NextResponse.json({ left: true });
  } catch (err) {
    console.error("[DELETE /api/chat/[id]]", err);
    return NextResponse.json({ error: "Failed to delete or leave room" }, { status: 500 });
  }
}
