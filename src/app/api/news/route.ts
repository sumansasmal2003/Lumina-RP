import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { NewsPreferenceModel } from "@/models/News";
import { NewsArticle, NewsEditionId, NewsRelatedItem } from "@/types/workspace";

const EDITION_MAP: Record<NewsEditionId, { hl: string; gl: string; ceid: string }> = {
  "IN:en": { hl: "en-IN", gl: "IN", ceid: "IN:en" },
  "IN:hi": { hl: "hi", gl: "IN", ceid: "IN:hi" },
  "IN:bn": { hl: "bn", gl: "IN", ceid: "IN:bn" },
  "US:en": { hl: "en-US", gl: "US", ceid: "US:en" },
  "GB:en": { hl: "en-GB", gl: "GB", ceid: "GB:en" },
};

const VALID_TOPICS = new Set([
  "WORLD",
  "NATION",
  "BUSINESS",
  "TECHNOLOGY",
  "ENTERTAINMENT",
  "SPORTS",
  "SCIENCE",
  "HEALTH",
]);

function decodeEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .trim();
}

function extractTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeEntities(match[1]) : "";
}

function parseRelatedFromDescription(descHtml: string, mainTitle: string): NewsRelatedItem[] {
  const related: NewsRelatedItem[] = [];
  const liRegex =
    /<li[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<font[^>]*>([\s\S]*?)<\/font>)?[\s\S]*?<\/li>/gi;

  let m: RegExpExecArray | null;
  while ((m = liRegex.exec(descHtml)) !== null) {
    const link = decodeEntities(m[1]);
    const title = decodeEntities(m[2].replace(/<[^>]+>/g, ""));
    const source = decodeEntities((m[3] || "").replace(/<[^>]+>/g, ""));
    if (!title || title === mainTitle) continue;
    related.push({ title, link, source });
    if (related.length >= 3) break;
  }
  return related;
}

function parseRssXml(xml: string, categoryLabel: string): NewsArticle[] {
  const items: NewsArticle[] = [];
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches) {
    const rawTitle = extractTag(block, "title");
    const link = extractTag(block, "link");
    const pubDate = extractTag(block, "pubDate");
    const guid = extractTag(block, "guid") || link;
    const description = extractTag(block, "description");

    const sourceMatch = block.match(/<source(?:\s+url="([^"]*)")?[^>]*>([\s\S]*?)<\/source>/i);
    let source = sourceMatch ? decodeEntities(sourceMatch[2]) : "";
    const sourceUrl = sourceMatch?.[1] ? decodeEntities(sourceMatch[1]) : "";

    // Google News titles append " - Publisher"; strip it cleanly for display
    let cleanTitle = rawTitle;
    if (source && cleanTitle.endsWith(` - ${source}`)) {
      cleanTitle = cleanTitle.slice(0, -(source.length + 3)).trim();
    } else if (!source && cleanTitle.includes(" - ")) {
      const idx = cleanTitle.lastIndexOf(" - ");
      source = cleanTitle.slice(idx + 3).trim();
      cleanTitle = cleanTitle.slice(0, idx).trim();
    }

    if (!cleanTitle || !link) continue;

    items.push({
      id: guid,
      title: cleanTitle,
      link,
      source: source || "News",
      sourceUrl,
      pubDate,
      category: categoryLabel,
      related: parseRelatedFromDescription(description, cleanTitle),
    });

    if (items.length >= 40) break;
  }

  return items;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const sp = req.nextUrl.searchParams;
    const editionParam = (sp.get("edition") || "IN:en") as NewsEditionId;
    const edition = EDITION_MAP[editionParam] || EDITION_MAP["IN:en"];
    const localeQs = `hl=${encodeURIComponent(edition.hl)}&gl=${encodeURIComponent(
      edition.gl
    )}&ceid=${encodeURIComponent(edition.ceid)}`;

    const category = (sp.get("category") || "TOP").toUpperCase();
    const rawQuery = (sp.get("q") || "").trim();
    const when = sp.get("when") || "any"; // "1d" | "7d" | "any"
    const place = (sp.get("place") || "").trim();

    let feedUrl = `https://news.google.com/rss?${localeQs}`;
    let categoryLabel = "Top Stories";

    if (rawQuery) {
      const timeSuffix = when === "1d" || when === "7d" ? ` when:${when}` : "";
      feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
        `${rawQuery}${timeSuffix}`
      )}&${localeQs}`;
      categoryLabel = `Search: ${rawQuery}`;
    } else if (category === "LOCAL") {
      const targetPlace = place || "Kolkata";
      feedUrl = `https://news.google.com/rss/headlines/section/geo/${encodeURIComponent(
        targetPlace
      )}?${localeQs}`;
      categoryLabel = targetPlace;
    } else if (category === "FOLLOWING") {
      await connectDB();
      const pref = await NewsPreferenceModel.findOne({ ownerId: user.id }).lean();
      const topics =
        pref?.followedTopics && pref.followedTopics.length > 0
          ? pref.followedTopics
          : ["Technology", "Business"];
      const combinedQuery = topics
        .slice(0, 6)
        .map((t) => (t.includes(" ") ? `"${t}"` : t))
        .join(" OR ");
      feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
        `${combinedQuery} when:7d`
      )}&${localeQs}`;
      categoryLabel = "Following";
    } else if (VALID_TOPICS.has(category)) {
      feedUrl = `https://news.google.com/rss/headlines/section/topic/${category}?${localeQs}`;
      categoryLabel = category.charAt(0) + category.slice(1).toLowerCase();
    }

    const res = await fetch(feedUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": "WorksuiteNewsReader/1.0 (+https://localhost)",
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9",
      },
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Unable to reach news feed right now", articles: [] },
        { status: 502 }
      );
    }

    const xml = await res.text();
    const articles = parseRssXml(xml, categoryLabel);

    return NextResponse.json({
      articles,
      categoryLabel,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[GET /api/news]", err);
    return NextResponse.json(
      { error: "Failed to load news feed", articles: [] },
      { status: 500 }
    );
  }
}
