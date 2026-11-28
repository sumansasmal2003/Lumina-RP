import mongoose, { Document, Model, Schema, Types } from "mongoose";

export interface ISceneImage {
  url: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  seed?: number;
  tuningProfile?: string;
}

export interface IMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  swipes?: string[];
  activeSwipeIndex?: number;
  sceneImage?: ISceneImage;
}

export interface IChatSession extends Document {
  userId: Types.ObjectId;
  characterId: Types.ObjectId;
  messages: IMessage[];
  memoryNotes: string;
  userPersona: {
    name: string;
    details: string;
  };
  createdAt: Date;
  updatedAt: Date;
  lastSummarizedCount: number;
autoMemoryEnabled: boolean;
}

const SceneImageSchema = new Schema<ISceneImage>(
  {
    url: { type: String, required: true },
    prompt: { type: String, required: true },
    style: { type: String, required: true },
    aspectRatio: { type: String, required: true },
    seed: { type: Number },
    tuningProfile: { type: String },
  },
  { _id: false }
);

const MessageSchema = new Schema<IMessage>(
  {
    id: { type: String, required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    timestamp: { type: String, required: true },
    swipes: { type: [String], default: undefined },
    activeSwipeIndex: { type: Number, default: 0 },
    sceneImage: { type: SceneImageSchema, default: undefined },
  },
  { _id: false }
);

const ChatSessionSchema = new Schema<IChatSession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    characterId: {
      type: Schema.Types.ObjectId,
      ref: "Character",
      required: true,
      index: true,
    },
    messages: { type: [MessageSchema], default: [] },
    memoryNotes: { type: String, default: "" },
    lastSummarizedCount: { type: Number, default: 0 },
    autoMemoryEnabled: { type: Boolean, default: true },
    userPersona: {
      name: { type: String, default: "Traveler" },
      details: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

ChatSessionSchema.index({ userId: 1, updatedAt: -1 });
ChatSessionSchema.index({ userId: 1, characterId: 1 }, { unique: true });

const ChatSessionModel: Model<IChatSession> =
  mongoose.models.ChatSession ||
  mongoose.model<IChatSession>("ChatSession", ChatSessionSchema);

export default ChatSessionModel;
