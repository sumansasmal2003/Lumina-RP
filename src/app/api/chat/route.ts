import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { ChatMessageModel, ChatRoomModel } from "@/models/Chat";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const email = user.email.toLowerCase();

    const rawRooms = await ChatRoomModel.find({
      $or: [{ "members.userId": user.id }, { "members.email": email }],
    })
      .sort({ lastMessageAt: -1 })
      .lean();

    const roomsWithUnread = await Promise.all(
      rawRooms.map(async (room) => {
        const lastReadIso =
          (room.lastReadBy as Record<string, string> | undefined)?.[user.id] ||
          (room.lastReadBy as Record<string, string> | undefined)?.[email];

        const unreadFilter: Record<string, unknown> = {
          roomId: String(room._id),
          parentId: null,
          senderId: { $ne: user.id },
        };
        if (lastReadIso) {
          unreadFilter.createdAt = { $gt: new Date(lastReadIso) };
        }

        const unreadCount = await ChatMessageModel.countDocuments(unreadFilter);
        return { ...room, unreadCount };
      })
    );

    return NextResponse.json({ rooms: roomsWithUnread });
  } catch (err) {
    console.error("[GET /api/chat]", err);
    return NextResponse.json({ error: "Failed to load chat rooms" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));
    const myEmail = user.email.toLowerCase();
    const nowIso = new Date().toISOString();

    // 1. Direct Message (idempotent — returns existing DM if already started)
    if (body.type === "dm") {
      const targetEmail = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
      }
      if (targetEmail === myEmail) {
        return NextResponse.json(
          { error: "Enter another person's email to start a DM" },
          { status: 400 }
        );
      }

      const dmKey = [myEmail, targetEmail].sort().join("::");
      const existing = await ChatRoomModel.findOne({ type: "dm", dmKey }).lean();
      if (existing) {
        return NextResponse.json({ room: { ...existing, unreadCount: 0 } });
      }

      const targetName =
        String(body.name || "").trim() || targetEmail.split("@")[0];

      const created = await ChatRoomModel.create({
        type: "dm",
        dmKey,
        name: targetName,
        description: "",
        avatarColor: "#2563EB",
        createdBy: user.id,
        members: [
          {
            userId: user.id,
            name: user.name,
            email: myEmail,
            role: "admin",
            joinedAt: nowIso,
          },
          {
            userId: "",
            name: targetName,
            email: targetEmail,
            role: "member",
            joinedAt: nowIso,
          },
        ],
        lastReadBy: { [user.id]: nowIso },
        lastMessageText: "Direct message started",
        lastMessageSender: "System",
        lastMessageAt: new Date(),
      });

      return NextResponse.json(
        { room: { ...created.toObject(), unreadCount: 0 } },
        { status: 201 }
      );
    }

    // 2. Team Space
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Space name is required" }, { status: 400 });
    }

    const inviteEmails: string[] = Array.isArray(body.memberEmails)
      ? Array.from(
          new Set(
            body.memberEmails
              .map((e: string) => String(e).trim().toLowerCase())
              .filter(
                (e: string) =>
                  e !== myEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
              )
          )
        )
      : [];

    const members = [
      {
        userId: user.id,
        name: user.name,
        email: myEmail,
        role: "admin" as const,
        joinedAt: nowIso,
      },
      ...inviteEmails.map((em) => ({
        userId: "",
        name: em.split("@")[0],
        email: em,
        role: "member" as const,
        joinedAt: nowIso,
      })),
    ];

    const created = await ChatRoomModel.create({
      type: "space",
      dmKey: null,
      name,
      description: String(body.description || "").trim(),
      avatarColor: String(body.avatarColor || "#2563EB"),
      createdBy: user.id,
      members,
      lastReadBy: { [user.id]: nowIso },
      lastMessageText: `${user.name} created this space`,
      lastMessageSender: "System",
      lastMessageAt: new Date(),
    });

    return NextResponse.json(
      { room: { ...created.toObject(), unreadCount: 0 } },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/chat]", err);
    return NextResponse.json({ error: "Failed to create conversation" }, { status: 500 });
  }
}
