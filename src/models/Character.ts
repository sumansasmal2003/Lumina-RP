import mongoose, { Document, Model, Schema, Types } from "mongoose";
import { CharacterCategory } from "@/types/roleplay";

export interface ICharacter extends Document {
  slug?: string;
  name: string;
  tagline: string;
  category: Exclude<CharacterCategory, "All">;
  avatarInitials: string;
  avatarBg: string;
  avatarText: string;
  tags: string[];
  chatsCount: number;
  greeting: string;
  scenario: string;
  systemPrompt: string;
  suggestedReplies: string[];
  isCustom: boolean;
  isPublic: boolean;
  creatorId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const CharacterSchema = new Schema<ICharacter>(
  {
    slug: { type: String, unique: true, sparse: true },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, default: "AI roleplay character." },
    category: {
      type: String,
      enum: ["Fantasy", "Sci-Fi", "Slice of Life", "Mystery", "Anime", "Companion"],
      default: "Fantasy",
    },
    avatarInitials: { type: String, required: true },
    avatarBg: { type: String, default: "bg-[#e8f0fe]" },
    avatarText: { type: String, default: "text-[#1967d2]" },
    tags: { type: [String], default: [] },
    chatsCount: { type: Number, default: 0 },
    greeting: { type: String, required: true },
    scenario: { type: String, default: "" },
    systemPrompt: { type: String, required: true },
    suggestedReplies: { type: [String], default: [] },
    isCustom: { type: Boolean, default: false },
    isPublic: { type: Boolean, default: true },
    creatorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  },
  { timestamps: true }
);

const CharacterModel: Model<ICharacter> =
  mongoose.models.Character ||
  mongoose.model<ICharacter>("Character", CharacterSchema);

export default CharacterModel;
