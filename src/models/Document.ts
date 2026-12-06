import crypto from "crypto";
import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IDocument extends MongooseDoc {
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  title: string;
  content: string;
  contentJson?: Record<string, unknown>;
  wordCount: number;
  starred: boolean;
  pageSetup: {
    size: "A4" | "Letter";
    margins: "narrow" | "normal" | "wide";
  };
  comments: {
    id: string;
    author: string;
    quote: string;
    text: string;
    resolved: boolean;
    createdAt: string;
  }[];
  revisions: {
    id: string;
    label: string;
    content: string;
    contentJson?: Record<string, unknown>;
    wordCount: number;
    savedAt: string;
  }[];
  sharing: {
    access: "restricted" | "anyone";
    defaultRole: "viewer" | "commenter" | "editor";
    shareToken: string;
    collaborators: {
      email: string;
      role: "viewer" | "commenter" | "editor";
      invitedAt: string;
    }[];
  };
  folderId?: string | null;
  trashedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSubSchema = new Schema(
  {
    id: { type: String, required: true },
    author: { type: String, default: "Workspace Owner" },
    quote: { type: String, default: "" },
    text: { type: String, required: true },
    resolved: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
  },
  { _id: false }
);

const RevisionSubSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    content: { type: String, default: "" },
    contentJson: { type: Schema.Types.Mixed },
    wordCount: { type: Number, default: 0 },
    savedAt: { type: String, required: true },
  },
  { _id: false }
);

const CollaboratorSubSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ["viewer", "commenter", "editor"], default: "viewer" },
    invitedAt: { type: String, required: true },
  },
  { _id: false }
);

const DocumentSchema = new Schema<IDocument>(
  {
    ownerId: { type: String, required: true, index: true },
    ownerName: { type: String, default: "Workspace User" },
    ownerEmail: { type: String, default: "", lowercase: true, trim: true },
    title: { type: String, required: true, default: "Untitled document", trim: true },
    content: { type: String, default: "<p></p>" },
    contentJson: { type: Schema.Types.Mixed },
    wordCount: { type: Number, default: 0 },
    starred: { type: Boolean, default: false },
    pageSetup: {
      size: { type: String, enum: ["A4", "Letter"], default: "A4" },
      margins: { type: String, enum: ["narrow", "normal", "wide"], default: "normal" },
    },
    comments: { type: [CommentSubSchema], default: [] },
    revisions: { type: [RevisionSubSchema], default: [] },
    folderId: { type: String, default: null, index: true },
    trashedAt: { type: Date, default: null, index: true },
    sharing: {
      access: { type: String, enum: ["restricted", "anyone"], default: "restricted" },
      defaultRole: { type: String, enum: ["viewer", "commenter", "editor"], default: "viewer" },
      shareToken: {
        type: String,
        index: true,
        sparse: true,
        default: () => crypto.randomBytes(10).toString("hex"),
      },
      collaborators: { type: [CollaboratorSubSchema], default: [] },
    },
  },
  { timestamps: true }
);

if (models.WorkspaceDocument && !models.WorkspaceDocument.schema.path("trashedAt")) {
  mongoose.deleteModel("WorkspaceDocument");
}

// Safely clear stale cached model during Next.js HMR without OverwriteModelError
if (models.WorkspaceDocument && !models.WorkspaceDocument.schema.path("ownerId")) {
  mongoose.deleteModel("WorkspaceDocument");
}

export const WorkspaceDocument =
  models.WorkspaceDocument || model<IDocument>("WorkspaceDocument", DocumentSchema);
