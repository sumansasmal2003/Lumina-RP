import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { ContactModel } from "@/models/Contact";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));

    const allowed = [
      "firstName",
      "lastName",
      "email",
      "phone",
      "company",
      "jobTitle",
      "location",
      "website",
      "birthday",
      "notes",
      "avatarColor",
      "labels",
      "starred",
      "trashedAt",
    ];
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }

    if (typeof updates.email === "string") {
      updates.email = updates.email.trim().toLowerCase();
    }

    const updated = await ContactModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      updates,
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }
    return NextResponse.json({ contact: updated });
  } catch (err) {
    console.error("[PATCH /api/contacts/[id]]", err);
    return NextResponse.json({ error: "Failed to update contact" }, { status: 500 });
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
    const permanent = req.nextUrl.searchParams.get("permanent") === "true";

    if (id === "empty-trash") {
      await ContactModel.deleteMany({
        ownerId: user.id,
        trashedAt: { $ne: null },
      });
      return NextResponse.json({ emptied: true });
    }

    const existing = await ContactModel.findOne({ _id: id, ownerId: user.id }).lean();
    if (!existing) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    if (permanent) {
      await ContactModel.deleteOne({ _id: id, ownerId: user.id });
      return NextResponse.json({ deleted: true, permanent: true });
    }

    const now = new Date();
    const updated = await ContactModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      { trashedAt: now, starred: false },
      { new: true }
    ).lean();

    return NextResponse.json({ contact: updated });
  } catch (err) {
    console.error("[DELETE /api/contacts/[id]]", err);
    return NextResponse.json({ error: "Failed to delete contact" }, { status: 500 });
  }
}
