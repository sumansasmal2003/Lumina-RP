import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Spreadsheet } from "@/models/Spreadsheet";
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
    const sheet = await Spreadsheet.findById(id).lean();
    if (!sheet) return NextResponse.json({ error: "Spreadsheet not found" }, { status: 404 });

    const role = resolveResourceAccess(sheet, user);
    if (role === "none") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    if (sheet.trashedAt && role !== "owner") {
      return NextResponse.json({ error: "Spreadsheet is in trash" }, { status: 404 });
    }

    return NextResponse.json({ sheet: { ...sheet, accessRole: role } });
  } catch (err) {
    console.error("[GET /api/sheets/[id]]", err);
    return NextResponse.json({ error: "Failed to load spreadsheet" }, { status: 500 });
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
    const existing = await Spreadsheet.findById(id).lean();
    if (!existing) return NextResponse.json({ error: "Spreadsheet not found" }, { status: 404 });

    const role = resolveResourceAccess(existing, user);
    if (role === "none" || role === "viewer") {
      return NextResponse.json({ error: "View-only access" }, { status: 403 });
    }

    if (existing.trashedAt && role !== "owner") {
      return NextResponse.json({ error: "Spreadsheet is in trash" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const allowedFields =
      role === "commenter"
        ? ["comments"]
        : ["title", "cells", "tabs", "comments", "starred"];

    const updateFields: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (body[key] !== undefined) updateFields[key] = body[key];
    }

    // Owner-only Drive organization (folder move & trash/restore)
    if (role === "owner") {
      if (body.folderId !== undefined) {
        updateFields.folderId = body.folderId || null;
      }

      if (body.trashedAt !== undefined) {
        if (body.trashedAt === null) {
          updateFields.trashedAt = null;

          // If the original parent folder was deleted or is still trashed, restore to My Drive root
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

    const updated = await Spreadsheet.findByIdAndUpdate(id, updateFields, {
      new: true,
    }).lean();

    return NextResponse.json({ sheet: { ...updated, accessRole: role } });
  } catch (err) {
    console.error("[PATCH /api/sheets/[id]]", err);
    return NextResponse.json({ error: "Failed to update spreadsheet" }, { status: 500 });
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
    const sheet = await Spreadsheet.findById(id).lean();
    if (!sheet) return NextResponse.json({ error: "Spreadsheet not found" }, { status: 404 });

    if (String(sheet.ownerId) !== user.id) {
      return NextResponse.json(
        { error: "Only the spreadsheet owner can delete this file" },
        { status: 403 }
      );
    }

    const permanent = req.nextUrl.searchParams.get("permanent") === "true";

    if (permanent) {
      await Spreadsheet.findByIdAndDelete(id);
      return NextResponse.json({ deleted: true, permanent: true });
    }

    const now = new Date();
    await Spreadsheet.findByIdAndUpdate(id, { trashedAt: now });
    return NextResponse.json({ trashed: true, trashedAt: now.toISOString() });
  } catch (err) {
    console.error("[DELETE /api/sheets/[id]]", err);
    return NextResponse.json({ error: "Failed to delete spreadsheet" }, { status: 500 });
  }
}
