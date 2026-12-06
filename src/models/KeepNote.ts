import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IKeepNote extends MongooseDoc {
  ownerId: string;
  title: string;
  content: string;
  isChecklist: boolean;
  checklist: {
    id: string;
    text: string;
    checked: boolean;
  }[];
  color: string;
  pinned: boolean;
  archived: boolean;
  labels: string[];
  reminderAt?: Date | null;
  imageUrl: string;
  trashedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ChecklistItemSubSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, default: "" },
    checked: { type: Boolean, default: false },
  },
  { _id: false }
);

const KeepNoteSchema = new Schema<IKeepNote>(
  {
    ownerId: { type: String, required: true, index: true },
    title: { type: String, default: "", trim: true },
    content: { type: String, default: "" },
    isChecklist: { type: Boolean, default: false },
    checklist: { type: [ChecklistItemSubSchema], default: [] },
    color: { type: String, default: "#FFFFFF" },
    pinned: { type: Boolean, default: false, index: true },
    archived: { type: Boolean, default: false, index: true },
    labels: { type: [String], default: [] },
    reminderAt: { type: Date, default: null },
    imageUrl: { type: String, default: "" },
    trashedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

if (models.KeepNote && !models.KeepNote.schema.path("isChecklist")) {
  mongoose.deleteModel("KeepNote");
}

export const KeepNoteModel =
  models.KeepNote || model<IKeepNote>("KeepNote", KeepNoteSchema);
