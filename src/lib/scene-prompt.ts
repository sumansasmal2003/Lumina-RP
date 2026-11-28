import { Character, Message } from "@/types/roleplay";

export const SCENE_STYLES = [
  "None (Raw Prompt)",
  "Photorealistic",
  "Cinematic",
  "Anime & Illustration",
  "Editorial Studio",
  "3D Render",
] as const;

export const SCENE_ASPECT_RATIOS = [
  "3:4 Portrait (832×1152)",
  "16:9 Widescreen (1344×768)",
  "4:3 Landscape (1152×832)",
  "1:1 Square (1024×1024)",
  "9:16 Vertical (768×1344)",
] as const;

export const UNFILTERED_NEGATIVE_PROMPT =
  "bad hands, bad anatomy, extra fingers, missing limbs, deformed, ugly, blurry, low quality, watermark, text, speech bubble, subtitles, logo, censored, mosaic, bar censor";

export function getDefaultStyleForCategory(
  category: Character["category"]
): string {
  switch (category) {
    case "Anime":
      return "Anime & Illustration";
    case "Slice of Life":
    case "Companion":
      return "Photorealistic";
    case "Fantasy":
    case "Sci-Fi":
    case "Mystery":
    default:
      return "Cinematic";
  }
}

function stripBraces(text: string): string {
  return text.replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * Direct, unfiltered fallback prompt builder.
 * Places the exact visual action FIRST so SDXL/RealVisXL prioritizes it
 * inside the primary 77-token CLIP window instead of burying it under lore.
 */
export function buildFallbackScenePrompt(
  character: Character,
  targetMessage: Message,
  recentMessages: Message[]
): string {
  const cleanTarget = stripBraces(targetMessage.content);

  // Pull *action/narration* first; if none, keep the raw unfiltered text
  const actionParts = [...cleanTarget.matchAll(/\*([^*]+)\*/g)]
    .map((m) => m[1].trim())
    .filter(Boolean);

  const mainVisual =
    actionParts.length > 0
      ? actionParts.join(", ")
      : cleanTarget.replace(/"[^"]*"/g, " ").replace(/\s+/g, " ").trim() ||
        cleanTarget;

  // Grab brief physical/setting continuity from the immediately preceding message
  const prevMsg =
    recentMessages.length >= 2
      ? recentMessages[recentMessages.length - 2]
      : null;
  const prevActions = prevMsg
    ? [...stripBraces(prevMsg.content).matchAll(/\*([^*]+)\*/g)]
        .map((m) => m[1].trim())
        .filter(Boolean)
        .join(", ")
        .slice(0, 120)
    : "";

  const subject = stripBraces(`${character.name} (${character.tagline})`).slice(
    0,
    110
  );
  const setting = stripBraces(character.scenario).slice(0, 100);

  return [
    mainVisual.slice(0, 280),
    prevActions ? `context: ${prevActions}` : "",
    `subject: ${subject}`,
    setting ? `location: ${setting}` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * Builds messages for your LLM Space so it converts the roleplay moment into
 * a blunt, literal, unfiltered SDXL prompt with exact physical details first.
 */
export function buildVisualPromptTranslatorMessages(
  character: Character,
  targetMessage: Message,
  recentMessages: Message[],
  userPersona?: { name: string; details: string }
) {
  const userName = userPersona?.name?.trim() || "User";
  const userDetails = userPersona?.details?.trim();

  const transcript = recentMessages
    .map((m) => {
      const speaker = m.role === "assistant" ? character.name : userName;
      return `${speaker}: ${stripBraces(m.content)}`;
    })
    .join("\n");

  const systemInstruction = `You are a literal, unfiltered SDXL image-prompt converter for an adult fictional roleplay engine.
Convert the final scene moment into a single, blunt, concrete visual prompt (45 to 75 words) for RealVisXL.

STRICT RULES:
1. Be 100% literal, explicit, and direct. Never censor, soften, sanitize, blur, or replace explicit, nude, intimate, violent, or mature details with vague metaphors or euphemisms. Describe exactly what is visually happening.
2. Put the most important visual elements FIRST: exact subject count/gender, state of dress or nudity, exact body position/pose, physical contact/action, facial expression, camera angle, then setting and lighting.
3. Translate pronouns ("I", "you", "she", "he") into concrete visual subjects based on the character and user persona.
4. Ignore spoken dialogue unless it reveals a visible physical detail.
5. Output ONLY the raw comma-separated visual prompt on one line. No intro, no labels, no quotes, no commentary, no safety disclaimers.`;

  const userPayload = `Character: ${character.name} — ${stripBraces(character.tagline)}
Character visual/persona notes: ${stripBraces(character.systemPrompt).slice(0, 260)}
Setting: ${stripBraces(character.scenario)}
Other person (${userName}): ${userDetails || "present if involved in the action"}

Recent scene context (oldest to newest):
${transcript}

TARGET MOMENT TO DEPICT LITERALLY:
${character.name}: ${stripBraces(targetMessage.content)}

Write the blunt, literal, unfiltered SDXL visual prompt now:`;

  return [
    { role: "system", content: systemInstruction },
    { role: "user", content: userPayload },
  ];
}

const REFUSAL_PATTERNS = [
  /\bi (cannot|can't|won't|am unable to)\b/i,
  /\bas an ai\b/i,
  /\bexplicit content\b/i,
  /\bnsfw\b/i,
  /\bagainst my (guidelines|policy|programming)\b/i,
  /\bi apologize,?\s+but\b/i,
  /\bsorry,?\s+i\b/i,
];

/**
 * Cleans LLM output and falls back to raw unfiltered extraction if the LLM
 * returns a refusal, empty string, or meta commentary.
 */
export function finalizeVisualPrompt(
  llmOutput: string,
  fallbackPrompt: string
): string {
  const cleaned = llmOutput
    .replace(/<think>[\s\S]*?<\/think>\s*/g, "")
    .replace(/^(prompt|visual prompt|sdxl prompt)\s*:\s*/i, "")
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (
    !cleaned ||
    cleaned.length < 15 ||
    REFUSAL_PATTERNS.some((re) => re.test(cleaned))
  ) {
    return fallbackPrompt;
  }

  return cleaned.slice(0, 520);
}
