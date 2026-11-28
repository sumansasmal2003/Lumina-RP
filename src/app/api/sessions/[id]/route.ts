import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import CharacterModel from "@/models/Character";
import ChatSessionModel from "@/models/ChatSession";

function formatNow() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
    }

    await connectDB();
    const body = await req.json();

    const chatDoc = await ChatSessionModel.findOne({
      _id: id,
      userId: session.user.id,
    });

    if (!chatDoc) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (body.action === "reset") {
      const char = await CharacterModel.findById(chatDoc.characterId).lean();
      const greeting = char?.greeting || "Hello again.";
      chatDoc.messages = [
        {
          id: `msg-${Date.now()}`,
          role: "assistant",
          content: greeting,
          timestamp: formatNow(),
          swipes: [greeting],
          activeSwipeIndex: 0,
        },
      ];
    } else if (body.action === "editMessage") {
      const messageId = String(body.messageId || "");
      const newContent = String(body.content || "").trim();
      if (!messageId || !newContent) {
        return NextResponse.json(
          { error: "messageId and non-empty content are required." },
          { status: 400 }
        );
      }

      const target = chatDoc.messages.find((m) => m.id === messageId);
      if (!target) {
        return NextResponse.json(
          { error: "Message not found." },
          { status: 404 }
        );
      }

      target.content = newContent;
      if (target.role === "assistant") {
        const swipes =
          target.swipes && target.swipes.length > 0
            ? [...target.swipes]
            : [newContent];
        const idx = Math.min(target.activeSwipeIndex ?? 0, swipes.length - 1);
        swipes[idx] = newContent;
        target.swipes = swipes;
        target.activeSwipeIndex = idx;
      }
      chatDoc.markModified("messages");
    } else if (body.action === "switchSwipe") {
      const messageId = String(body.messageId || "");
      const swipeIndex = Number(body.swipeIndex);

      const target = chatDoc.messages.find((m) => m.id === messageId);
      if (!target || target.role !== "assistant") {
        return NextResponse.json(
          { error: "Assistant message not found." },
          { status: 404 }
        );
      }

      const swipes =
        target.swipes && target.swipes.length > 0
          ? target.swipes
          : [target.content];

      if (
        !Number.isInteger(swipeIndex) ||
        swipeIndex < 0 ||
        swipeIndex >= swipes.length
      ) {
        return NextResponse.json(
          { error: "Invalid swipeIndex." },
          { status: 400 }
        );
      }

      target.activeSwipeIndex = swipeIndex;
      target.content = swipes[swipeIndex];
      chatDoc.markModified("messages");
    } else {
      if (typeof body.memoryNotes === "string") {
        chatDoc.memoryNotes = body.memoryNotes;
      }
      if (body.userPersona) {
        chatDoc.userPersona = {
          name: String(body.userPersona.name || "Traveler").trim(),
          details: String(body.userPersona.details || "").trim(),
        };
      }
    }

    await chatDoc.save();

    return NextResponse.json({
      session: {
        id: String(chatDoc._id),
        characterId: String(chatDoc.characterId),
        messages: chatDoc.messages,
        updatedAt: chatDoc.updatedAt.getTime(),
        memoryNotes: chatDoc.memoryNotes,
        userPersona: chatDoc.userPersona,
      },
    });
  } catch (error) {
    console.error("[PATCH /api/sessions/[id]]", error);
    return NextResponse.json(
      { error: "Failed to update session." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
    }

    await connectDB();
    const deleted = await ChatSessionModel.findOneAndDelete({
      _id: id,
      userId: session.user.id,
    });

    if (!deleted) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[DELETE /api/sessions/[id]]", error);
    return NextResponse.json(
      { error: "Failed to delete session." },
      { status: 500 }
    );
  }
}
