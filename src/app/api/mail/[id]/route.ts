import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { MailModel } from "@/models/Mail";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const ownerEmail = user.email.toLowerCase();
    const body = await req.json().catch(() => ({}));

    const allowed = [
      "folder",
      "isRead",
      "starred",
      "labels",
      "snoozedUntil",
      "trashedAt",
    ];
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }

    if (updates.folder === "trash") {
      updates.trashedAt = new Date();
      updates.snoozedUntil = null;
    } else if (updates.folder && updates.folder !== "trash") {
      updates.trashedAt = null;
      if (updates.folder !== "snoozed") updates.snoozedUntil = null;
    }

    if (body.snoozedUntil) {
      updates.folder = "snoozed";
      updates.snoozedUntil = new Date(body.snoozedUntil);
    }

    const updated = await MailModel.findOneAndUpdate(
      { _id: id, ownerEmail },
      updates,
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Email not found" }, { status: 404 });
    }
    return NextResponse.json({ email: updated });
  } catch (err) {
    console.error("[PATCH /api/mail/[id]]", err);
    return NextResponse.json({ error: "Failed to update email" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const ownerEmail = user.email.toLowerCase();
    const permanent = req.nextUrl.searchParams.get("permanent") === "true";

    if (id === "empty-trash") {
      await MailModel.deleteMany({ ownerEmail, folder: "trash" });
      return NextResponse.json({ emptied: true });
    }

    const existing = await MailModel.findOne({ _id: id, ownerEmail }).lean();
    if (!existing) {
      return NextResponse.json({ error: "Email not found" }, { status: 404 });
    }

    if (permanent || existing.folder === "trash" || existing.folder === "drafts") {
      await MailModel.deleteOne({ _id: id, ownerEmail });
      return NextResponse.json({ deleted: true, permanent: true });
    }

    const updated = await MailModel.findOneAndUpdate(
      { _id: id, ownerEmail },
      { folder: "trash", trashedAt: new Date(), snoozedUntil: null },
      { new: true }
    ).lean();

    return NextResponse.json({ email: updated });
  } catch (err) {
    console.error("[DELETE /api/mail/[id]]", err);
    return NextResponse.json({ error: "Failed to delete email" }, { status: 500 });
  }
}
