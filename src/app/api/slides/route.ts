import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { PresentationModel } from "@/models/Presentation";
import { getCurrentUser } from "@/lib/auth";
import { resolveResourceAccess } from "@/lib/accessControl";
import { createSlideFromLayout } from "@/components/workspace/slides/slideThemes";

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
            trashedAt: null,
          }
        : {
            $or: [
              { ownerId: user.id },
              { "sharing.collaborators.email": user.email, trashedAt: null },
            ],
          };

    const rawDecks = await PresentationModel.find(filter)
      .sort({ updatedAt: -1 })
      .lean();

    const decks = rawDecks.map((deck) => ({
      ...deck,
      accessRole: resolveResourceAccess(deck, user),
    }));

    return NextResponse.json({ decks });
  } catch (err) {
    console.error("[GET /api/slides]", err);
    return NextResponse.json({ error: "Failed to fetch presentations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));
    const themeId = body.themeId || "clean-light";
    const initialSlides =
      Array.isArray(body.slides) && body.slides.length > 0
        ? body.slides
        : [createSlideFromLayout("title", themeId)];

    const created = await PresentationModel.create({
      ownerId: user.id,
      ownerName: user.name,
      ownerEmail: user.email,
      title: body.title || "Untitled presentation",
      themeId,
      slides: initialSlides,
      folderId: body.folderId || null,
      trashedAt: null,
      starred: Boolean(body.starred),
    });

    return NextResponse.json(
      { deck: { ...created.toObject(), accessRole: "owner" } },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/slides]", err);
    return NextResponse.json({ error: "Failed to create presentation" }, { status: 500 });
  }
}
