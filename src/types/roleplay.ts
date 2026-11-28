export type CharacterCategory =
  | "All"
  | "Fantasy"
  | "Sci-Fi"
  | "Slice of Life"
  | "Mystery"
  | "Anime"
  | "Companion";

export interface Character {
  id: string;
  name: string;
  tagline: string;
  category: Exclude<CharacterCategory, "All">;
  avatarInitials: string;
  avatarBg: string;
  avatarText: string;
  tags: string[];
  chatsCount: string;
  greeting: string;
  scenario: string;
  systemPrompt: string;
  suggestedReplies: string[];
  isCustom?: boolean;
}

export interface SceneImage {
  url: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  seed?: number;
  tuningProfile?: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  swipes?: string[];
  activeSwipeIndex?: number;
  sceneImage?: SceneImage;
}

export interface ChatSession {
  id: string;
  characterId: string;
  title: string;
  parentSessionId?: string | null;
  forkedFromMessageId?: string | null;
  messages: Message[];
  updatedAt: number;
  memoryNotes: string;
  userPersona: {
    name: string;
    details: string;
  };
  lastSummarizedCount?: number;
  autoMemoryEnabled?: boolean;
}
