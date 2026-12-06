import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { FormResponse, WorkspaceForm } from "@/models/Form";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const form = await WorkspaceForm.findOne({ _id: id, ownerId: user.id }).lean();
    if (!form) return NextResponse.json({ error: "Form not found" }, { status: 404 });

    const responseCount = await FormResponse.countDocuments({ formId: id });
    return NextResponse.json({ form: { ...form, responseCount } });
  } catch (err) {
    console.error("[GET /api/forms/[id]]", err);
    return NextResponse.json({ error: "Failed to load form" }, { status: 500 });
  }
}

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
      "title",
      "description",
      "themeColor",
      "theme",
      "published",
      "questions",
      "settings",
      "starred",
      "folderId",
      "trashedAt",
    ];
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }

    if (body.theme?.color && body.themeColor === undefined) {
      updates.themeColor = body.theme.color;
    }

    const updated = await WorkspaceForm.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      updates,
      { new: true }
    ).lean();

    if (!updated) return NextResponse.json({ error: "Form not found" }, { status: 404 });
    const responseCount = await FormResponse.countDocuments({ formId: id });

    return NextResponse.json({ form: { ...updated, responseCount } });
  } catch (err) {
    console.error("[PATCH /api/forms/[id]]", err);
    return NextResponse.json({ error: "Failed to save form" }, { status: 500 });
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

    const existing = await WorkspaceForm.findOne({ _id: id, ownerId: user.id }).lean();
    if (!existing) return NextResponse.json({ error: "Form not found" }, { status: 404 });

    if (permanent) {
      await Promise.all([
        WorkspaceForm.deleteOne({ _id: id, ownerId: user.id }),
        FormResponse.deleteMany({ formId: id }),
      ]);
      return NextResponse.json({ deleted: true, permanent: true });
    }

    const now = new Date();
    await WorkspaceForm.updateOne({ _id: id, ownerId: user.id }, { trashedAt: now });
    return NextResponse.json({ trashed: true, trashedAt: now.toISOString() });
  } catch (err) {
    console.error("[DELETE /api/forms/[id]]", err);
    return NextResponse.json({ error: "Failed to delete form" }, { status: 500 });
  }
}
