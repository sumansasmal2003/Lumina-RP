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
  buildFallbackScenePrompt,
  buildVisualPromptTranslatorMessages,
  finalizeVisualPrompt,
  getDefaultStyleForCategory,
  UNFILTERED_NEGATIVE_PROMPT,
} from "@/lib/scene-prompt";
import { Character, Message } from "@/types/roleplay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function extractGradioImageUrl(rawOutput: unknown): string | null {
  if (!rawOutput) return null;
  if (typeof rawOutput === "string") return rawOutput;
  if (typeof rawOutput === "object") {
    const obj = rawOutput as { url?: string; path?: string };
    if (obj.url) return obj.url;
  }
  return null;
}

/**
 * Calls your existing chat LLM Space to convert the roleplay beat into a
 * blunt, literal visual prompt. Falls back immediately on error or refusal.
 */
async function generateBluntVisualPrompt(
  character: Character,
  targetMessage: Message,
  recentMessages: Message[],
  userPersona?: { name: string; details: string }
): Promise<string> {
  const fallback = buildFallbackScenePrompt(
    character,
    targetMessage,
    recentMessages
  );

  const chatSpaceId = process.env.HF_SPACE_ID?.trim();
  const hfToken = process.env.HF_TOKEN?.trim();
  if (!chatSpaceId) return fallback;

  try {
    const translatorMessages = buildVisualPromptTranslatorMessages(
      character,
      targetMessage,
      recentMessages,
      userPersona
    );

    const llmClient = await Client.connect(chatSpaceId, {
      ...(hfToken ? { token: hfToken as `hf_${string}` } : {}),
      events: ["data", "status"],
    });

    const job = llmClient.submit("/roleplay_stream", {
      messages_json: JSON.stringify(translatorMessages),
      character_name: "VisualPrompt",
      user_name: "Transcript",
      temperature: 0.35,
      top_p: 0.9,
      max_new_tokens: 160,
    });

    let rawOutput = "";
    for await (const event of job) {
      if (event.type === "data") {
        rawOutput = String((event.data as unknown[])?.[0] ?? "");
      } else if (event.type === "status" && event.stage === "error") {
        break;
      }
    }

    return finalizeVisualPrompt(rawOutput, fallback);
  } catch (err) {
    console.warn(
      "[scene-image] LLM visual translator failed, using direct raw fallback:",
      err
    );
    return fallback;
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Please sign in with Google to generate scene images." },
        { status: 401 }
      );
    }

    const { sessionId, messageId, style, aspectRatio, customPrompt } =
      await req.json();

    if (
      !sessionId ||
      !mongoose.Types.ObjectId.isValid(sessionId) ||
      !messageId
    ) {
      return NextResponse.json(
        { error: "Valid sessionId and messageId are required." },
        { status: 400 }
      );
    }

    const imageSpaceId = process.env.HF_IMAGE_SPACE_ID?.trim();
    const hfToken = (
      process.env.HF_IMAGE_TOKEN || process.env.HF_TOKEN
    )?.trim();

    if (!imageSpaceId) {
      return NextResponse.json(
        {
          error:
            'HF_IMAGE_SPACE_ID is not set in .env.local (e.g. "your-username/solaire-ai-studio").',
        },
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

    const targetIdx = chatDoc.messages.findIndex((m) => m.id === messageId);
    if (targetIdx === -1) {
      return NextResponse.json(
        { error: "Target message not found." },
        { status: 404 }
      );
    }

    const targetMessage = chatDoc.messages[targetIdx];
    const recentMessages = chatDoc.messages.slice(
      Math.max(0, targetIdx - 3),
      targetIdx + 1
    );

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

    const chosenStyle =
      style?.trim() || getDefaultStyleForCategory(character.category);
    const chosenRatio = aspectRatio?.trim() || "3:4 Portrait (832×1152)";

    // Use manual override verbatim if provided; otherwise generate a blunt visual prompt from context
    const prompt = customPrompt?.trim()
      ? customPrompt.trim().replace(/[{}]/g, "")
      : await generateBluntVisualPrompt(
          character,
          targetMessage,
          recentMessages,
          chatDoc.userPersona
        );

    const imageClient = await Client.connect(imageSpaceId, {
      ...(hfToken ? { token: hfToken as `hf_${string}` } : {}),
    });

    const prediction = await imageClient.predict("/generate", {
      prompt,
      negative_prompt: UNFILTERED_NEGATIVE_PROMPT,
      style: chosenStyle,
      aspect_ratio: chosenRatio,
      seed: 0,
      randomize_seed: true,
      steps: 6,
      guidance_scale: 2.0,
      auto_tune: true,
    });

    const data = prediction.data as unknown[];
    const tempImageUrl = extractGradioImageUrl(data?.[0]);
    const usedSeed = typeof data?.[1] === "number" ? data[1] : undefined;
    const finalPrompt = typeof data?.[2] === "string" ? data[2] : prompt;
    const tuningProfile = typeof data?.[6] === "string" ? data[6] : undefined;

    if (!tempImageUrl) {
      return NextResponse.json(
        { error: "Image Space did not return a valid image URL." },
        { status: 502 }
      );
    }

    const imgRes = await fetch(tempImageUrl, {
      headers: hfToken ? { Authorization: `Bearer ${hfToken}` } : undefined,
    });

    if (!imgRes.ok) {
      return NextResponse.json(
        { error: `Failed to fetch generated image (${imgRes.status}).` },
        { status: 502 }
      );
    }

    const mimeType = imgRes.headers.get("content-type") || "image/webp";
    const arrayBuffer = await imgRes.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const permanentDataUrl = `data:${mimeType};base64,${base64}`;

    const sceneImage = {
      url: permanentDataUrl,
      prompt: finalPrompt,
      style: chosenStyle,
      aspectRatio: chosenRatio,
      seed: usedSeed,
      tuningProfile,
    };

    targetMessage.sceneImage = sceneImage;
    chatDoc.markModified("messages");
    await chatDoc.save();

    return NextResponse.json({ sceneImage });
  } catch (error) {
    console.error("[POST /api/scene-image]", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate scene image.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
