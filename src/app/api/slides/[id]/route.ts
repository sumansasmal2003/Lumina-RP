import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { PresentationModel } from "@/models/Presentation";
import { WorkspaceFolder } from "@/models/Folder";
import { getCurrentUser } from "@/lib/auth";
import { resolveResourceAccess } from "@/lib/accessControl";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const deck = await PresentationModel.findById(id).lean();
    if (!deck) return NextResponse.json({ error: "Presentation not found" }, { status: 404 });

    const role = resolveResourceAccess(deck, user);
    if (role === "none") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (deck.trashedAt && role !== "owner") {
      return NextResponse.json({ error: "Presentation is in trash" }, { status: 404 });
    }

    return NextResponse.json({ deck: { ...deck, accessRole: role } });
  } catch (err) {
    console.error("[GET /api/slides/[id]]", err);
    return NextResponse.json({ error: "Failed to load presentation" }, { status: 500 });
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
    const existing = await PresentationModel.findById(id).lean();
    if (!existing) {
      return NextResponse.json({ error: "Presentation not found" }, { status: 404 });
    }

    const role = resolveResourceAccess(existing, user);
    if (role === "none" || role === "viewer") {
      return NextResponse.json({ error: "View-only access" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const allowedFields =
      role === "commenter"
        ? ["comments"]
        : ["title", "themeId", "slides", "comments", "starred"];

    const updateFields: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (body[key] !== undefined) updateFields[key] = body[key];
    }

    if (role === "owner") {
      if (body.folderId !== undefined) updateFields.folderId = body.folderId || null;
      if (body.trashedAt !== undefined) {
        if (body.trashedAt === null) {
          updateFields.trashedAt = null;
          const targetFolderId =
            body.folderId !== undefined ? body.folderId : existing.folderId;
          if (targetFolderId) {
            const parentFolder = await WorkspaceFolder.findOne({
              _id: targetFolderId,
              ownerId: user.id,
            }).lean();
            if (!parentFolder || parentFolder.trashedAt) {
              updateFields.folderId = null;
            }
          }
        } else {
          updateFields.trashedAt = new Date(body.trashedAt);
        }
      }
    }

    const updated = await PresentationModel.findByIdAndUpdate(id, updateFields, {
      new: true,
    }).lean();

    return NextResponse.json({ deck: { ...updated, accessRole: role } });
  } catch (err) {
    console.error("[PATCH /api/slides/[id]]", err);
    return NextResponse.json({ error: "Failed to update presentation" }, { status: 500 });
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
    const deck = await PresentationModel.findById(id).lean();
    if (!deck) return NextResponse.json({ error: "Presentation not found" }, { status: 404 });

    if (String(deck.ownerId) !== user.id) {
      return NextResponse.json(
        { error: "Only the owner can delete this presentation" },
        { status: 403 }
      );
    }

    const permanent = req.nextUrl.searchParams.get("permanent") === "true";
    if (permanent) {
      await PresentationModel.findByIdAndDelete(id);
      return NextResponse.json({ deleted: true, permanent: true });
    }

    const now = new Date();
    await PresentationModel.findByIdAndUpdate(id, { trashedAt: now });
    return NextResponse.json({ trashed: true, trashedAt: now.toISOString() });
  } catch (err) {
    console.error("[DELETE /api/slides/[id]]", err);
    return NextResponse.json({ error: "Failed to delete presentation" }, { status: 500 });
  }
}
