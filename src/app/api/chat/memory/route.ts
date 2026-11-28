import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { Client } from "@gradio/client";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import CharacterModel from "@/models/Character";
import ChatSessionModel from "@/models/ChatSession";
import { serializeCharacter } from "@/lib/seed-characters";
import {
  buildMemorySummaryPrompt,
  cleanMemorySummaryOutput,
  combineMemoryNotes,
  getMessagesToSummarize,
  splitMemoryNotes,
} from "@/lib/memory-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sessionId, force = false } = await req.json();

    if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
      return NextResponse.json(
        { error: "Valid sessionId is required." },
        { status: 400 }
      );
    }

    const spaceUrl = process.env.HF_SPACE_ID?.trim().replace(/\/+$/, "");
    const hfToken = process.env.HF_TOKEN?.trim();

    if (!spaceUrl) {
      return NextResponse.json(
        { error: "HF_SPACE_ID is not configured." },
        { status: 500 }
      );
    }

    await connectDB();

    const chatDoc = await ChatSessionModel.findOne({
      _id: sessionId,
      userId: session.user.id,
    });

    if (!chatDoc) {
      return NextResponse.json(
        { error: "Chat session not found." },
        { status: 404 }
      );
    }

    if (!force && chatDoc.autoMemoryEnabled === false) {
      return NextResponse.json({
        updated: false,
        reason: "Auto-memory is disabled for this session.",
        memoryNotes: chatDoc.memoryNotes,
        lastSummarizedCount: chatDoc.lastSummarizedCount ?? 0,
      });
    }

    const slice = getMessagesToSummarize(
      chatDoc.messages,
      chatDoc.lastSummarizedCount ?? 0,
      Boolean(force)
    );

    if (!slice) {
      return NextResponse.json({
        updated: false,
        reason: "Not enough unsummarized older messages yet.",
        memoryNotes: chatDoc.memoryNotes,
        lastSummarizedCount: chatDoc.lastSummarizedCount ?? 0,
      });
    }

    const charDoc = await CharacterModel.findById(chatDoc.characterId).lean();
    if (!charDoc) {
      return NextResponse.json(
        { error: "Character not found." },
        { status: 404 }
      );
    }

    const character = serializeCharacter(
      charDoc as unknown as Record<string, unknown>
    );

    const summaryPrompt = buildMemorySummaryPrompt(
      character,
      chatDoc.memoryNotes || "",
      slice.messagesToSummarize,
      chatDoc.userPersona
    );

    const isExternalUrl =
      spaceUrl.startsWith("http://") || spaceUrl.startsWith("https://");
    const isHuggingFaceSpace = !isExternalUrl || spaceUrl.includes(".hf.space");

    const client = await Client.connect(spaceUrl, {
      ...(isHuggingFaceSpace && hfToken
        ? { token: hfToken as `hf_${string}` }
        : {}),
      events: ["data", "status"],
    });

    const job = client.submit("/roleplay_stream", {
      messages_json: JSON.stringify(summaryPrompt),
      character_name: "MemoryTracker",
      user_name: "Transcript",
      temperature: 0.25,
      top_p: 0.9,
      max_new_tokens: 220,
    });

    let rawSummary = "";
    for await (const event of job) {
      if (event.type === "data") {
        rawSummary = String((event.data as unknown[])?.[0] ?? "");
      } else if (event.type === "status" && event.stage === "error") {
        break;
      }
    }

    const cleanedAutoMemory = cleanMemorySummaryOutput(rawSummary);
    if (!cleanedAutoMemory) {
      return NextResponse.json({
        updated: false,
        reason: "Summary pass returned empty or unusable output.",
        memoryNotes: chatDoc.memoryNotes,
        lastSummarizedCount: chatDoc.lastSummarizedCount ?? 0,
      });
    }

    // Re-fetch latest doc in case the user edited manual notes while summarizing
    const freshDoc = await ChatSessionModel.findOne({
      _id: sessionId,
      userId: session.user.id,
    });

    if (!freshDoc) {
      return NextResponse.json({ updated: false });
    }

    const { manualNotes } = splitMemoryNotes(freshDoc.memoryNotes || "");
    const updatedMemoryNotes = combineMemoryNotes(
      manualNotes,
      cleanedAutoMemory
    );

    freshDoc.memoryNotes = updatedMemoryNotes;
    freshDoc.lastSummarizedCount = slice.endIdx;
    await freshDoc.save();

    return NextResponse.json({
      updated: true,
      memoryNotes: updatedMemoryNotes,
      lastSummarizedCount: slice.endIdx,
      summarizedMessages: slice.messagesToSummarize.length,
    });
  } catch (error) {
    console.error("[POST /api/chat/memory]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Background memory summarization failed.",
      },
      { status: 500 }
    );
  }
}
