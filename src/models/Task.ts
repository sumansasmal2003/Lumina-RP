import { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface ITask extends MongooseDoc {
  listId?: string;
  title: string;
  details?: string;
  priority: "Low" | "Medium" | "High";
  completed: boolean;
  completedAt?: string;
  starred: boolean;
  dueDate: string;
  dueTime?: string;
  deadline?: string;
  recurrence: "none" | "daily" | "weekly" | "monthly";
  subtasks: { id: string; title: string; completed: boolean }[];
  attachments: {
    id: string;
    type: "doc" | "sheet" | "link";
    label: string;
    targetId?: string;
    url?: string;
  }[];
  order: number;
  ownerId: { type: String, required: true, index: true },
}

const SubtaskSubSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const AttachmentSubSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ["doc", "sheet", "link"], required: true },
    label: { type: String, required: true },
    targetId: { type: String, default: "" },
    url: { type: String, default: "" },
  },
  { _id: false }
);

const TaskSchema = new Schema<ITask>(
  {
    listId: { type: String, default: "", index: true },
    title: { type: String, required: true, trim: true },
    details: { type: String, default: "" },
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    completed: { type: Boolean, default: false, index: true },
    completedAt: { type: String, default: "" },
    starred: { type: Boolean, default: false, index: true },
    dueDate: { type: String, default: "" },
    dueTime: { type: String, default: "" },
    deadline: { type: String, default: "" },
    recurrence: {
      type: String,
      enum: ["none", "daily", "weekly", "monthly"],
      default: "none",
    },
    subtasks: { type: [SubtaskSubSchema], default: [] },
    attachments: { type: [AttachmentSubSchema], default: [] },
    order: { type: Number, default: 0 },
    ownerId: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

if (models.Task && !models.Task.schema.path("subtasks")) {
  delete models.Task;
}

if (models.Task && !models.Task.schema.path("ownerId")) delete models.Task;

export const TaskModel = models.Task || model<ITask>("Task", TaskSchema);
