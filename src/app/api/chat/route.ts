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
  buildMessageHistory,
  buildRoleplaySystemPrompt,
} from "@/lib/roleplay-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function formatNow() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Please sign in with Google to chat." },
        { status: 401 }
      );
    }

    const {
      sessionId,
      message,
      userMessageId,
      assistantMessageId,
      regenerate = false,
      continueTurn = false,
    } = await req.json();

    if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
      return NextResponse.json(
        { error: "Valid sessionId is required." },
        { status: 400 }
      );
    }

    const spaceId = process.env.HF_SPACE_ID?.trim();
    const hfToken = process.env.HF_TOKEN?.trim();

    if (!spaceId) {
      return NextResponse.json(
        { error: "HF_SPACE_ID is not set in .env.local." },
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

    const charDoc = await CharacterModel.findById(chatDoc.characterId).lean();
    if (!charDoc) {
      return NextResponse.json(
        { error: "Character not found." },
        { status: 404 }
      );
    }

    let promptMessages = chatDoc.messages;

    if (regenerate) {
      if (
        chatDoc.messages.length > 1 &&
        chatDoc.messages[chatDoc.messages.length - 1].role === "assistant"
      ) {
        promptMessages = chatDoc.messages.slice(0, -1);
      }
    } else if (continueTurn) {
      // Keep full history as-is; buildMessageHistory will inject the cut-off/continue directive
      promptMessages = chatDoc.messages;
    } else {
      const userContent = String(message ?? "").trim();
      if (!userContent) {
        return NextResponse.json(
          { error: "Message content cannot be empty." },
          { status: 400 }
        );
      }

      chatDoc.messages.push({
        id: String(userMessageId || `msg-${Date.now()}`),
        role: "user",
        content: userContent,
        timestamp: formatNow(),
      });
      await chatDoc.save();
      promptMessages = chatDoc.messages;
    }

    const character = serializeCharacter(
      charDoc as unknown as Record<string, unknown>
    );

    const userName = chatDoc.userPersona?.name?.trim() || "Traveler";

    const systemPrompt = buildRoleplaySystemPrompt({
      character,
      memoryNotes: chatDoc.memoryNotes,
      userPersona: chatDoc.userPersona,
    });

    const formattedMessages = buildMessageHistory(
      character,
      promptMessages,
      systemPrompt,
      userName
    );

    const client = await Client.connect(spaceId, {
      ...(hfToken ? { token: hfToken as `hf_${string}` } : {}),
      events: ["data", "status"],
    });

    const job = client.submit("/roleplay_stream", {
      messages_json: JSON.stringify(formattedMessages),
      character_name: character.name,
      user_name: userName,
      temperature: 0.85,
      top_p: 0.92,
      max_new_tokens: 380,
    });

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let fullReply = "";
        let emittedLength = 0;

        try {
          for await (const event of job) {
            if (event.type === "data") {
              const latest = String((event.data as unknown[])?.[0] ?? "");
              if (latest.length > emittedLength) {
                const delta = latest.slice(emittedLength);
                emittedLength = latest.length;
                fullReply = latest;
                controller.enqueue(encoder.encode(delta));
              }
            } else if (event.type === "status" && event.stage === "error") {
              const errMsg =
                event.message ||
                "ZeroGPU Space returned an error (check quota or Space logs).";
              if (emittedLength === 0) {
                controller.enqueue(encoder.encode(`*System Notice:* ${errMsg}`));
              }
              break;
            }
          }

          const finalContent = fullReply.trim();
          if (finalContent) {
            const freshDoc = await ChatSessionModel.findOne({
              _id: chatDoc._id,
              userId: session.user.id,
            });

            if (freshDoc) {
              if (
                regenerate &&
                freshDoc.messages.length > 0 &&
                freshDoc.messages[freshDoc.messages.length - 1].role ===
                  "assistant"
              ) {
                const lastMsg = freshDoc.messages[freshDoc.messages.length - 1];
                const existingSwipes =
                  lastMsg.swipes && lastMsg.swipes.length > 0
                    ? [...lastMsg.swipes]
                    : [lastMsg.content];
                existingSwipes.push(finalContent);
                lastMsg.swipes = existingSwipes;
                lastMsg.activeSwipeIndex = existingSwipes.length - 1;
                lastMsg.content = finalContent;
                lastMsg.timestamp = formatNow();
                freshDoc.markModified("messages");
              } else {
                freshDoc.messages.push({
                  id: String(assistantMessageId || `msg-${Date.now() + 1}`),
                  role: "assistant",
                  content: finalContent,
                  timestamp: formatNow(),
                  swipes: [finalContent],
                  activeSwipeIndex: 0,
                });
              }

              await freshDoc.save();
            }
          }
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : "Stream interrupted.";
          if (emittedLength === 0) {
            controller.enqueue(encoder.encode(`*System Notice:* ${msg}`));
          }
        } finally {
          controller.close();
        }
      },
      cancel() {
        job.cancel();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    console.error("[POST /api/chat]", error);
    const message =
      error instanceof Error ? error.message : "Failed to generate reply.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
