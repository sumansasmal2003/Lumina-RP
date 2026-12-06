import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { WorkspaceFolder } from "@/models/Folder";
import { WorkspaceDocument } from "@/models/Document";
import { Spreadsheet } from "@/models/Spreadsheet";
import { getCurrentUser } from "@/lib/auth";

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const trashFilter = { ownerId: user.id, trashedAt: { $ne: null } };

    await Promise.all([
      WorkspaceFolder.deleteMany(trashFilter),
      WorkspaceDocument.deleteMany(trashFilter),
      Spreadsheet.deleteMany(trashFilter),
    ]);

    return NextResponse.json({ emptied: true });
  } catch (err) {
    console.error("[DELETE /api/trash/empty]", err);
    return NextResponse.json({ error: "Failed to empty trash" }, { status: 500 });
  }
}
