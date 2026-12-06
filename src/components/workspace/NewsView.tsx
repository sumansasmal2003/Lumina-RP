"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Newspaper,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { CustomDropdown, Tooltip } from "@/components/ui/Primitives";
import {
  DocRecord,
  NewsArticle,
  NewsCategoryId,
  NewsEditionId,
  NewsPreferencesRecord,
  NewsVideoType,
} from "@/types/workspace";

const EDITION_OPTIONS: { label: string; value: NewsEditionId }[] = [
  { label: "India (English)", value: "IN:en" },
  { label: "India (Bengali)", value: "IN:bn" },
  { label: "India (Hindi)", value: "IN:hi" },
  { label: "United States", value: "US:en" },
  { label: "United Kingdom", value: "GB:en" },
];

const TIME_FILTERS: { label: string; value: "any" | "1d" | "7d" }[] = [
  { label: "Any time", value: "any" },
  { label: "Past 24h", value: "1d" },
  { label: "Past 7 days", value: "7d" },
];

const PRIMARY_TABS: { id: NewsCategoryId; label: string }[] = [
  { id: "TOP", label: "Home" },
  { id: "FOLLOWING", label: "Following" },
  { id: "LOCAL", label: "Local" },
  { id: "SAVED", label: "Saved" },
];

const TOPIC_TABS: { id: NewsCategoryId; label: string }[] = [
  { id: "WORLD", label: "World" },
  { id: "NATION", label: "Nation" },
  { id: "BUSINESS", label: "Business" },
  { id: "TECHNOLOGY", label: "Technology" },
  { id: "ENTERTAINMENT", label: "Entertainment" },
  { id: "SPORTS", label: "Sports" },
  { id: "SCIENCE", label: "Science" },
  { id: "HEALTH", label: "Health" },
];

interface MediaPayload {
  resolvedUrl?: string;
  imageUrl?: string;
  videoUrl?: string;
  videoType?: NewsVideoType;
}

function formatRelativeTime(pubDate: string): string {
  if (!pubDate) return "";
  const ts = new Date(pubDate).getTime();
  if (Number.isNaN(ts)) return "";
  const diffMins = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (diffMins < 60) return `${diffMins || 1}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getFaviconUrl(sourceUrl?: string): string | null {
  if (!sourceUrl) return null;
  try {
    const host = new URL(sourceUrl).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`;
  } catch {
    return null;
  }
}

interface NewsViewProps {
  onClippedDoc?: (doc: DocRecord, openNow?: boolean) => void;
}

export function NewsView({ onClippedDoc }: NewsViewProps) {
  const [prefs, setPrefs] = useState<NewsPreferencesRecord>({
    edition: "IN:en",
    localPlace: "Kolkata",
    followedTopics: ["Artificial Intelligence", "Web Development", "Startups"],
    savedArticles: [],
  });
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  const [activeCategory, setActiveCategory] = useState<NewsCategoryId>("TOP");
  const [searchInput, setSearchInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [timeWindow, setTimeWindow] = useState<"any" | "1d" | "7d">("any");

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [localBrief, setLocalBrief] = useState<NewsArticle[]>([]);
  const [mediaMap, setMediaMap] = useState<Record<string, MediaPayload>>({});
  const [brokenImages, setBrokenImages] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Interactive UI controls
  const [topicDraft, setTopicDraft] = useState("");
  const [placeDraft, setPlaceDraft] = useState("");
  const [editingPlace, setEditingPlace] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [clippingId, setClippingId] = useState<string | null>(null);
  const [videoModal, setVideoModal] = useState<{
    title: string;
    source: string;
    articleUrl: string;
    videoUrl: string;
    videoType: NewsVideoType;
  } | null>(null);
  const [toast, setToast] = useState<{ text: string; doc?: DocRecord } | null>(null);

  const requestedMediaIdsRef = useRef<Set<string>>(new Set());

  const showToast = (text: string, doc?: DocRecord) => {
    setToast({ text, doc });
    setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 4500);
  };

  // 1. Load user preferences
  useEffect(() => {
    fetch("/api/news/preferences")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.preferences) {
          setPrefs({
            edition: data.preferences.edition || "IN:en",
            localPlace: data.preferences.localPlace || "Kolkata",
            followedTopics: data.preferences.followedTopics || [],
            savedArticles: data.preferences.savedArticles || [],
          });
          setPlaceDraft(data.preferences.localPlace || "Kolkata");
        }
      })
      .finally(() => setPrefsLoaded(true));
  }, []);

  const updatePrefs = useCallback(async (patch: Record<string, unknown>) => {
    const res = await fetch("/api/news/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.preferences) {
        setPrefs({
          edition: data.preferences.edition,
          localPlace: data.preferences.localPlace,
          followedTopics: data.preferences.followedTopics || [],
          savedArticles: data.preferences.savedArticles || [],
        });
      }
    }
  }, []);

  // 2. Fetch primary headline feed
  const fetchFeed = useCallback(async () => {
    if (!prefsLoaded) return;
    if (activeCategory === "SAVED" && !submittedQuery) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({
        edition: prefs.edition,
        category: activeCategory,
        when: timeWindow,
      });
      if (submittedQuery) qs.set("q", submittedQuery);
      if (activeCategory === "LOCAL") qs.set("place", prefs.localPlace);

      const res = await fetch(`/api/news?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not load news feed.");
        setArticles([]);
      } else {
        setArticles(Array.isArray(data.articles) ? data.articles : []);
      }
    } catch {
      setError("Network error while loading headlines.");
    } finally {
      setLoading(false);
    }
  }, [prefsLoaded, activeCategory, submittedQuery, timeWindow, prefs.edition, prefs.localPlace]);

  useEffect(() => {
    void fetchFeed();
  }, [fetchFeed]);

  // 3. Progressively hydrate photos & videos in 6-item batches without blocking initial render
  useEffect(() => {
    if (articles.length === 0) return;
    let cancelled = false;

    const toHydrate = articles
      .slice(0, 18)
      .filter((a) => !requestedMediaIdsRef.current.has(a.id));

    if (toHydrate.length === 0) return;

    async function hydrateInChunks() {
      const chunkSize = 6;
      for (let i = 0; i < toHydrate.length; i += chunkSize) {
        if (cancelled) return;
        const chunk = toHydrate.slice(i, i + chunkSize);
        chunk.forEach((a) => requestedMediaIdsRef.current.add(a.id));

        try {
          const res = await fetch("/api/news/media", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: chunk.map((a) => ({ id: a.id, link: a.link })),
            }),
          });
          if (!res.ok || cancelled) continue;
          const data = await res.json();
          if (data?.media && !cancelled) {
            setMediaMap((prev) => ({ ...prev, ...data.media }));
          }
        } catch {
          // Non-fatal: headlines still display cleanly
        }
      }
    }

    void hydrateInChunks();
    return () => {
      cancelled = true;
    };
  }, [articles]);

  // 4. Local briefing side-rail
  useEffect(() => {
    if (!prefsLoaded || activeCategory !== "TOP" || submittedQuery) return;
    const qs = new URLSearchParams({
      edition: prefs.edition,
      category: "LOCAL",
      place: prefs.localPlace,
    });
    fetch(`/api/news?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : { articles: [] }))
      .then((data) => setLocalBrief((data.articles || []).slice(0, 5)))
      .catch(() => {});
  }, [prefsLoaded, activeCategory, submittedQuery, prefs.edition, prefs.localPlace]);

  const savedIdSet = useMemo(
    () => new Set(prefs.savedArticles.map((a) => a.id)),
    [prefs.savedArticles]
  );

  const enrichArticle = useCallback(
    (article: NewsArticle): NewsArticle => {
      const m = mediaMap[article.id];
      if (!m) return article;
      return {
        ...article,
        resolvedUrl: m.resolvedUrl || article.resolvedUrl,
        imageUrl: m.imageUrl || article.imageUrl,
        videoUrl: m.videoUrl || article.videoUrl,
        videoType: m.videoType || article.videoType,
      };
    },
    [mediaMap]
  );

  const handleToggleSave = async (article: NewsArticle) => {
    const enriched = enrichArticle(article);
    const already = savedIdSet.has(enriched.id);
    setPrefs((prev) => ({
      ...prev,
      savedArticles: already
        ? prev.savedArticles.filter((a) => a.id !== enriched.id)
        : [
            {
              id: enriched.id,
              title: enriched.title,
              link: enriched.link,
              resolvedUrl: enriched.resolvedUrl,
              imageUrl: enriched.imageUrl,
              videoUrl: enriched.videoUrl,
              videoType: enriched.videoType,
              source: enriched.source,
              sourceUrl: enriched.sourceUrl,
              pubDate: enriched.pubDate,
              savedAt: new Date().toISOString(),
            },
            ...prev.savedArticles,
          ],
    }));
    await updatePrefs({ toggleSave: enriched });
    showToast(already ? "Removed from Saved" : "Saved to Reading List");
  };

  const handleClipToDoc = async (rawArticle: NewsArticle) => {
    if (clippingId) return;
    const article = enrichArticle(rawArticle);
    setClippingId(article.id);
    try {
      const targetUrl = article.resolvedUrl || article.link;
      const imageHtml =
        article.imageUrl && !brokenImages.has(article.id)
          ? `<p><img src="${article.imageUrl}" alt="${article.title.replace(/"/g, "")}" style="max-width:100%;border-radius:10px;" /></p>`
          : "";
      const videoHtml = article.videoUrl
        ? `<p><strong>Video clip:</strong> <a href="${article.videoUrl}" target="_blank" rel="noreferrer">${article.videoUrl}</a></p>`
        : "";
      const relatedHtml =
        article.related.length > 0
          ? `<h3>Related Coverage</h3><ul>${article.related
              .map(
                (r) =>
                  `<li><a href="${r.link}" target="_blank" rel="noreferrer">${r.title}</a> — <em>${r.source}</em></li>`
              )
              .join("")}</ul>`
          : "";

      const htmlContent = `<h1>${article.title}</h1><p><strong>Source:</strong> ${
        article.source
      } &nbsp;•&nbsp; <strong>Published:</strong> ${
        article.pubDate ? new Date(article.pubDate).toLocaleString() : "Today"
      }</p>${imageHtml}${videoHtml}<p><a href="${targetUrl}" target="_blank" rel="noreferrer">Read original article →</a></p><hr/><h2>My Notes</h2><p>Add key takeaways or action items here...</p>${relatedHtml}`;

      const res = await fetch("/api/docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `News Clip: ${article.title.slice(0, 70)}`,
          content: htmlContent,
          wordCount: article.title.split(/\s+/).length + 18,
        }),
      });

      if (res.ok) {
        const { doc } = await res.json();
        onClippedDoc?.(doc, false);
        showToast("Clipped to Worksuite Docs", doc);
      }
    } finally {
      setClippingId(null);
    }
  };

  const todayFormatted = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(searchInput.trim());
  };

  const clearSearch = () => {
    setSearchInput("");
    setSubmittedQuery("");
  };

  const renderArticleCard = (rawArticle: NewsArticle, featured = false) => {
    const article = enrichArticle(rawArticle);
    const isSaved = savedIdSet.has(article.id);
    const favicon = getFaviconUrl(article.sourceUrl);
    const openUrl = article.resolvedUrl || article.link;
    const showImage = Boolean(article.imageUrl && !brokenImages.has(article.id));
    const hasVideo = Boolean(article.videoUrl && article.videoType);

    const openVideo = () => {
      if (!article.videoUrl || !article.videoType) return;
      setVideoModal({
        title: article.title,
        source: article.source,
        articleUrl: openUrl,
        videoUrl: article.videoUrl,
        videoType: article.videoType,
      });
    };

    return (
      <article
        key={article.id}
        className={`group rounded-2xl border border-slate-200/80 bg-white transition-all hover:border-slate-300 hover:shadow-xs overflow-hidden ${
          featured ? "p-5 sm:p-6" : "p-4 sm:p-5"
        }`}
      >
        {/* Featured Top Story Hero Media */}
        {featured && showImage && (
          <div className="relative mb-4 aspect-[16/9] max-h-[300px] w-full overflow-hidden rounded-xl bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={article.imageUrl}
              alt={article.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() =>
                setBrokenImages((prev) => new Set(prev).add(article.id))
              }
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
            {hasVideo && (
              <button
                type="button"
                onClick={openVideo}
                className="absolute inset-0 flex items-center justify-center bg-slate-950/35 hover:bg-slate-950/45 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-bold text-slate-900 shadow-lg">
                  <Play className="h-4 w-4 fill-blue-600 text-blue-600" />
                  Watch Video
                </span>
              </button>
            )}
          </div>
        )}

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            {/* Publisher Badge + Time */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              {favicon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={favicon}
                  alt=""
                  className="h-4 w-4 rounded-xs object-contain"
                />
              ) : (
                <Globe className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span className="font-semibold text-slate-700">{article.source}</span>
              {article.pubDate && (
                <>
                  <span className="text-slate-300">•</span>
                  <span>{formatRelativeTime(article.pubDate)}</span>
                </>
              )}
              {featured && (
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                  Top Story
                </span>
              )}
              {hasVideo && !showImage && (
                <button
                  type="button"
                  onClick={openVideo}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <Video className="h-3 w-3" /> Watch video
                </button>
              )}
            </div>

            {/* Headline */}
            <a
              href={openUrl}
              target="_blank"
              rel="noreferrer"
              className={`block font-bold leading-snug text-slate-900 group-hover:text-blue-600 transition-colors ${
                featured ? "text-lg sm:text-xl" : "text-sm sm:text-[15px]"
              }`}
            >
              {article.title}
            </a>

            {/* Related Coverage Cluster */}
            {article.related.length > 0 && (
              <div className="mt-2.5 space-y-1.5 border-l-2 border-slate-200 pl-3 pt-0.5">
                {article.related.map((rel, i) => (
                  <a
                    key={`${article.id}-rel-${i}`}
                    href={rel.link}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-xs text-slate-600 hover:text-blue-600 transition-colors"
                  >
                    <span className="font-medium">{rel.title}</span>
                    {rel.source && (
                      <span className="ml-1.5 text-[11px] text-slate-400">
                        — {rel.source}
                      </span>
                    )}
                  </a>
                ))}
              </div>
            )}

            {/* Compact Action Row */}
            <div className="flex items-center gap-1 pt-1">
              <Tooltip label={isSaved ? "Remove from Saved" : "Save for later"}>
                <button
                  type="button"
                  onClick={() => void handleToggleSave(article)}
                  className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                    isSaved
                      ? "bg-blue-50 text-blue-600"
                      : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  }`}
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-3.5 w-3.5" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" />
                  )}
                </button>
              </Tooltip>

              <Tooltip label="Clip to Worksuite Doc">
                <button
                  type="button"
                  disabled={clippingId === article.id}
                  onClick={() => void handleClipToDoc(article)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  {clippingId === article.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" />
                  )}
                </button>
              </Tooltip>

              <Tooltip label={copiedId === article.id ? "Copied" : "Copy link"}>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(openUrl).catch(() => {});
                    setCopiedId(article.id);
                    setTimeout(() => setCopiedId(null), 1600);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  {copiedId === article.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </Tooltip>

              <Tooltip label="Open original article">
                <a
                  href={openUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Tooltip>
            </div>
          </div>

          {/* Right-Side Card Thumbnail (Non-Featured Cards) */}
          {!featured && showImage && (
            <div className="relative h-[88px] w-[124px] sm:h-[96px] sm:w-[144px] shrink-0 overflow-hidden rounded-xl bg-slate-100 border border-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.imageUrl}
                alt={article.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenImages((prev) => new Set(prev).add(article.id))
                }
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              {hasVideo && (
                <button
                  type="button"
                  onClick={openVideo}
                  title="Play video"
                  className="absolute inset-0 flex items-center justify-center bg-slate-950/35 hover:bg-slate-950/50 transition-colors cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-blue-600 shadow-md">
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC] overflow-hidden">
      {/* Top Briefing & Search Bar */}
      <div className="shrink-0 border-b border-slate-200/80 bg-white px-5 pt-4 pb-0 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Newspaper className="h-4 w-4" />
              </span>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  Your briefing
                </h1>
                <p className="text-[11px] text-slate-500">{todayFormatted}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <form onSubmit={handleSearchSubmit} className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search topics, locations, sources..."
                  className="w-52 sm:w-64 rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                />
                {(searchInput || submittedQuery) && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>

              {submittedQuery && (
                <CustomDropdown
                  value={timeWindow}
                  onChange={setTimeWindow}
                  widthClass="w-28"
                  options={TIME_FILTERS}
                />
              )}

              <CustomDropdown
                value={prefs.edition}
                onChange={(edition) => void updatePrefs({ edition })}
                widthClass="w-40"
                options={EDITION_OPTIONS}
              />

              <Tooltip label="Refresh headlines">
                <button
                  type="button"
                  onClick={() => void fetchFeed()}
                  className="rounded-xl border border-slate-200/90 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </Tooltip>
            </div>
          </div>

          {/* Horizontal Category Strip */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-xs font-semibold">
            {PRIMARY_TABS.map((tab) => {
              const active = !submittedQuery && activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    clearSearch();
                    setActiveCategory(tab.id);
                  }}
                  className={`shrink-0 border-b-2 px-3 py-2.5 transition-colors cursor-pointer ${
                    active
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                  {tab.id === "SAVED" && prefs.savedArticles.length > 0 && (
                    <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] text-slate-600">
                      {prefs.savedArticles.length}
                    </span>
                  )}
                </button>
              );
            })}

            <span className="mx-2 h-4 w-px shrink-0 bg-slate-200" />

            {TOPIC_TABS.map((tab) => {
              const active = !submittedQuery && activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    clearSearch();
                    setActiveCategory(tab.id);
                  }}
                  className={`shrink-0 border-b-2 px-3 py-2.5 transition-colors cursor-pointer ${
                    active
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Scrollable Feed */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-5">
          {submittedQuery && (
            <div className="flex items-center justify-between rounded-xl border border-blue-200/80 bg-blue-50/60 px-4 py-2.5 text-xs">
              <span className="text-slate-700">
                Showing news results for{" "}
                <strong className="text-slate-900">&ldquo;{submittedQuery}&rdquo;</strong>
              </span>
              <button
                type="button"
                onClick={clearSearch}
                className="font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Clear search
              </button>
            </div>
          )}

          {!submittedQuery && activeCategory === "FOLLOWING" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Sparkles className="h-3.5 w-3.5 text-blue-600" /> Followed Topics
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!topicDraft.trim()) return;
                    void updatePrefs({ addTopic: topicDraft.trim() });
                    setTopicDraft("");
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    value={topicDraft}
                    onChange={(e) => setTopicDraft(e.target.value)}
                    placeholder="Follow topic (e.g. ISRO, Cricket)..."
                    className="w-52 rounded-lg border border-slate-200 px-2.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Follow
                  </button>
                </form>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {prefs.followedTopics.map((topic) => (
                  <span
                    key={topic}
                    className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/70 px-3 py-1 text-xs font-medium text-blue-800"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput(topic);
                        setSubmittedQuery(topic);
                      }}
                      className="hover:underline cursor-pointer"
                    >
                      {topic}
                    </button>
                    <button
                      type="button"
                      onClick={() => void updatePrefs({ removeTopic: topic })}
                      className="rounded-full p-0.5 text-blue-500 hover:bg-blue-100 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {!submittedQuery && activeCategory === "LOCAL" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5">
              <div className="flex items-center gap-2 text-xs">
                <MapPin className="h-4 w-4 text-blue-600" />
                <span className="font-semibold text-slate-900">
                  Local coverage for {prefs.localPlace}
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!placeDraft.trim()) return;
                  void updatePrefs({ localPlace: placeDraft.trim() });
                  setEditingPlace(false);
                }}
                className="flex items-center gap-2"
              >
                <input
                  value={placeDraft}
                  onChange={(e) => setPlaceDraft(e.target.value)}
                  placeholder="City or state (e.g. Kolkata, Mumbai)"
                  className="w-52 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Change location
                </button>
              </form>
            </div>
          )}

          {!submittedQuery && activeCategory === "SAVED" ? (
            prefs.savedArticles.length === 0 ? (
              <div className="rounded-2xl border border-slate-200/80 bg-white py-16 text-center">
                <Bookmark className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                <p className="text-sm font-semibold text-slate-700">
                  Your reading list is empty
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Click the bookmark icon on any story to save it here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {prefs.savedArticles.map((saved) =>
                  renderArticleCard({ ...saved, related: [] }, false)
                )}
              </div>
            )
          ) : loading ? (
            <div className="flex items-center justify-center gap-2 py-24 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Fetching latest headlines...
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center space-y-3">
              <p className="text-xs font-medium text-rose-700">{error}</p>
              <button
                type="button"
                onClick={() => void fetchFeed()}
                className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : articles.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white py-16 text-center text-xs text-slate-400">
              No stories found for this filter. Try another keyword or edition.
            </div>
          ) : activeCategory === "TOP" && !submittedQuery ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-3.5 lg:col-span-8">
                <h2 className="text-sm font-bold text-slate-900">Top stories</h2>
                {articles[0] && renderArticleCard(articles[0], true)}
                {articles.slice(1).map((art) => renderArticleCard(art, false))}
              </div>

              <aside className="space-y-4 lg:col-span-4">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setActiveCategory("LOCAL")}
                      className="flex items-center gap-1.5 text-sm font-bold text-slate-900 hover:text-blue-600 cursor-pointer"
                    >
                      <MapPin className="h-4 w-4 text-blue-600" />
                      <span>Local news</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPlace((e) => !e)}
                      className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      {prefs.localPlace}
                    </button>
                  </div>

                  {editingPlace && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!placeDraft.trim()) return;
                        void updatePrefs({ localPlace: placeDraft.trim() });
                        setEditingPlace(false);
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        value={placeDraft}
                        onChange={(e) => setPlaceDraft(e.target.value)}
                        placeholder="City or state..."
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                      >
                        Save
                      </button>
                    </form>
                  )}

                  <div className="divide-y divide-slate-100">
                    {localBrief.length === 0 ? (
                      <p className="py-4 text-xs text-slate-400">
                        Loading {prefs.localPlace} updates...
                      </p>
                    ) : (
                      localBrief.map((loc) => (
                        <a
                          key={loc.id}
                          href={loc.link}
                          target="_blank"
                          rel="noreferrer"
                          className="block py-2.5 first:pt-0 last:pb-0 group"
                        >
                          <p className="text-[10px] font-semibold text-slate-400">
                            {loc.source} • {formatRelativeTime(loc.pubDate)}
                          </p>
                          <p className="mt-0.5 text-xs font-semibold leading-snug text-slate-800 group-hover:text-blue-600">
                            {loc.title}
                          </p>
                        </a>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">Your topics</span>
                    <button
                      type="button"
                      onClick={() => setActiveCategory("FOLLOWING")}
                      className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {prefs.followedTopics.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => {
                          setSearchInput(topic);
                          setSubmittedQuery(topic);
                        }}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                </div>
              </aside>
            </div>
          ) : (
            <div className="mx-auto max-w-4xl space-y-3">
              {articles.map((art, idx) => renderArticleCard(art, idx === 0))}
            </div>
          )}
        </div>
      </div>

      {/* In-App Video Player Modal */}
      <AnimatePresence>
        {videoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setVideoModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3 text-white">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{videoModal.title}</p>
                  <p className="text-[11px] text-slate-400">{videoModal.source}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={videoModal.articleUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    Original <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setVideoModal(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="aspect-video w-full bg-black">
                {videoModal.videoType === "mp4" ? (
                  <video
                    src={videoModal.videoUrl}
                    controls
                    autoPlay
                    className="h-full w-full"
                  />
                ) : (
                  <iframe
                    src={videoModal.videoUrl}
                    title={videoModal.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
          >
            <span>{toast.text}</span>
            {toast.doc && onClippedDoc && (
              <button
                type="button"
                onClick={() => {
                  onClippedDoc(toast.doc!, true);
                  setToast(null);
                }}
                className="font-semibold text-blue-300 hover:text-blue-200 cursor-pointer"
              >
                Open Doc →
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
