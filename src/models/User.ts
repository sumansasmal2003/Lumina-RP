import { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IUser extends MongooseDoc {
  name: string;
  email: string;
  passwordHash: string;
  avatarColor: string;
  emailVerified: boolean;
  otpCode?: string;
  otpExpiresAt?: Date;
  resetCode?: string;
  resetExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    avatarColor: { type: String, default: "#2563EB" },
    emailVerified: { type: Boolean, default: false },
    otpCode: { type: String, default: "" },
    otpExpiresAt: { type: Date },
    resetCode: { type: String, default: "" },
    resetExpiresAt: { type: Date },
  },
  { timestamps: true }
);

export const UserModel = models.User || model<IUser>("User", UserSchema);
