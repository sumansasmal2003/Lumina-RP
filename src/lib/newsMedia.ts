import { NewsVideoType } from "@/types/workspace";

export interface NewsMediaMeta {
  resolvedUrl: string;
  imageUrl?: string;
  videoUrl?: string;
  videoType?: NewsVideoType;
}

type UrlMap = Map<string, string>;
type MediaBatchResult = Record<string, NewsMediaMeta>;

interface CacheEntry {
  data: NewsMediaMeta;
  expiresAt: number;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const mediaCache = new Map<string, CacheEntry>();

function getCached(key: string): NewsMediaMeta | null {
  const hit = mediaCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    mediaCache.delete(key);
    return null;
  }
  return hit.data;
}

function setCached(key: string, data: NewsMediaMeta) {
  if (mediaCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = mediaCache.keys().next().value;
    if (oldest) mediaCache.delete(oldest);
  }
  mediaCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

function isSafePublicUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "::1" ||
      h.startsWith("10.") ||
      h.startsWith("192.168.") ||
      h.endsWith(".local")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function extractGoogleArticleId(url: string): string | null {
  try {
    const u = new URL(url);
    if (!u.hostname.endsWith("news.google.com")) return null;
    const match = u.pathname.match(/\/(?:articles|read)\/([^/?#]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function tryLegacyBase64Decode(articleId: string): string | null {
  try {
    const normalized = articleId.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = Buffer.from(normalized, "base64").toString("latin1");
    if (decoded.includes("AU_yqL")) return null;
    const urlMatch = decoded.match(/https?:\/\/[^\x00-\x1f\x7f-\xff"'<>\\\s]+/);
    return urlMatch && isSafePublicUrl(urlMatch[0]) ? urlMatch[0] : null;
  } catch {
    return null;
  }
}

function extractYouTubeId(url: string): string | null {
  const m =
    url.match(
      /(?:youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    ) || url.match(/youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

async function batchDecodeGoogleNewsUrls(
  entries: { key: string; url: string; articleId: string }[]
): Promise<UrlMap> {
  const resolved: UrlMap = new Map();
  if (entries.length === 0) return resolved;

  const signed: { key: string; articleId: string; sg: string; ts: number }[] = [];

  await Promise.all(
    entries.map(async (entry) => {
      try {
        const res = await fetch(
          `https://news.google.com/articles/${encodeURIComponent(entry.articleId)}`,
          {
            headers: {
              "User-Agent": "WorksuiteNewsReader/1.0",
              Accept: "text/html",
            },
            signal: AbortSignal.timeout(4000),
          }
        );
        if (!res.ok) return;
        const html = await res.text();
        const sg = html.match(/data-n-a-sg="([^"]+)"/)?.[1];
        const ts = html.match(/data-n-a-ts="([^"]+)"/)?.[1];
        if (sg && ts && Number.isFinite(Number(ts))) {
          signed.push({
            key: entry.key,
            articleId: entry.articleId,
            sg,
            ts: Number(ts),
          });
        }
      } catch {
        // Ignore single-article fetch failure
      }
    })
  );

  if (signed.length === 0) return resolved;

  try {
    const rpcBatch = signed.map((item, idx) => {
      const inner = JSON.stringify([
        "garturlreq",
        [
          [
            "X",
            "X",
            ["X", "X"],
            null,
            null,
            1,
            1,
            "US:en",
            null,
            1,
            null,
            null,
            null,
            null,
            null,
            0,
            1,
          ],
          "X",
          "X",
          1,
          [1, 1, 1],
          1,
          1,
          null,
          0,
          0,
          null,
          0,
        ],
        item.articleId,
        item.ts,
        item.sg,
      ]);
      return ["Fbv4je", inner, null, String(idx + 1)];
    });

    const body = new URLSearchParams({
      "f.req": JSON.stringify([rpcBatch]),
    }).toString();

    const rpcRes = await fetch(
      "https://news.google.com/_/DotsSplashUi/data/batchexecute?rpcids=Fbv4je",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": "WorksuiteNewsReader/1.0",
          Referer: "https://news.google.com/",
        },
        body,
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!rpcRes.ok) return resolved;
    const rawText = await rpcRes.text();

    for (const line of rawText.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("[")) continue;
      try {
        const parsed = JSON.parse(trimmed);
        if (!Array.isArray(parsed)) continue;
        for (const envelope of parsed) {
          if (
            Array.isArray(envelope) &&
            envelope[0] === "wrb.fr" &&
            envelope[1] === "Fbv4je" &&
            typeof envelope[2] === "string"
          ) {
            const idx = Number(envelope[6]) - 1;
            const innerRes = JSON.parse(envelope[2]);
            const url = typeof innerRes?.[1] === "string" ? innerRes[1] : null;
            if (url && signed[idx] && isSafePublicUrl(url)) {
              resolved.set(signed[idx].key, url);
            }
          }
        }
      } catch {
        // Ignore non-JSON framing lines
      }
    }
  } catch {
    // Graceful fallback if batchexecute times out
  }

  return resolved;
}

function decodeHtmlAttr(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

function getMetaContent(html: string, keys: string[]): string | undefined {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const r1 = new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      "i"
    );
    const r2 = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
      "i"
    );
    const hit = html.match(r1)?.[1] || html.match(r2)?.[1];
    if (hit) return decodeHtmlAttr(hit);
  }
  return undefined;
}

function resolveAbsoluteUrl(
  candidate: string | undefined,
  base: string
): string | undefined {
  if (!candidate) return undefined;
  try {
    const abs = new URL(candidate, base).toString();
    return isSafePublicUrl(abs) ? abs : undefined;
  } catch {
    return undefined;
  }
}

function isUsableImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (
    lower.endsWith(".svg") ||
    lower.includes("favicon") ||
    lower.includes("logo_google")
  ) {
    return false;
  }
  if (
    lower.includes("news.google.com") ||
    lower.includes("lh3.googleusercontent.com/j6_cof")
  ) {
    return false;
  }
  return true;
}

async function readPartialHtml(res: Response, maxBytes = 96_000): Promise<string> {
  if (!res.body) return (await res.text()).slice(0, maxBytes);
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let output = "";
  let total = 0;

  try {
    while (total < maxBytes) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      total += value.byteLength;
      output += decoder.decode(value, { stream: true });
      if (output.includes("</head>") && total > 24_000) break;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  return output;
}

async function extractPublisherMedia(articleUrl: string): Promise<NewsMediaMeta> {
  const fallback: NewsMediaMeta = { resolvedUrl: articleUrl };

  const directYt = extractYouTubeId(articleUrl);
  if (directYt) {
    return {
      resolvedUrl: articleUrl,
      imageUrl: `https://i.ytimg.com/vi/${directYt}/hqdefault.jpg`,
      videoUrl: `https://www.youtube.com/embed/${directYt}?autoplay=1`,
      videoType: "youtube",
    };
  }

  if (!isSafePublicUrl(articleUrl)) return fallback;

  try {
    const res = await fetch(articleUrl, {
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; WorksuiteNewsBot/1.0; +https://worksuite.local)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) return fallback;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("xhtml")) {
      return fallback;
    }

    const finalUrl = res.url && isSafePublicUrl(res.url) ? res.url : articleUrl;
    const html = await readPartialHtml(res);

    const rawImg =
      getMetaContent(html, [
        "og:image:secure_url",
        "og:image",
        "twitter:image:src",
        "twitter:image",
      ]) ||
      html.match(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i)?.[1];

    let imageUrl = resolveAbsoluteUrl(rawImg, finalUrl);
    if (imageUrl && !isUsableImageUrl(imageUrl)) imageUrl = undefined;

    let videoUrl: string | undefined;
    let videoType: NewsVideoType | undefined;

    const rawOgVideo = getMetaContent(html, [
      "og:video:secure_url",
      "og:video:url",
      "og:video",
      "twitter:player",
    ]);

    const ytEmbedMatch = html.match(
      /https?:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)\/embed\/([a-zA-Z0-9_-]{11})/i
    );
    const mp4Match = html.match(/https?:\/\/[^"'\s<>]+\.mp4(?:\?[^"'\s<>]*)?/i);

    if (rawOgVideo) {
      const absVideo = resolveAbsoluteUrl(rawOgVideo, finalUrl);
      if (absVideo) {
        const ytId = extractYouTubeId(absVideo);
        if (ytId) {
          videoUrl = `https://www.youtube.com/embed/${ytId}?autoplay=1`;
          videoType = "youtube";
          if (!imageUrl) imageUrl = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
        } else if (absVideo.toLowerCase().includes(".mp4")) {
          videoUrl = absVideo;
          videoType = "mp4";
        } else {
          videoUrl = absVideo;
          videoType = "iframe";
        }
      }
    } else if (ytEmbedMatch) {
      const ytId = ytEmbedMatch[1];
      videoUrl = `https://www.youtube.com/embed/${ytId}?autoplay=1`;
      videoType = "youtube";
      if (!imageUrl) imageUrl = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
    } else if (mp4Match && isSafePublicUrl(mp4Match[0])) {
      videoUrl = decodeHtmlAttr(mp4Match[0]);
      videoType = "mp4";
    }

    if (!imageUrl || !videoUrl) {
      const ldBlocks = html.match(
        /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
      );
      if (ldBlocks) {
        for (const block of ldBlocks.slice(0, 4)) {
          const inner = block.replace(/<script[^>]*>|<\/script>/gi, "").trim();
          try {
            const json = JSON.parse(inner);
            const nodes = Array.isArray(json)
              ? json
              : Array.isArray(json?.["@graph"])
              ? json["@graph"]
              : [json];

            for (const node of nodes) {
              if (!imageUrl && node?.image) {
                const candidate =
                  typeof node.image === "string"
                    ? node.image
                    : Array.isArray(node.image)
                    ? typeof node.image[0] === "string"
                      ? node.image[0]
                      : node.image[0]?.url
                    : node.image?.url;
                const abs = resolveAbsoluteUrl(candidate, finalUrl);
                if (abs && isUsableImageUrl(abs)) imageUrl = abs;
              }
              if (!videoUrl && (node?.["@type"] === "VideoObject" || node?.video)) {
                const vid = node["@type"] === "VideoObject" ? node : node.video;
                const cand = vid?.contentUrl || vid?.embedUrl;
                const abs = resolveAbsoluteUrl(cand, finalUrl);
                if (abs) {
                  const ytId = extractYouTubeId(abs);
                  if (ytId) {
                    videoUrl = `https://www.youtube.com/embed/${ytId}?autoplay=1`;
                    videoType = "youtube";
                  } else if (abs.toLowerCase().includes(".mp4")) {
                    videoUrl = abs;
                    videoType = "mp4";
                  } else {
                    videoUrl = abs;
                    videoType = "iframe";
                  }
                }
              }
            }
          } catch {
            // Ignore invalid JSON-LD
          }
        }
      }
    }

    return { resolvedUrl: finalUrl, imageUrl, videoUrl, videoType };
  } catch {
    return fallback;
  }
}

export async function resolveBatchNewsMedia(
  items: { id: string; link: string }[]
): Promise<MediaBatchResult> {
  const results: MediaBatchResult = {};
  const needsGoogleDecode: { key: string; url: string; articleId: string }[] = [];
  const readyToScrape: { key: string; url: string }[] = [];

  for (const item of items) {
    const cached = getCached(item.id);
    if (cached) {
      results[item.id] = cached;
      continue;
    }

    const articleId = extractGoogleArticleId(item.link);
    if (articleId) {
      const legacy = tryLegacyBase64Decode(articleId);
      if (legacy) {
        readyToScrape.push({ key: item.id, url: legacy });
      } else {
        needsGoogleDecode.push({ key: item.id, url: item.link, articleId });
      }
    } else if (isSafePublicUrl(item.link)) {
      readyToScrape.push({ key: item.id, url: item.link });
    }
  }

  if (needsGoogleDecode.length > 0) {
    const decodedMap = await batchDecodeGoogleNewsUrls(needsGoogleDecode);
    for (const entry of needsGoogleDecode) {
      const realUrl = decodedMap.get(entry.key);
      if (realUrl) {
        readyToScrape.push({ key: entry.key, url: realUrl });
      } else {
        const empty: NewsMediaMeta = { resolvedUrl: entry.url };
        setCached(entry.key, empty);
        results[entry.key] = empty;
      }
    }
  }

  await Promise.all(
    readyToScrape.map(async (target) => {
      const meta = await extractPublisherMedia(target.url);
      setCached(target.key, meta);
      results[target.key] = meta;
    })
  );

  return results;
}
