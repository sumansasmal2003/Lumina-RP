import { Schema, model, models, Document as MongooseDoc } from "mongoose";

export interface IEvent extends MongooseDoc {
  title: string;
  date: string;
  endDate?: string;
  time: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  tag: "Work" | "Meeting" | "Personal" | "Holiday";
  recurrence: "none" | "daily" | "weekly" | "monthly";
  location?: string;
  meetCode?: string;
  guests: string[];
  reminderMinutes: number;
  notes?: string;
  isBookingSlot: boolean;
  ownerId: { type: String, required: true, index: true },
}

const EventSchema = new Schema<IEvent>(
  {
    title: { type: String, required: true, trim: true },
    date: { type: String, required: true, index: true },
    endDate: { type: String, default: "" },
    time: { type: String, default: "09:00 AM" },
    startTime: { type: String, default: "09:00" },
    endTime: { type: String, default: "10:00" },
    allDay: { type: Boolean, default: false },
    tag: {
      type: String,
      enum: ["Work", "Meeting", "Personal", "Holiday"],
      default: "Work",
    },
    recurrence: {
      type: String,
      enum: ["none", "daily", "weekly", "monthly"],
      default: "none",
    },
    location: { type: String, default: "" },
    meetCode: { type: String, default: "" },
    guests: { type: [String], default: [] },
    reminderMinutes: { type: Number, default: 15 },
    notes: { type: String, default: "" },
    isBookingSlot: { type: Boolean, default: false },
    ownerId: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

if (models.CalendarEvent && !models.CalendarEvent.schema.path("startTime")) {
  delete models.CalendarEvent;
}

if (models.CalendarEvent && !models.CalendarEvent.schema.path("ownerId")) {
  delete models.CalendarEvent;
}

export const CalendarEventModel =
  models.CalendarEvent || model<IEvent>("CalendarEvent", EventSchema);
