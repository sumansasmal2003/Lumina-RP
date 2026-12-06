import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { NewsPreferenceModel } from "@/models/News";

async function getOrCreatePref(ownerId: string) {
  let pref = await NewsPreferenceModel.findOne({ ownerId });
  if (!pref) {
    pref = await NewsPreferenceModel.create({ ownerId });
  }
  return pref;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const pref = await getOrCreatePref(user.id);
    return NextResponse.json({ preferences: pref.toObject() });
  } catch (err) {
    console.error("[GET /api/news/preferences]", err);
    return NextResponse.json({ error: "Failed to load preferences" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const pref = await getOrCreatePref(user.id);
    const body = await req.json().catch(() => ({}));

    if (
      body.edition &&
      ["IN:en", "IN:hi", "IN:bn", "US:en", "GB:en"].includes(body.edition)
    ) {
      pref.edition = body.edition;
    }

    if (typeof body.localPlace === "string" && body.localPlace.trim()) {
      pref.localPlace = body.localPlace.trim().slice(0, 60);
    }

    if (typeof body.addTopic === "string") {
      const clean = body.addTopic.trim().slice(0, 40);
      if (
        clean &&
        !pref.followedTopics.some((t) => t.toLowerCase() === clean.toLowerCase())
      ) {
        pref.followedTopics.unshift(clean);
      }
    }

    if (typeof body.removeTopic === "string") {
      const target = body.removeTopic.trim().toLowerCase();
      pref.followedTopics = pref.followedTopics.filter(
        (t) => t.toLowerCase() !== target
      );
    }

    if (body.toggleSave?.id && body.toggleSave?.title) {
      const item = body.toggleSave;
      const exists = pref.savedArticles.some((a) => a.id === item.id);
      if (exists) {
        pref.savedArticles = pref.savedArticles.filter((a) => a.id !== item.id);
      } else {
        pref.savedArticles.unshift({
          id: String(item.id),
          title: String(item.title),
          link: String(item.link || ""),
          source: String(item.source || "News"),
          sourceUrl: String(item.sourceUrl || ""),
          pubDate: String(item.pubDate || ""),
          savedAt: new Date().toISOString(),
        });
      }
    }

    await pref.save();
    return NextResponse.json({ preferences: pref.toObject() });
  } catch (err) {
    console.error("[PATCH /api/news/preferences]", err);
    return NextResponse.json({ error: "Failed to save preferences" }, { status: 500 });
  }
}
