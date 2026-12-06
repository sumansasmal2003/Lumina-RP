import mongoose, { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IContact extends MongooseDoc {
  ownerId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  jobTitle: string;
  location: string;
  website: string;
  birthday: string;
  notes: string;
  avatarColor: string;
  labels: string[];
  starred: boolean;
  trashedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ContactSchema = new Schema<IContact>(
  {
    ownerId: { type: String, required: true, index: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, default: "", trim: true },
    email: { type: String, default: "", lowercase: true, trim: true, index: true },
    phone: { type: String, default: "", trim: true },
    company: { type: String, default: "", trim: true },
    jobTitle: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    birthday: { type: String, default: "", trim: true },
    notes: { type: String, default: "" },
    avatarColor: { type: String, default: "#2563EB" },
    labels: { type: [String], default: [] },
    starred: { type: Boolean, default: false, index: true },
    trashedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

if (models.Contact && !models.Contact.schema.path("avatarColor")) {
  mongoose.deleteModel("Contact");
}

export const ContactModel =
  models.Contact || model<IContact>("Contact", ContactSchema);
