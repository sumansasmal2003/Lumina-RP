import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IMail extends MongooseDoc {
  ownerEmail: string;
  threadId: string;
  folder: "inbox" | "sent" | "drafts" | "archive" | "snoozed" | "trash";
  fromName: string;
  fromEmail: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
  snippet: string;
  attachments: {
    id: string;
    kind: "doc" | "sheet" | "slide" | "form" | "link";
    title: string;
    resourceId?: string;
    url?: string;
  }[];
  labels: string[];
  isRead: boolean;
  starred: boolean;
  snoozedUntil?: Date | null;
  trashedAt?: Date | null;
  deliveryStatus: "internal" | "sent_smtp" | "draft";
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
  externalId?: string;
}

const MailAttachmentSubSchema = new Schema(
  {
    id: { type: String, required: true },
    kind: {
      type: String,
      enum: ["doc", "sheet", "slide", "form", "link"],
      required: true,
    },
    title: { type: String, required: true },
    resourceId: { type: String, default: "" },
    url: { type: String, default: "" },
  },
  { _id: false }
);

const MailSchema = new Schema<IMail>(
  {
    ownerEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    threadId: { type: String, required: true, index: true },
    folder: {
      type: String,
      enum: ["inbox", "sent", "drafts", "archive", "snoozed", "trash"],
      default: "inbox",
      index: true,
    },
    fromName: { type: String, default: "Workspace User", trim: true },
    fromEmail: { type: String, required: true, lowercase: true, trim: true },
    to: { type: [String], default: [] },
    cc: { type: [String], default: [] },
    bcc: { type: [String], default: [] },
    subject: { type: String, default: "(no subject)", trim: true },
    body: { type: String, default: "" },
    snippet: { type: String, default: "" },
    attachments: { type: [MailAttachmentSubSchema], default: [] },
    labels: { type: [String], default: [] },
    isRead: { type: Boolean, default: false, index: true },
    starred: { type: Boolean, default: false, index: true },
    snoozedUntil: { type: Date, default: null },
    trashedAt: { type: Date, default: null },
    externalId: { type: String, default: "", index: true },
    deliveryStatus: {
      type: String,
      enum: ["internal", "sent_smtp", "draft"],
      default: "internal",
    },
    sentAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

MailSchema.index({ ownerEmail: 1, folder: 1, sentAt: -1 });

if (models.Mail && !models.Mail.schema.path("threadId")) {
  mongoose.deleteModel("Mail");
}
if (models.Mail && !models.Mail.schema.path("externalId")) {
  mongoose.deleteModel("Mail");
}

export const MailModel = models.Mail || model<IMail>("Mail", MailSchema);
