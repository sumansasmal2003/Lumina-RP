import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { WorkspaceDocument } from "@/models/Document";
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

    const rawDocs = await WorkspaceDocument.find(filter)
      .sort({ updatedAt: -1 })
      .lean();

    const docs = rawDocs.map((doc) => ({
      ...doc,
      accessRole: resolveResourceAccess(doc, user),
    }));

    return NextResponse.json({ docs });
  } catch (err) {
    console.error("[GET /api/docs]", err);
    return NextResponse.json(
      {
        error: "Failed to fetch documents",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));

    const created = await WorkspaceDocument.create({
      ownerId: user.id,
      ownerName: user.name,
      ownerEmail: user.email,
      title: body.title || "Untitled document",
      content: body.content || "<p></p>",
      ...(body.contentJson ? { contentJson: body.contentJson } : {}),
      wordCount: Number(body.wordCount || 0),
      starred: Boolean(body.starred),
      pageSetup: body.pageSetup || { size: "A4", margins: "normal" },
    });

    return NextResponse.json(
      { doc: { ...created.toObject(), accessRole: "owner" } },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/docs]", err);
    return NextResponse.json(
      {
        error: "Failed to create document",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
