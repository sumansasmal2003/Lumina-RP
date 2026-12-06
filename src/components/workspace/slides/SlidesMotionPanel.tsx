"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  CirclePlay,
  Layers,
  Plus,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import {
  AnimationTrigger,
  ObjectAnimationKind,
  SlideElement,
  SlideObjectAnimation,
  SlidePage,
  SlideTransitionKind,
} from "@/types/workspace";

export const SLIDE_TRANSITION_OPTIONS: {
  label: string;
  value: SlideTransitionKind;
}[] = [
  { label: "None", value: "none" },
  { label: "Dissolve", value: "dissolve" },
  { label: "Fade", value: "fade" },
  { label: "Slide from right", value: "slide_right" },
  { label: "Slide from left", value: "slide_left" },
  { label: "Flip", value: "flip" },
  { label: "Cube", value: "cube" },
  { label: "Gallery", value: "gallery" },
];

export const OBJECT_ANIMATION_OPTIONS: {
  label: string;
  value: ObjectAnimationKind;
}[] = [
  { label: "Appear", value: "appear" },
  { label: "Disappear", value: "disappear" },
  { label: "Fade in", value: "fade_in" },
  { label: "Fade out", value: "fade_out" },
  { label: "Fly in from left", value: "fly_in_left" },
  { label: "Fly in from right", value: "fly_in_right" },
  { label: "Fly in from bottom", value: "fly_in_bottom" },
  { label: "Fly in from top", value: "fly_in_top" },
  { label: "Fly out to left", value: "fly_out_left" },
  { label: "Fly out to right", value: "fly_out_right" },
  { label: "Fly out to bottom", value: "fly_out_bottom" },
  { label: "Fly out to top", value: "fly_out_top" },
  { label: "Zoom in", value: "zoom_in" },
  { label: "Zoom out", value: "zoom_out" },
  { label: "Spin", value: "spin" },
];

export const TRIGGER_OPTIONS: { label: string; value: AnimationTrigger }[] = [
  { label: "On click", value: "on_click" },
  { label: "After previous", value: "after_previous" },
  { label: "With previous", value: "with_previous" },
];

export function isExitAnimation(effect: ObjectAnimationKind): boolean {
  return (
    effect === "disappear" ||
    effect === "fade_out" ||
    effect === "fly_out_left" ||
    effect === "fly_out_right" ||
    effect === "fly_out_bottom" ||
    effect === "fly_out_top" ||
    effect === "zoom_out"
  );
}

interface SlidesMotionPanelProps {
  slide: SlidePage;
  selectedEl: SlideElement | null;
  isPreviewPlaying: boolean;
  onUpdateTransition: (transition: SlideTransitionKind, duration: number) => void;
  onApplyTransitionToAll: () => void;
  onAddAnimation: (elementId: string) => void;
  onUpdateAnimation: (
    animId: string,
    patch: Partial<SlideObjectAnimation>
  ) => void;
  onDeleteAnimation: (animId: string) => void;
  onReorderAnimation: (animId: string, dir: -1 | 1) => void;
  onSelectElement: (elementId: string) => void;
  onTogglePreview: () => void;
  onClose: () => void;
}

export function SlidesMotionPanel({
  slide,
  selectedEl,
  isPreviewPlaying,
  onUpdateTransition,
  onApplyTransitionToAll,
  onAddAnimation,
  onUpdateAnimation,
  onDeleteAnimation,
  onReorderAnimation,
  onSelectElement,
  onTogglePreview,
  onClose,
}: SlidesMotionPanelProps) {
  const [transitionOpen, setTransitionOpen] = useState(true);
  const [expandedAnimId, setExpandedAnimId] = useState<string | null>(null);

  const transition = slide.transition || "none";
  const transDur = slide.transitionDuration ?? 0.7;
  const animations = slide.animations ?? [];

  const getElementLabel = (elementId: string) => {
    const el = slide.elements.find((e) => e.id === elementId);
    if (!el) return "Deleted object";
    if (el.type === "text") {
      const snippet = el.content.replace(/\s+/g, " ").trim();
      return snippet ? `"${snippet.slice(0, 22)}${snippet.length > 22 ? "…" : ""}"` : "Text box";
    }
    if (el.type === "image") return "Image";
    return `${(el.shapeKind || "rect").replace("_", " ")} shape`;
  };

  const getEffectLabel = (effect: ObjectAnimationKind) =>
    OBJECT_ANIMATION_OPTIONS.find((o) => o.value === effect)?.label || effect;

  const getTriggerLabel = (trigger: AnimationTrigger) =>
    TRIGGER_OPTIONS.find((o) => o.value === trigger)?.label || trigger;

  return (
    <aside className="flex w-[310px] shrink-0 flex-col border-l border-slate-200/80 bg-white overflow-hidden">
      {/* Motion Panel Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-50 text-amber-500">
            <Layers className="h-3.5 w-3.5" />
          </span>
          Motion
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-200/80">
        {/* Section 1: Slide Transition */}
        <div className="p-4 space-y-3">
          <button
            type="button"
            onClick={() => setTransitionOpen((o) => !o)}
            className="flex w-full items-center justify-between text-left cursor-pointer"
          >
            <div>
              <p className="text-xs font-semibold text-slate-800">Slide Transition</p>
              <p className="text-[11px] text-slate-400">
                {SLIDE_TRANSITION_OPTIONS.find((t) => t.value === transition)?.label || "None"}
              </p>
            </div>
            {transitionOpen ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {transitionOpen && (
            <div className="space-y-3 pt-1">
              <CustomDropdown
                value={transition}
                onChange={(val) => onUpdateTransition(val, transDur)}
                widthClass="w-full"
                options={SLIDE_TRANSITION_OPTIONS}
              />

              {transition !== "none" && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Slow</span>
                    <span className="font-mono font-semibold text-slate-700">
                      {transDur.toFixed(1)}s
                    </span>
                    <span>Fast</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.4}
                    step={0.1}
                    value={2.6 - transDur}
                    onChange={(e) =>
                      onUpdateTransition(
                        transition,
                        Number((2.6 - Number(e.target.value)).toFixed(1))
                      )
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={onApplyTransitionToAll}
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Apply to all slides
              </button>
            </div>
          )}
        </div>

        {/* Section 2: Object Animations */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-800">
              Object Animations ({animations.length})
            </p>
          </div>

          {animations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-center text-[11px] text-slate-400">
              Select a text box, shape, or image on the slide and click{" "}
              <strong className="text-slate-600">Add animation</strong> below.
            </p>
          ) : (
            <div className="space-y-2">
              {animations.map((anim, idx) => {
                const isOpen = expandedAnimId === anim.id;
                return (
                  <div
                    key={anim.id}
                    className="rounded-xl border border-slate-200/90 bg-slate-50/50 overflow-hidden"
                  >
                    <div
                      onClick={() => {
                        setExpandedAnimId(isOpen ? null : anim.id);
                        onSelectElement(anim.elementId);
                      }}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-100/70 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-800">
                            {idx + 1}. {getEffectLabel(anim.effect)}{" "}
                            <span className="font-normal text-slate-400">
                              ({getTriggerLabel(anim.trigger)})
                            </span>
                          </p>
                          <p className="truncate text-[10px] text-slate-500">
                            {getElementLabel(anim.elementId)}
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex shrink-0 items-center gap-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onReorderAnimation(anim.id, -1)}
                          className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === animations.length - 1}
                          onClick={() => onReorderAnimation(anim.id, 1)}
                          className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAnimation(anim.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="space-y-2.5 border-t border-slate-200/70 bg-white p-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Animation Effect
                          </label>
                          <CustomDropdown
                            value={anim.effect}
                            onChange={(effect) => onUpdateAnimation(anim.id, { effect })}
                            widthClass="w-full"
                            options={OBJECT_ANIMATION_OPTIONS}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Trigger
                          </label>
                          <CustomDropdown
                            value={anim.trigger}
                            onChange={(trigger) => onUpdateAnimation(anim.id, { trigger })}
                            widthClass="w-full"
                            options={TRIGGER_OPTIONS}
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Slow</span>
                            <span className="font-mono font-semibold text-slate-700">
                              {anim.duration.toFixed(1)}s
                            </span>
                            <span>Fast</span>
                          </div>
                          <input
                            type="range"
                            min={0.2}
                            max={2.4}
                            step={0.1}
                            value={2.6 - anim.duration}
                            onChange={(e) =>
                              onUpdateAnimation(anim.id, {
                                duration: Number((2.6 - Number(e.target.value)).toFixed(1)),
                              })
                            }
                            className="w-full accent-amber-500 cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* + Add Animation Button */}
          <button
            type="button"
            disabled={!selectedEl}
            onClick={() => {
              if (!selectedEl) return;
              onAddAnimation(selectedEl.id);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {selectedEl ? "Add animation" : "Select an object to animate"}
          </button>
        </div>
      </div>

      {/* Bottom Play Preview Footer */}
      <div className="border-t border-slate-200/80 bg-[#F8FAFC] p-4">
        <button
          type="button"
          onClick={onTogglePreview}
          className={`inline-flex items-center gap-2 rounded-lg px-5 py-2 text-xs font-semibold shadow-2xs transition-colors cursor-pointer ${
            isPreviewPlaying
              ? "bg-slate-900 text-white hover:bg-slate-800"
              : "bg-amber-400 text-slate-950 hover:bg-amber-500"
          }`}
        >
          {isPreviewPlaying ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" /> Stop
            </>
          ) : (
            <>
              <CirclePlay className="h-4 w-4" /> Play
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
