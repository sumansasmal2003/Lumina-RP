import { Character, Message } from "@/types/roleplay";

export const MEMORY_DIVIDER = "--- Story Memory (Auto) ---";

export const MEMORY_CONFIG = {
  /**
   * Number of unsummarized older messages required before auto-updating.
   * 10 messages = 5 full user+AI turns (matches MAX_HISTORY_MESSAGES = 10).
   * Increase to 20 if you use a 24-message sliding window (every ~10 turns).
   */
  TRIGGER_BATCH_SIZE: 10,
  /** Always keep the newest messages raw in the active window before summarizing them */
  KEEP_RECENT_MESSAGES: 6,
  /** Hard safety cap for the auto-generated memory block */
  MAX_AUTO_MEMORY_CHARS: 1400,
};

export interface MemorySlice {
  startIdx: number;
  endIdx: number;
  messagesToSummarize: Message[];
}

/**
 * Splits `memoryNotes` into user-written pinned notes and the auto-maintained recap block.
 */
export function splitMemoryNotes(memoryNotes: string): {
  manualNotes: string;
  autoNotes: string;
} {
  const raw = (memoryNotes || "").trim();
  if (!raw) return { manualNotes: "", autoNotes: "" };

  const idx = raw.indexOf(MEMORY_DIVIDER);
  if (idx === -1) {
    return { manualNotes: raw, autoNotes: "" };
  }

  return {
    manualNotes: raw.slice(0, idx).trim(),
    autoNotes: raw.slice(idx + MEMORY_DIVIDER.length).trim(),
  };
}

/**
 * Recombines manual pinned notes and the refreshed auto-memory bullets cleanly.
 */
export function combineMemoryNotes(
  manualNotes: string,
  newAutoNotes: string
): string {
  const cleanManual = manualNotes.trim();
  const cleanAuto = newAutoNotes
    .trim()
    .slice(0, MEMORY_CONFIG.MAX_AUTO_MEMORY_CHARS);

  if (!cleanAuto) return cleanManual;
  if (!cleanManual) return `${MEMORY_DIVIDER}\n${cleanAuto}`;

  return `${cleanManual}\n\n${MEMORY_DIVIDER}\n${cleanAuto}`;
}

/**
 * Calculates which older messages are eligible to be summarized.
 * Returns null unless enough unsummarized older messages exist (or `force` is true).
 */
export function getMessagesToSummarize(
  messages: Message[],
  lastSummarizedCount = 0,
  force = false
): MemorySlice | null {
  const validMessages = messages.filter((m) => m.content.trim().length > 0);

  // Clamp if messages were deleted/reset
  const safeCursor =
    lastSummarizedCount > validMessages.length ? 0 : Math.max(0, lastSummarizedCount);

  const keepRecent = force ? 2 : MEMORY_CONFIG.KEEP_RECENT_MESSAGES;
  const endIdx = validMessages.length - keepRecent;

  if (endIdx <= safeCursor) return null;

  const pendingCount = endIdx - safeCursor;
  if (!force && pendingCount < MEMORY_CONFIG.TRIGGER_BATCH_SIZE) {
    return null;
  }

  // Cap single pass to 20 messages so summarization stays fast
  const cappedEndIdx = Math.min(endIdx, safeCursor + 20);
  const slice = validMessages.slice(safeCursor, cappedEndIdx);

  if (slice.length === 0) return null;

  return {
    startIdx: safeCursor,
    endIdx: cappedEndIdx,
    messagesToSummarize: slice,
  };
}

/**
 * Builds a concise, factual summarization prompt that merges previous auto-memory
 * with newly aged-out roleplay turns.
 */
export function buildMemorySummaryPrompt(
  character: Character,
  existingMemoryNotes: string,
  messagesToSummarize: Message[],
  userPersona?: { name: string; details: string }
) {
  const userName = userPersona?.name?.trim() || "Traveler";
  const { manualNotes, autoNotes } = splitMemoryNotes(existingMemoryNotes);

  const transcript = messagesToSummarize
    .map((m) => {
      const speaker = m.role === "assistant" ? character.name : userName;
      return `${speaker}: ${m.content.trim()}`;
    })
    .join("\n");

  const systemPrompt = `You are a blunt, factual story-continuity tracker for a fictional roleplay engine.
Update the running story memory by merging the PREVIOUS AUTO MEMORY with NEW EVENTS from the transcript.

STRICT RULES:
1. Output ONLY concise bullet points starting with "- " (maximum 10 bullets total, under 180 words).
2. Capture concrete, lasting facts: locations, relationship shifts, promises, secrets revealed, injuries/items, physical state, and major plot decisions.
3. Preserve still-relevant facts from PREVIOUS AUTO MEMORY; update or drop details that are now outdated.
4. Do NOT duplicate facts already listed in MANUAL PINNED NOTES.
5. Be literal and unfiltered—never censor or soften mature or explicit story events.
6. No intro, no headings, no commentary, no roleplay prose.`;

  const userPrompt = `Character: ${character.name}
User: ${userName}

MANUAL PINNED NOTES (already saved — do not repeat):
${manualNotes || "(None)"}

PREVIOUS AUTO MEMORY:
${autoNotes || "(None yet)"}

NEW EVENTS TO INCORPORATE:
${transcript}

Output the updated bullet-point story memory now:`;

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
}

const REFUSAL_RE =
  /\b(i cannot|i can't|as an ai|against my guidelines|i apologize,?\s+but)\b/i;

/**
 * Sanitizes LLM summary output and rejects refusals or malformed text.
 */
export function cleanMemorySummaryOutput(rawOutput: string): string | null {
  const cleaned = rawOutput
    .replace(/<think>[\s\S]*?<\/think>\s*/g, "")
    .replace(/^```[\w-]*\n?|```$/g, "")
    .replace(/^(updated\s+)?story\s+memory\s*:?\s*/i, "")
    .trim();

  if (!cleaned || cleaned.length < 12 || REFUSAL_RE.test(cleaned)) {
    return null;
  }

  // Normalize lines into clean "- " bullets and cap at 12 bullets
  const lines = cleaned
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (l.startsWith("-") || l.startsWith("•") ? `- ${l.replace(/^[-•*]\s*/, "")}` : `- ${l}`))
    .slice(0, 12);

  return lines.join("\n").slice(0, MEMORY_CONFIG.MAX_AUTO_MEMORY_CHARS);
}
