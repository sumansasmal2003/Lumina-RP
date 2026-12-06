import crypto from "crypto";
import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IWorkspaceForm extends MongooseDoc {
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  title: string;
  description: string;
  themeColor: string;
  published: boolean;
  theme: {
    headerFont: string;
    headerSize: number;
    questionFont: string;
    questionSize: number;
    textFont: string;
    textSize: number;
    headerImage: string;
    color: string;
    backgroundColor: string;
  };
  publicToken: string;
  questions: {
    id: string;
    title: string;
    description?: string;
    showDescription?: boolean;
    type: string;
    required: boolean;
    options: string[];
    allowOther?: boolean;
    mediaUrl?: string;
    scaleMin?: number;
    scaleMax?: number;
    scaleMinLabel?: string;
    scaleMaxLabel?: string;
  }[];
  settings: {
    acceptingResponses: boolean;
    collectEmail: boolean;
    requireLogin: boolean;
    limitOneResponse: boolean;
    confirmationMessage: string;
  };
  folderId?: string | null;
  trashedAt?: Date | null;
  starred: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionSubSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: "Untitled Question" },
    description: { type: String, default: "" },
    showDescription: { type: Boolean, default: false },
    type: {
      type: String,
      enum: [
        "short_text",
        "paragraph",
        "multiple_choice",
        "checkboxes",
        "dropdown",
        "linear_scale",
        "date",
        "time",
        "title_desc",
        "image_block",
        "video_block",
        "section_break",
      ],
      default: "multiple_choice",
    },
    required: { type: Boolean, default: false },
    options: { type: [String], default: ["Option 1"] },
    allowOther: { type: Boolean, default: false },
    mediaUrl: { type: String, default: "" },
    scaleMin: { type: Number, default: 1 },
    scaleMax: { type: Number, default: 5 },
    scaleMinLabel: { type: String, default: "" },
    scaleMaxLabel: { type: String, default: "" },
  },
  { _id: false }
);

const WorkspaceFormSchema = new Schema<IWorkspaceForm>(
  {
    ownerId: { type: String, required: true, index: true },
    ownerName: { type: String, default: "Workspace User" },
    ownerEmail: { type: String, default: "", lowercase: true, trim: true },
    title: { type: String, required: true, default: "Untitled form", trim: true },
    description: { type: String, default: "" },
    themeColor: { type: String, default: "#2563EB" },
    published: { type: Boolean, default: false },
    theme: {
      headerFont: { type: String, default: "'Plus Jakarta Sans', sans-serif" },
      headerSize: { type: Number, default: 26 },
      questionFont: { type: String, default: "'Plus Jakarta Sans', sans-serif" },
      questionSize: { type: Number, default: 14 },
      textFont: { type: String, default: "Inter, sans-serif" },
      textSize: { type: Number, default: 13 },
      headerImage: { type: String, default: "" },
      color: { type: String, default: "#2563EB" },
      backgroundColor: { type: String, default: "#F8FAFC" },
    },
    publicToken: {
      type: String,
      unique: true,
      index: true,
      default: () => crypto.randomBytes(8).toString("hex"),
    },
    questions: { type: [QuestionSubSchema], default: [] },
    settings: {
      acceptingResponses: { type: Boolean, default: true },
      collectEmail: { type: Boolean, default: false },
      requireLogin: { type: Boolean, default: false },
      limitOneResponse: { type: Boolean, default: false },
      confirmationMessage: {
        type: String,
        default: "Your response has been recorded.",
      },
    },
    folderId: { type: String, default: null, index: true },
    trashedAt: { type: Date, default: null, index: true },
    starred: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export interface IFormResponse extends MongooseDoc {
  formId: string;
  respondentEmail: string;
  respondentName: string;
  answers: Record<string, string | string[]>;
  submittedAt: Date;
}

const FormResponseSchema = new Schema<IFormResponse>(
  {
    formId: { type: String, required: true, index: true },
    respondentEmail: { type: String, default: "", lowercase: true, trim: true },
    respondentName: { type: String, default: "" },
    answers: { type: Schema.Types.Mixed, default: {} },
    submittedAt: { type: Date, default: Date.now, index: true },
  },
  { minimize: false }
);

if (models.WorkspaceForm && !models.WorkspaceForm.schema.path("published")) {
  mongoose.deleteModel("WorkspaceForm");
}
if (models.FormResponse && !models.FormResponse.schema.path("answers")) {
  mongoose.deleteModel("FormResponse");
}

export const WorkspaceForm =
  models.WorkspaceForm || model<IWorkspaceForm>("WorkspaceForm", WorkspaceFormSchema);

export const FormResponse =
  models.FormResponse || model<IFormResponse>("FormResponse", FormResponseSchema);
