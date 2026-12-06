"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import { Loader2, Lock, Play, Presentation } from "lucide-react";
import {
  SlidesPresenter,
  StaticSlideCanvas,
} from "@/components/workspace/slides/SlidesPresenter";
import { STAGE_H, STAGE_W } from "@/components/workspace/slides/slideThemes";
import { SlideDeckRecord } from "@/types/workspace";

export default function SharedSlidePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [deck, setDeck] = useState<SlideDeckRecord | null>(null);
  const [restricted, setRestricted] = useState(false);
  const [restrictedTitle, setRestrictedTitle] = useState("");
  const [emailCheck, setEmailCheck] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [presenting, setPresenting] = useState(false);
  const [startIdx, setStartIdx] = useState(0);

  const loadDeck = useCallback(
    async (email?: string) => {
      setLoading(true);
      setError("");
      try {
        const qs = email ? `?email=${encodeURIComponent(email)}` : "";
        const res = await fetch(`/api/share/slide/${token}${qs}`);
        const data = await res.json();
        if (res.status === 403 && data.restricted) {
          setRestricted(true);
          setRestrictedTitle(data.title || "Private Presentation");
        } else if (!res.ok) {
          setError(data.error || "Presentation not found");
        } else {
          setRestricted(false);
          setDeck(data.deck);
        }
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    void loadDeck();
  }, [loadDeck]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center gap-2 bg-[#F8FAFC] text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-amber-500" /> Loading presentation...
      </div>
    );
  }

  if (restricted) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC] p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-900">Access Restricted</h1>
            <p className="mt-1 text-xs text-slate-500">
              &ldquo;{restrictedTitle}&rdquo; is private. Enter your invited email address.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadDeck(emailCheck);
            }}
            className="space-y-2.5"
          >
            <input
              type="email"
              required
              value={emailCheck}
              onChange={(e) => setEmailCheck(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-amber-500 py-2 text-xs font-semibold text-white hover:bg-amber-600 cursor-pointer"
            >
              Verify & Open
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (error || !deck) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        {error || "Presentation unavailable."}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white">
            <Presentation className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-900">{deck.title}</h1>
            <p className="text-[11px] text-slate-400">{deck.slides.length} slides</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setStartIdx(0);
            setPresenting(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5 fill-white" /> Present Slideshow
        </button>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 p-6">
        {deck.slides.map((slide, idx) => (
          <div
            key={slide.id}
            onClick={() => {
              setStartIdx(idx);
              setPresenting(true);
            }}
            className="group mx-auto w-full max-w-[960px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-amber-400 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] font-medium text-slate-500">
              <span>Slide {idx + 1}</span>
              <span className="opacity-0 group-hover:opacity-100 text-blue-600 transition-opacity">
                Click to present from here →
              </span>
            </div>
            <div className="flex justify-center overflow-x-auto bg-slate-100/50 p-4">
              <div style={{ width: STAGE_W, height: STAGE_H }} className="shadow-sm">
                <StaticSlideCanvas slide={slide} themeId={deck.themeId} />
              </div>
            </div>
          </div>
        ))}
      </main>

      {presenting && (
        <SlidesPresenter
          slides={deck.slides}
          themeId={deck.themeId}
          initialIndex={startIdx}
          onClose={() => setPresenting(false)}
        />
      )}
    </div>
  );
}
