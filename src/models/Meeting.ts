import { Schema, model, models, Document as MongooseDoc } from "mongoose";
import mongoose from "mongoose";

export interface IMeetingParticipant {
  peerId: string;
  name: string;
  lastSeen: Date;
}

export interface IMeetingSignal {
  id: string;
  from: string;
  to: string;
  type: "offer" | "answer" | "ice";
  payload: unknown;
  createdAt: Date;
}

export type MeetAccessMode = "public" | "protected";

export interface IMeeting extends MongooseDoc {
  ownerId?: string;
  ownerEmail?: string;
  code: string;
  title: string;
  docId?: string;
  hostName: string;
  status: "live" | "scheduled" | "ended";
  scheduledDate?: string;
  scheduledTime?: string;
  messages: {
    id: string;
    sender: string;
    text: string;
    sentAt: string;
  }[];
  participants: IMeetingParticipant[];
  signals: IMeetingSignal[];
  createdAt: Date;
  updatedAt: Date;
  access: MeetAccessMode;
  allowedEmails: string[];
}

const MessageSubSchema = new Schema(
  {
    id: { type: String, required: true },
    sender: { type: String, required: true },
    text: { type: String, required: true },
    sentAt: { type: String, required: true },
  },
  { _id: false }
);

const ParticipantSubSchema = new Schema(
  {
    peerId: { type: String, required: true },
    name: { type: String, required: true },
    lastSeen: { type: Date, required: true },
  },
  { _id: false }
);

const SignalSubSchema = new Schema(
  {
    id: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    type: { type: String, enum: ["offer", "answer", "ice"], required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const MeetingSchema = new Schema<IMeeting>(
  {
    code: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, default: "Quick Document Call" },
    docId: { type: String, index: true },
    hostName: { type: String, default: "Workspace Owner" },
    status: { type: String, enum: ["live", "scheduled", "ended"], default: "live" },
    access: { type: String, enum: ["public", "protected"], default: "public" },
    allowedEmails: { type: [String], default: [] },
    scheduledDate: { type: String, default: "" },
    scheduledTime: { type: String, default: "" },
    messages: { type: [MessageSubSchema], default: [] },
    participants: { type: [ParticipantSubSchema], default: [] },
    signals: { type: [SignalSubSchema], default: [] },
    ownerId: { type: String, default: "", index: true },
    ownerEmail: { type: String, default: "", lowercase: true, trim: true },
  },
  { timestamps: true }
);

if (models.Meeting && !models.Meeting.schema.path("access")) {
  mongoose.deleteModel("Meeting");
}

if (models.Meeting && !models.Meeting.schema.path("ownerId")) {
  mongoose.deleteModel("Meeting");
}

export const MeetingModel = models.Meeting || model<IMeeting>("Meeting", MeetingSchema);
