import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import CharacterModel from "@/models/Character";
import ChatSessionModel from "@/models/ChatSession";
import { ChatSession } from "@/types/roleplay";

function formatNow() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function serializeSession(doc: Record<string, unknown>): ChatSession {
  const persona = (doc.userPersona as { name?: string; details?: string }) || {};
  return {
    id: String(doc._id),
    characterId: String(doc.characterId),
    messages: Array.isArray(doc.messages)
      ? (doc.messages as ChatSession["messages"])
      : [],
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt as string).getTime() : Date.now(),
    memoryNotes: String(doc.memoryNotes ?? ""),
    userPersona: {
      name: persona.name || "Traveler",
      details: persona.details || "",
    },
  };
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ sessions: [] });
    }

    await connectDB();
    const docs = await ChatSessionModel.find({ userId: session.user.id })
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({
      sessions: docs.map((d) => serializeSession(d as unknown as Record<string, unknown>)),
    });
  } catch (error) {
    console.error("[GET /api/sessions]", error);
    return NextResponse.json(
      { error: "Failed to load chat sessions." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Please sign in with Google to start chatting." },
        { status: 401 }
      );
    }

    const { characterId } = await req.json();
    if (!characterId || !mongoose.Types.ObjectId.isValid(characterId)) {
      return NextResponse.json(
        { error: "Valid characterId is required." },
        { status: 400 }
      );
    }

    await connectDB();

    const existing = await ChatSessionModel.findOne({
      userId: session.user.id,
      characterId,
    }).lean();

    if (existing) {
      return NextResponse.json({
        session: serializeSession(existing as unknown as Record<string, unknown>),
      });
    }

    const character = await CharacterModel.findById(characterId);
    if (!character) {
      return NextResponse.json(
        { error: "Character not found." },
        { status: 404 }
      );
    }

    const created = await ChatSessionModel.create({
      userId: session.user.id,
      characterId: character._id,
      memoryNotes: "",
      userPersona: {
        name: session.user.name?.split(" ")[0] || "Traveler",
        details: "",
      },
      messages: [
        {
          id: `msg-${Date.now()}`,
          role: "assistant",
          content: character.greeting,
          timestamp: formatNow(),
        },
      ],
    });

    await CharacterModel.updateOne(
      { _id: character._id },
      { $inc: { chatsCount: 1 } }
    );

    return NextResponse.json(
      { session: serializeSession(created.toObject() as unknown as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/sessions]", error);
    return NextResponse.json(
      { error: "Failed to create chat session." },
      { status: 500 }
    );
  }
}
