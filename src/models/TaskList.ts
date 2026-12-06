import { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface ITaskList extends MongooseDoc {
  name: string;
  isDefault: boolean;
  order: number;
  ownerId: { type: String, required: true, index: true },
}

const TaskListSchema = new Schema<ITaskList>(
  {
    name: { type: String, required: true, trim: true },
    isDefault: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    ownerId: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

if (models.TaskList && !models.TaskList.schema.path("ownerId")) delete models.TaskList;

export const TaskListModel =
  models.TaskList || model<ITaskList>("TaskList", TaskListSchema);
