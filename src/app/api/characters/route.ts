import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import CharacterModel from "@/models/Character";
import {
  ensureStarterCharactersSeeded,
  serializeCharacter,
} from "@/lib/seed-characters";

export async function GET() {
  try {
    await connectDB();
    await ensureStarterCharactersSeeded();

    const session = await getServerSession(authOptions);

    const filter = session?.user?.id
      ? { $or: [{ isPublic: true }, { creatorId: session.user.id }] }
      : { isPublic: true };

    const docs = await CharacterModel.find(filter)
      .sort({ isCustom: -1, createdAt: -1 })
      .lean();

    return NextResponse.json({
      characters: docs.map((d) => serializeCharacter(d)),
    });
  } catch (error) {
    console.error("[GET /api/characters]", error);
    return NextResponse.json(
      { error: "Failed to load characters from database." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Please sign in with Google to create a character." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      name,
      tagline,
      category,
      avatarInitials,
      avatarBg,
      avatarText,
      tags,
      greeting,
      scenario,
      systemPrompt,
      suggestedReplies,
      isPublic = false,
    } = body;

    if (!name?.trim() || !greeting?.trim()) {
      return NextResponse.json(
        { error: "Character name and opening greeting are required." },
        { status: 400 }
      );
    }

    await connectDB();

    const created = await CharacterModel.create({
      name: name.trim(),
      tagline: tagline?.trim() || "Custom AI roleplay character.",
      category: category || "Fantasy",
      avatarInitials: avatarInitials || name.trim().slice(0, 2).toUpperCase(),
      avatarBg: avatarBg || "bg-[#e8f0fe]",
      avatarText: avatarText || "text-[#1967d2]",
      tags: Array.isArray(tags) && tags.length > 0 ? tags : ["Roleplay"],
      chatsCount: 0,
      greeting: greeting.trim(),
      scenario:
        scenario?.trim() || "An open-ended interactive roleplay scenario.",
      systemPrompt:
        systemPrompt?.trim() ||
        `You are ${name.trim()}. Stay completely in character, use *italics* for actions, and respond naturally.`,
      suggestedReplies: Array.isArray(suggestedReplies)
        ? suggestedReplies
        : [],
      isCustom: true,
      isPublic: Boolean(isPublic),
      creatorId: session.user.id,
    });

    return NextResponse.json(
      { character: serializeCharacter(created.toObject()) },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/characters]", error);
    return NextResponse.json(
      { error: "Failed to create character." },
      { status: 500 }
    );
  }
}
