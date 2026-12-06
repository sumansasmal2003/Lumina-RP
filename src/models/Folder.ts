import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IFolder extends MongooseDoc {
  ownerId: string;
  name: string;
  parentId: string | null;
  color: string;
  starred: boolean;
  trashedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const FolderSchema = new Schema<IFolder>(
  {
    ownerId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    parentId: { type: String, default: null, index: true },
    color: { type: String, default: "#64748B" },
    starred: { type: Boolean, default: false },
    trashedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

if (models.WorkspaceFolder && !models.WorkspaceFolder.schema.path("trashedAt")) {
  mongoose.deleteModel("WorkspaceFolder");
}

export const WorkspaceFolder =
  models.WorkspaceFolder || model<IFolder>("WorkspaceFolder", FolderSchema);
