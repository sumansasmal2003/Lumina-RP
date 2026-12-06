import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { WorkspaceFolder } from "@/models/Folder";
import { WorkspaceDocument } from "@/models/Document";
import { Spreadsheet } from "@/models/Spreadsheet";
import { getCurrentUser } from "@/lib/auth";

async function collectDescendantFolderIds(
  rootId: string,
  ownerId: string
): Promise<string[]> {
  const all = await WorkspaceFolder.find({ ownerId }).select("_id parentId").lean();
  const byParent = new Map<string, string[]>();
  for (const f of all) {
    const p = f.parentId ? String(f.parentId) : "__root__";
    const list = byParent.get(p) ?? [];
    list.push(String(f._id));
    byParent.set(p, list);
  }

  const collected: string[] = [rootId];
  const queue: string[] = [rootId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const childId of byParent.get(curr) ?? []) {
      collected.push(childId);
      queue.push(childId);
    }
  }
  return collected;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const folders = await WorkspaceFolder.find({ ownerId: user.id })
      .sort({ name: 1 })
      .lean();

    return NextResponse.json({ folders });
  } catch (err) {
    console.error("[GET /api/folders]", err);
    return NextResponse.json({ error: "Failed to load folders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Folder name is required" }, { status: 400 });
    }

    const folder = await WorkspaceFolder.create({
      ownerId: user.id,
      name,
      parentId: body.parentId || null,
      color: body.color || "#64748B",
      starred: false,
      trashedAt: null,
    });

    return NextResponse.json({ folder }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/folders]", err);
    return NextResponse.json({ error: "Failed to create folder" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "Missing folder ID" }, { status: 400 });

    const existing = await WorkspaceFolder.findOne({ _id: id, ownerId: user.id });
    if (!existing) return NextResponse.json({ error: "Folder not found" }, { status: 404 });

    // Prevent circular folder nesting when moving
    if (body.parentId !== undefined) {
      const targetParent = body.parentId || null;
      if (targetParent) {
        const descendants = await collectDescendantFolderIds(id, user.id);
        if (descendants.includes(String(targetParent))) {
          return NextResponse.json(
            { error: "Cannot move a folder inside itself" },
            { status: 400 }
          );
        }
      }
      existing.parentId = targetParent;
    }

    if (body.name !== undefined && String(body.name).trim()) {
      existing.name = String(body.name).trim();
    }
    if (body.color !== undefined) existing.color = String(body.color);
    if (body.starred !== undefined) existing.starred = Boolean(body.starred);

    // Handle cascading Soft Trash or Restore
    if (body.trashedAt !== undefined) {
      const targetIds = await collectDescendantFolderIds(id, user.id);
      const nextTrashDate = body.trashedAt ? new Date(body.trashedAt) : null;

      // If restoring and parent folder is missing or still trashed, restore to My Drive root
      if (nextTrashDate === null && existing.parentId) {
        const parent = await WorkspaceFolder.findOne({
          _id: existing.parentId,
          ownerId: user.id,
        }).lean();
        if (!parent || parent.trashedAt) {
          existing.parentId = null;
        }
      }

      existing.trashedAt = nextTrashDate;
      await existing.save();

      await Promise.all([
        WorkspaceFolder.updateMany(
          { _id: { $in: targetIds.slice(1) }, ownerId: user.id },
          { $set: { trashedAt: nextTrashDate } }
        ),
        WorkspaceDocument.updateMany(
          { folderId: { $in: targetIds }, ownerId: user.id },
          { $set: { trashedAt: nextTrashDate } }
        ),
        Spreadsheet.updateMany(
          { folderId: { $in: targetIds }, ownerId: user.id },
          { $set: { trashedAt: nextTrashDate } }
        ),
      ]);

      return NextResponse.json({
        folder: existing.toObject(),
        affectedFolderIds: targetIds,
        trashedAt: nextTrashDate ? nextTrashDate.toISOString() : null,
      });
    }

    await existing.save();
    return NextResponse.json({ folder: existing.toObject() });
  } catch (err) {
    console.error("[PATCH /api/folders]", err);
    return NextResponse.json({ error: "Failed to update folder" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const id = req.nextUrl.searchParams.get("id");
    const permanent = req.nextUrl.searchParams.get("permanent") === "true";
    if (!id) return NextResponse.json({ error: "Missing folder ID" }, { status: 400 });

    const existing = await WorkspaceFolder.findOne({ _id: id, ownerId: user.id }).lean();
    if (!existing) return NextResponse.json({ error: "Folder not found" }, { status: 404 });

    const targetIds = await collectDescendantFolderIds(id, user.id);

    if (permanent) {
      await Promise.all([
        WorkspaceFolder.deleteMany({ _id: { $in: targetIds }, ownerId: user.id }),
        WorkspaceDocument.deleteMany({ folderId: { $in: targetIds }, ownerId: user.id }),
        Spreadsheet.deleteMany({ folderId: { $in: targetIds }, ownerId: user.id }),
      ]);
      return NextResponse.json({ deleted: true, permanent: true, affectedFolderIds: targetIds });
    }

    const now = new Date();
    await Promise.all([
      WorkspaceFolder.updateMany(
        { _id: { $in: targetIds }, ownerId: user.id },
        { $set: { trashedAt: now } }
      ),
      WorkspaceDocument.updateMany(
        { folderId: { $in: targetIds }, ownerId: user.id },
        { $set: { trashedAt: now } }
      ),
      Spreadsheet.updateMany(
        { folderId: { $in: targetIds }, ownerId: user.id },
        { $set: { trashedAt: now } }
      ),
    ]);

    return NextResponse.json({
      trashed: true,
      trashedAt: now.toISOString(),
      affectedFolderIds: targetIds,
    });
  } catch (err) {
    console.error("[DELETE /api/folders]", err);
    return NextResponse.json({ error: "Failed to delete folder" }, { status: 500 });
  }
}
