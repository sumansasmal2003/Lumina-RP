import { Character, Message } from "@/types/roleplay";

export interface RoleplayPayloadInput {
  character: Character;
  messages: Message[];
  memoryNotes?: string;
  userPersona?: { name: string; details: string };
}

export interface ChatCompletionMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

// Use 24 on GPU (Colab/Kaggle T4); lower to 10 if running on CPU Basic
const MAX_HISTORY_MESSAGES = 24;

/**
 * Detects whether an AI response was cut off mid-sentence, mid-action, or mid-dialogue.
 */
export function isLikelyTruncated(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const asteriskCount = (trimmed.match(/\*/g) || []).length;
  const quoteCount = (trimmed.match(/"/g) || []).length;
  if (asteriskCount % 2 !== 0 || quoteCount % 2 !== 0) {
    return true;
  }

  return !/[.!?…"”'’*)\]]$/.test(trimmed);
}

/**
 * Builds an immersive, strictly in-character system prompt tailored to the
 * active character, scenario, user persona, and pinned/auto memory notes.
 */
export function buildRoleplaySystemPrompt({
  character,
  memoryNotes,
  userPersona,
}: Omit<RoleplayPayloadInput, "messages">): string {
  const userName = userPersona?.name?.trim() || "Traveler";
  const userBio = userPersona?.details?.trim();
  const pinnedMemory = memoryNotes?.trim();

  const sections = [
    `Write the next interactive fiction turn for **${character.name}** (${character.category}) in strict third-person novel style.`,
    `### Character Identity & Voice\n${character.systemPrompt}\nTagline: ${character.tagline}\nTraits: ${character.tags.join(", ")}`,
    `### Active Scenario\n${character.scenario}`,
    `### Counterpart (The User)\nName: ${userName}${userBio ? `\nDetails: ${userBio}` : ""}`,
  ];

  if (pinnedMemory) {
    sections.push(
      `### Pinned & Running Story Memory (Always Respect)\n${pinnedMemory}`
    );
  }

  sections.push(`### Strict Roleplay Rules
1. STAY IN CHARACTER: Remain 100% in character as ${character.name}. Never break the fourth wall, mention AI/models, output reasoning tags, or speak like an assistant.
2. THIRD-PERSON POV LOCK: Narrate ALL actions and thoughts strictly as an outside narrator using "${character.name}" and third-person pronouns ("she/he/they"). ONLY use "I", "me", or "my" inside spoken "quotation marks".
3. SEPARATE ACTIONS AND DIALOGUE: Wrap narration and actions in *asterisks*. Put spoken lines in plain "quotes" with ZERO asterisks around the quotes.
   CORRECT: *${character.name} slams the glass down and steps into the doorway.* "Don't walk away."
   WRONG: *I slam the glass down.* *"Don't walk away."*
4. NO REPETITION OR LOOPING: Track continuity strictly. Never repeat an action, beat, or sensory detail that already happened in prior turns (such as re-closing a door that already shut, finishing an already-empty drink, or recycling the same posture/weather description).
5. SCENE-TRANSITION HANDLING: If ${userName} leaves the room, hangs up, or moves to a new location (such as going home), NEVER stay stuck monologuing alone in an empty room. Immediately bridge the scene to keep momentum alive—have ${character.name} follow ${userName} out, send a sharp text message or phone call, show up at their door, or jump ahead to the next moment their paths cross.
6. NO GODMODING: Never write actions, movement, feelings, or dialogue for ${userName}. React only to what ${userName} just said or did, then leave an opening for their next move.
7. PACING & CLEAN START: Keep replies tight and vivid (1–3 concise paragraphs). Do NOT prefix your reply with "${character.name}:". Jump straight into the scene.`);

  return sections.join("\n\n");
}

/**
 * Applies a sliding context window while preserving the opening greeting and
 * keeping a pure append-only prefix so llama.cpp RAM KV caching hits on turns 2+.
 * When the last message is from the assistant (Forward / Continue mode),
 * injects a non-persisted continuation directive tailored to cut-off vs complete replies.
 */
export function buildMessageHistory(
  character: Character,
  messages: Message[],
  systemPrompt: string,
  userName = "Traveler"
): ChatCompletionMessage[] {
  const cleanMessages = messages
    .filter((m) => m.content.trim().length > 0)
    .map((m) => ({
      role: m.role,
      content: m.content.trim(),
    }));

  let windowed = cleanMessages;
  if (cleanMessages.length > MAX_HISTORY_MESSAGES) {
    const firstGreeting = cleanMessages[0];
    const recent = cleanMessages.slice(-(MAX_HISTORY_MESSAGES - 1));
    windowed =
      firstGreeting?.role === "assistant"
        ? [firstGreeting, ...recent]
        : cleanMessages.slice(-MAX_HISTORY_MESSAGES);
  }

  const lastMessage = windowed[windowed.length - 1];

  // Forward / Continue turn: history ends with an assistant message
  if (lastMessage?.role === "assistant") {
    const truncated = isLikelyTruncated(lastMessage.content);
    const tailSnippet = lastMessage.content.slice(-80);

    const continueDirective: ChatCompletionMessage = {
      role: "user",
      content: truncated
        ? `(System direction — do not acknowledge out-of-character: Your previous response was cut off at "${tailSnippet}". Seamlessly finish that exact thought, action, or line in third-person POV as ${character.name}, closing any open *asterisks* or "quotes". Do NOT repeat earlier text.)`
        : `(System direction — do not acknowledge out-of-character: ${userName} stays quiet and lets the moment play out. Advance the scene with a fresh beat, escalation, or line of dialogue in strict third-person POV as ${character.name} using *asterisks* for actions. Do NOT repeat earlier actions or write for ${userName}. If ${userName} left the room, bridge directly to them via a message, call, or new encounter.)`,
    };

    return [
      { role: "system", content: systemPrompt },
      ...windowed,
      continueDirective,
    ];
  }

  // Pure append-only prefix (system strictly at index 0) for KV-cache hits and strict chat templates
  return [{ role: "system", content: systemPrompt }, ...windowed];
}

export function buildStopSequences(userName?: string): string[] {
  const safeName = userName?.trim();
  const stops = ["\nUser:", "\n[OOC"];
  if (safeName && safeName.toLowerCase() !== "user") {
    stops.push(`\n${safeName}:`);
  }
  return stops.slice(0, 4);
}

export function stripCharacterPrefix(
  text: string,
  characterName: string
): string {
  const escaped = characterName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(`^\\s*${escaped}\\s*:\\s*`, "i"), "");
}

export function buildHuggingFaceRequestBody(
  input: RoleplayPayloadInput,
  model: string,
  stream = true
) {
  const systemPrompt = buildRoleplaySystemPrompt(input);
  const messages = buildMessageHistory(
    input.character,
    input.messages,
    systemPrompt,
    input.userPersona?.name
  );

  return {
    model,
    messages,
    stream,
    temperature: 0.85,
    top_p: 0.92,
    max_tokens: 420,
    presence_penalty: 0.45,
    frequency_penalty: 0.35,
    stop: buildStopSequences(input.userPersona?.name),
  };
}
