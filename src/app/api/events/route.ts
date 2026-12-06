import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { CalendarEventModel } from "@/models/Event";
import { sendCalendarInviteEmail } from "@/lib/mailer";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const monthPrefix = req.nextUrl.searchParams.get("month");
    const ownershipFilter = {
      $or: [{ ownerId: user.id }, { guests: user.email }],
    };
    const filter = monthPrefix
      ? { $and: [ownershipFilter, { date: { $regex: `^${monthPrefix}` } }] }
      : ownershipFilter;

    const events = await CalendarEventModel.find(filter)
      .sort({ date: 1, startTime: 1 })
      .lean();

    return NextResponse.json({ events });
  } catch {
    return NextResponse.json({ error: "Failed to fetch events" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json();

    const guests: string[] = Array.isArray(body.guests)
      ? body.guests.map((g: string) => String(g).trim().toLowerCase()).filter(Boolean)
      : [];

    const event = await CalendarEventModel.create({
      ownerId: user.id,
      title: body.title,
      date: body.date,
      endDate: body.endDate || "",
      time: body.time || body.startTime || "09:00 AM",
      startTime: body.startTime || "09:00",
      endTime: body.endTime || "10:00",
      allDay: Boolean(body.allDay),
      tag: body.tag || "Work",
      recurrence: body.recurrence || "none",
      location: body.location || "",
      meetCode: body.meetCode || "",
      guests,
      reminderMinutes: Number(body.reminderMinutes ?? 15),
      notes: body.notes || "",
      isBookingSlot: Boolean(body.isBookingSlot),
    });

    let emailSent = false;
    if (body.notifyGuests && guests.length > 0) {
      const origin =
        process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";
      const res = await sendCalendarInviteEmail({
        to: guests,
        title: event.title,
        date: event.date,
        timeRange: event.allDay ? "All day" : `${event.startTime} – ${event.endTime}`,
        location: event.location,
        meetUrl: event.meetCode ? `${origin}/meet/${event.meetCode}` : undefined,
        notes: event.notes,
      });
      emailSent = res.sent;
    }

    return NextResponse.json({ event, emailSent }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json();
    const { id, notifyGuests, ...updates } = body;
    if (!id) return NextResponse.json({ error: "Missing event ID" }, { status: 400 });

    if (Array.isArray(updates.guests)) {
      updates.guests = updates.guests
        .map((g: string) => String(g).trim().toLowerCase())
        .filter(Boolean);
    }

    const updated = await CalendarEventModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      updates,
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Event not found or not editable" }, { status: 404 });
    }

    let emailSent = false;
    if (notifyGuests && Array.isArray(updated.guests) && updated.guests.length > 0) {
      const origin =
        process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || "http://localhost:3000";
      const res = await sendCalendarInviteEmail({
        to: updated.guests,
        title: updated.title,
        date: updated.date,
        timeRange: updated.allDay ? "All day" : `${updated.startTime} – ${updated.endTime}`,
        location: updated.location,
        meetUrl: updated.meetCode ? `${origin}/meet/${updated.meetCode}` : undefined,
        notes: updated.notes,
      });
      emailSent = res.sent;
    }

    return NextResponse.json({ event: updated, emailSent });
  } catch {
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing event ID" }, { status: 400 });

    await CalendarEventModel.findOneAndDelete({ _id: id, ownerId: user.id });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 });
  }
}
