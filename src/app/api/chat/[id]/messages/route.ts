import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { ChatMessageModel, ChatRoomModel } from "@/models/Chat";

async function verifyRoomAccess(roomId: string, user: { id: string; email: string; name: string }) {
  const room = await ChatRoomModel.findById(roomId);
  if (!room) return null;
  const email = user.email.toLowerCase();
  const member = room.members.find(
    (m) => m.userId === user.id || m.email.toLowerCase() === email
  );
  if (!member) return null;

  // Bind real userId & display name on first visit if invited by email
  if (!member.userId) {
    member.userId = user.id;
    member.name = user.name;
    room.markModified("members");
  }
  return room;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id: roomId } = await context.params;
    const room = await verifyRoomAccess(roomId, user);
    if (!room) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const parentId = req.nextUrl.searchParams.get("parentId");

    // Mark main stream as read for this user
    if (!parentId) {
      const readMap = (room.lastReadBy as Record<string, string>) || {};
      readMap[user.id] = new Date().toISOString();
      room.lastReadBy = readMap;
      room.markModified("lastReadBy");
      await room.save();
    }

    const messages = await ChatMessageModel.find({
      roomId,
      parentId: parentId || null,
    })
      .sort({ createdAt: 1 })
      .limit(150)
      .lean();

    return NextResponse.json({ messages });
  } catch (err) {
    console.error("[GET /api/chat/[id]/messages]", err);
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id: roomId } = await context.params;
    const room = await verifyRoomAccess(roomId, user);
    if (!room) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const text = String(body.text || "").trim();
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const meetCard = body.meetCard?.code ? body.meetCard : null;
    const parentId = body.parentId ? String(body.parentId) : null;

    if (!text && attachments.length === 0 && !meetCard) {
      return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
    }

    const created = await ChatMessageModel.create({
      roomId,
      parentId,
      senderId: user.id,
      senderName: user.name,
      senderEmail: user.email.toLowerCase(),
      text,
      attachments,
      meetCard,
      reactions: [],
      replyCount: 0,
      pinned: false,
    });

    if (parentId) {
      await ChatMessageModel.updateOne(
        { _id: parentId, roomId },
        { $inc: { replyCount: 1 } }
      );
    } else {
      const preview =
        text ||
        (meetCard
          ? `Started video call: ${meetCard.title}`
          : `Shared ${attachments[0]?.title || "a file"}`);

      room.lastMessageText = preview.slice(0, 140);
      room.lastMessageSender = user.name;
      room.lastMessageAt = new Date();
      const readMap = (room.lastReadBy as Record<string, string>) || {};
      readMap[user.id] = new Date().toISOString();
      room.lastReadBy = readMap;
      room.markModified("lastReadBy");
      await room.save();
    }

    return NextResponse.json({ message: created.toObject() }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/chat/[id]/messages]", err);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id: roomId } = await context.params;
    const room = await verifyRoomAccess(roomId, user);
    if (!room) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const messageId = String(body.messageId || "");
    const msg = await ChatMessageModel.findOne({ _id: messageId, roomId });
    if (!msg) return NextResponse.json({ error: "Message not found" }, { status: 404 });

    if (body.action === "react" && body.emoji) {
      const emoji = String(body.emoji);
      const existing = msg.reactions.find((r) => r.emoji === emoji);
      if (existing) {
        if (existing.userIds.includes(user.id)) {
          existing.userIds = existing.userIds.filter((uid: string) => uid !== user.id);
        } else {
          existing.userIds.push(user.id);
        }
        msg.reactions = msg.reactions.filter((r) => r.userIds.length > 0);
      } else {
        msg.reactions.push({ emoji, userIds: [user.id] });
      }
      msg.markModified("reactions");
    } else if (body.action === "pin") {
      msg.pinned = !msg.pinned;
    } else if (body.action === "edit") {
      if (msg.senderId !== user.id) {
        return NextResponse.json({ error: "Can only edit your own message" }, { status: 403 });
      }
      const nextText = String(body.text || "").trim();
      if (!nextText) return NextResponse.json({ error: "Empty text" }, { status: 400 });
      msg.text = nextText;
      msg.editedAt = new Date();
    }

    await msg.save();
    return NextResponse.json({ message: msg.toObject() });
  } catch (err) {
    console.error("[PATCH /api/chat/[id]/messages]", err);
    return NextResponse.json({ error: "Failed to update message" }, { status: 500 });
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
    const { id: roomId } = await context.params;
    const messageId = req.nextUrl.searchParams.get("messageId") || "";

    const msg = await ChatMessageModel.findOne({ _id: messageId, roomId });
    if (!msg) return NextResponse.json({ error: "Message not found" }, { status: 404 });
    if (msg.senderId !== user.id) {
      return NextResponse.json({ error: "Can only delete your own message" }, { status: 403 });
    }

    const parentId = msg.parentId;
    await ChatMessageModel.deleteOne({ _id: messageId });
    await ChatMessageModel.deleteMany({ parentId: messageId });

    if (parentId) {
      await ChatMessageModel.updateOne(
        { _id: parentId },
        { $inc: { replyCount: -1 } }
      );
    }

    return NextResponse.json({ deletedId: messageId });
  } catch (err) {
    console.error("[DELETE /api/chat/[id]/messages]", err);
    return NextResponse.json({ error: "Failed to delete message" }, { status: 500 });
  }
}
