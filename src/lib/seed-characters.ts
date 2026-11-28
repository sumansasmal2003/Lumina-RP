import CharacterModel, { ICharacter } from "@/models/Character";
import { INITIAL_CHARACTERS } from "@/data/characters";
import { Character } from "@/types/roleplay";

function formatChatsCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return String(count);
}

export function serializeCharacter(doc: ICharacter | Record<string, unknown>): Character {
  const raw = doc as Record<string, unknown>;
  const count = typeof raw.chatsCount === "number" ? raw.chatsCount : 0;

  return {
    id: String(raw._id),
    name: String(raw.name),
    tagline: String(raw.tagline ?? ""),
    category: raw.category as Character["category"],
    avatarInitials: String(raw.avatarInitials ?? "AI"),
    avatarBg: String(raw.avatarBg ?? "bg-[#e8f0fe]"),
    avatarText: String(raw.avatarText ?? "text-[#1967d2]"),
    tags: Array.isArray(raw.tags) ? (raw.tags as string[]) : [],
    chatsCount: formatChatsCount(count),
    greeting: String(raw.greeting ?? ""),
    scenario: String(raw.scenario ?? ""),
    systemPrompt: String(raw.systemPrompt ?? ""),
    suggestedReplies: Array.isArray(raw.suggestedReplies)
      ? (raw.suggestedReplies as string[])
      : [],
    isCustom: Boolean(raw.isCustom),
  };
}

let seeded = false;

export async function ensureStarterCharactersSeeded() {
  if (seeded) return;

  const existingSystemCount = await CharacterModel.countDocuments({
    isCustom: false,
  });

  if (existingSystemCount === 0) {
    const ops = INITIAL_CHARACTERS.map((char) => ({
      updateOne: {
        filter: { slug: char.id },
        update: {
          $setOnInsert: {
            slug: char.id,
            name: char.name,
            tagline: char.tagline,
            category: char.category,
            avatarInitials: char.avatarInitials,
            avatarBg: char.avatarBg,
            avatarText: char.avatarText,
            tags: char.tags,
            chatsCount: 0,
            greeting: char.greeting,
            scenario: char.scenario,
            systemPrompt: char.systemPrompt,
            suggestedReplies: char.suggestedReplies,
            isCustom: false,
            isPublic: true,
            creatorId: null,
          },
        },
        upsert: true,
      },
    }));

    await CharacterModel.bulkWrite(ops);
  }

  seeded = true;
}
