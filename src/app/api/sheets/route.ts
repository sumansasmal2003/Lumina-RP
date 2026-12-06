import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Spreadsheet } from "@/models/Spreadsheet";
import { getCurrentUser } from "@/lib/auth";
import { resolveResourceAccess } from "@/lib/accessControl";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const scope = req.nextUrl.searchParams.get("scope") || "all";

    const filter =
      scope === "owned"
        ? { ownerId: user.id }
        : scope === "shared"
        ? {
            ownerId: { $ne: user.id },
            "sharing.collaborators.email": user.email,
          }
        : {
            $or: [
              { ownerId: user.id },
              { "sharing.collaborators.email": user.email },
            ],
          };

    const rawSheets = await Spreadsheet.find(filter).sort({ updatedAt: -1 }).lean();
    const sheets = rawSheets.map((sheet) => ({
      ...sheet,
      accessRole: resolveResourceAccess(sheet, user),
    }));

    return NextResponse.json({ sheets });
  } catch {
    return NextResponse.json({ error: "Failed to fetch spreadsheets" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json();

    const created = await Spreadsheet.create({
      ownerId: user.id,
      ownerName: user.name,
      ownerEmail: user.email,
      title: body.title || "Untitled spreadsheet",
      cells: body.cells || {},
      tabs: body.tabs || [],
      starred: Boolean(body.starred),
    });

    return NextResponse.json(
      { sheet: { ...created.toObject(), accessRole: "owner" } },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to create spreadsheet" }, { status: 500 });
  }
}
