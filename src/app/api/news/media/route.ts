import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { resolveBatchNewsMedia } from "@/lib/newsMedia";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const rawItems = Array.isArray(body.items) ? body.items : [];

    // Cap to 8 items per request to keep latency low and avoid upstream rate limits
    const items = rawItems
      .filter(
        (it: { id?: string; link?: string }) =>
          typeof it?.id === "string" && typeof it?.link === "string"
      )
      .slice(0, 8)
      .map((it: { id: string; link: string }) => ({
        id: it.id,
        link: it.link,
      }));

    if (items.length === 0) {
      return NextResponse.json({ media: {} });
    }

    const media = await resolveBatchNewsMedia(items);
    return NextResponse.json({ media });
  } catch (err) {
    console.error("[POST /api/news/media]", err);
    return NextResponse.json({ media: {} }, { status: 500 });
  }
}
