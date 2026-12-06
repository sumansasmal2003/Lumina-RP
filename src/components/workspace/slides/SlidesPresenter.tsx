"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Maximize2,
  StickyNote,
  X,
} from "lucide-react";
import {
  STAGE_H,
  STAGE_W,
  SlideTheme,
  getSlideTheme,
} from "@/components/workspace/slides/slideThemes";
import { isExitAnimation } from "@/components/workspace/slides/SlidesMotionPanel";
import {
  ObjectAnimationKind,
  SlideElement,
  SlideObjectAnimation,
  SlidePage,
  SlideTransitionKind,
} from "@/types/workspace";

/* ---------------- Theme Decorative Background Layer ---------------- */

export function ThemeDecorationLayer({ theme }: { theme: SlideTheme }) {
  switch (theme.decor) {
    case "left_ribbon":
      return (
        <>
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute left-0 top-0 bottom-0 w-4"
          />
          <div
            style={{ backgroundColor: theme.secondaryAccent }}
            className="pointer-events-none absolute left-4 top-0 bottom-0 w-1.5 opacity-60"
          />
        </>
      );
    case "bottom_bar":
      return (
        <>
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3"
          />
          <div
            style={{ backgroundColor: theme.secondaryAccent }}
            className="pointer-events-none absolute right-0 bottom-3 h-1.5 w-56 opacity-70"
          />
        </>
      );
    case "top_stripe":
      return (
        <>
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute inset-x-0 top-0 h-2.5"
          />
          <div
            style={{ backgroundColor: theme.secondaryAccent }}
            className="pointer-events-none absolute right-0 top-0 h-2.5 w-44"
          />
        </>
      );
    case "swiss_slash":
      return (
        <>
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute left-0 top-0 h-5 w-full"
          />
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute right-14 bottom-10 h-14 w-14 opacity-90"
          />
        </>
      );
    case "material_header":
      return (
        <>
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute inset-x-0 top-0 h-3"
          />
          <div
            style={{ backgroundColor: theme.secondaryAccent }}
            className="pointer-events-none absolute right-10 bottom-8 h-12 w-12 rounded-full shadow-md opacity-90"
          />
        </>
      );
    case "corner_geo":
      return (
        <>
          <div
            style={{
              backgroundColor: theme.accent,
              clipPath: "polygon(100% 0, 0 0, 100% 100%)",
            }}
            className="pointer-events-none absolute right-0 top-0 h-28 w-28 opacity-90"
          />
          <div
            style={{
              backgroundColor: theme.secondaryAccent,
              clipPath: "polygon(0 100%, 0 0, 100% 100%)",
            }}
            className="pointer-events-none absolute left-0 bottom-0 h-20 w-20 opacity-80"
          />
        </>
      );
    case "split_right":
      return (
        <div
          style={{ backgroundColor: theme.secondaryAccent }}
          className="pointer-events-none absolute right-0 top-0 bottom-0 w-24 opacity-70"
        />
      );
    case "beach_wave":
      return (
        <svg
          viewBox="0 0 960 90"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-20"
          preserveAspectRatio="none"
        >
          <path
            d="M0,40 C240,95 480,0 720,55 C840,80 910,30 960,45 L960,90 L0,90 Z"
            fill={theme.accent}
            fillOpacity="0.22"
          />
          <path
            d="M0,62 C260,20 560,95 960,50 L960,90 L0,90 Z"
            fill={theme.secondaryAccent}
            fillOpacity="0.32"
          />
        </svg>
      );
    case "pop_dots":
      return (
        <>
          <div
            style={{ backgroundColor: theme.secondaryAccent }}
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-55"
          />
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute right-14 top-16 h-8 w-8 rounded-full opacity-80"
          />
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute -left-8 -bottom-8 h-28 w-28 rounded-full opacity-20"
          />
        </>
      );
    case "frame_border":
      return (
        <div
          style={{ borderColor: theme.secondaryAccent }}
          className="pointer-events-none absolute inset-5 border-2 opacity-70"
        />
      );
    case "spearmint_band":
      return (
        <>
          <div
            style={{ backgroundColor: theme.secondaryAccent }}
            className="pointer-events-none absolute inset-x-0 top-0 h-6"
          />
          <div
            style={{ backgroundColor: theme.accent }}
            className="pointer-events-none absolute left-0 top-6 h-1.5 w-48"
          />
        </>
      );
    case "lux_gold":
      return (
        <>
          <div
            style={{ borderColor: theme.accent }}
            className="pointer-events-none absolute inset-4 border opacity-55"
          />
          <div
            style={{ backgroundColor: theme.secondaryAccent }}
            className="pointer-events-none absolute left-10 top-4 h-1 w-24"
          />
        </>
      );
    case "paper_rule":
      return (
        <div
          style={{ borderColor: theme.secondaryAccent }}
          className="pointer-events-none absolute inset-x-10 bottom-8 border-t-2 opacity-80"
        />
      );
    default:
      return null;
  }
}

/* ---------------- Element Renderer Helper ---------------- */

export function SlideElementContent({
  el,
  theme,
}: {
  el: SlideElement;
  theme: SlideTheme;
}) {
  if (el.type === "shape") {
    if (el.shapeKind === "arrow") {
      return (
        <svg
          viewBox="0 0 100 24"
          className="h-full w-full overflow-visible"
          preserveAspectRatio="none"
        >
          <line
            x1="0"
            y1="12"
            x2="88"
            y2="12"
            stroke={el.style.bgColor || theme.accent}
            strokeWidth="4"
          />
          <polygon
            points="84,4 100,12 84,20"
            fill={el.style.bgColor || theme.accent}
          />
        </svg>
      );
    }

    return (
      <div
        style={{
          width: "100%",
          height: el.shapeKind === "line" ? Math.max(3, el.height) : "100%",
          backgroundColor: el.style.bgColor || theme.accent,
          border: el.style.borderColor ? `2px solid ${el.style.borderColor}` : "none",
          borderRadius:
            el.shapeKind === "circle"
              ? "9999px"
              : el.shapeKind === "rounded"
              ? `${el.style.borderRadius ?? 16}px`
              : `${el.style.borderRadius ?? 0}px`,
        }}
      />
    );
  }

  if (el.type === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={el.content}
        alt="Slide graphic"
        className="h-full w-full object-contain rounded-lg"
      />
    );
  }

  return (
    <div
      style={{
        color: el.style.color || theme.bodyColor,
        backgroundColor: el.style.bgColor || "transparent",
        fontFamily: el.style.fontFamily || theme.fontFamily,
        fontSize: `${el.style.fontSize ?? 20}px`,
        fontWeight: el.style.bold ? 700 : 400,
        fontStyle: el.style.italic ? "italic" : "normal",
        textDecoration: el.style.underline ? "underline" : "none",
        textAlign: el.style.align || "left",
      }}
      className="h-full w-full whitespace-pre-wrap break-words leading-snug px-2 py-1"
    >
      {el.content}
    </div>
  );
}

/* ---------------- Static WYSIWYG Slide Renderer ---------------- */

export function StaticSlideCanvas({
  slide,
  themeId,
}: {
  slide: SlidePage;
  themeId: string;
}) {
  const theme = getSlideTheme(themeId);
  const bg = slide.background || theme.bgGradient || theme.bg;
  const sortedElements = [...slide.elements].sort(
    (a, b) => (a.style.zIndex ?? 1) - (b.style.zIndex ?? 1)
  );

  return (
    <div
      style={{
        width: STAGE_W,
        height: STAGE_H,
        background: bg,
        fontFamily: theme.fontFamily,
      }}
      className="relative overflow-hidden select-none"
    >
      <ThemeDecorationLayer theme={theme} />

      {sortedElements.map((el) => (
        <div
          key={el.id}
          style={{
            position: "absolute",
            left: el.x,
            top: el.y,
            width: el.width,
            height: el.height,
            opacity: el.style.opacity ?? 1,
            zIndex: el.style.zIndex ?? 1,
          }}
        >
          <SlideElementContent el={el} theme={theme} />
        </div>
      ))}
    </div>
  );
}

/* ---------------- Slide Transition & Object Animation Physics ---------------- */

export function getSlideTransitionMotion(kind: SlideTransitionKind) {
  switch (kind) {
    case "dissolve":
      return {
        initial: { opacity: 0, filter: "blur(6px)" },
        animate: { opacity: 1, filter: "blur(0px)" },
        exit: { opacity: 0, filter: "blur(6px)" },
      };
    case "fade":
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      };
    case "slide_right":
      return {
        initial: { x: 260, opacity: 0.2 },
        animate: { x: 0, opacity: 1 },
        exit: { x: -260, opacity: 0.2 },
      };
    case "slide_left":
      return {
        initial: { x: -260, opacity: 0.2 },
        animate: { x: 0, opacity: 1 },
        exit: { x: 260, opacity: 0.2 },
      };
    case "flip":
      return {
        initial: { rotateY: 90, opacity: 0 },
        animate: { rotateY: 0, opacity: 1 },
        exit: { rotateY: -90, opacity: 0 },
      };
    case "cube":
      return {
        initial: { rotateY: 75, x: 180, scale: 0.88, opacity: 0.2 },
        animate: { rotateY: 0, x: 0, scale: 1, opacity: 1 },
        exit: { rotateY: -75, x: -180, scale: 0.88, opacity: 0.2 },
      };
    case "gallery":
      return {
        initial: { scale: 0.78, x: 320, opacity: 0 },
        animate: { scale: 1, x: 0, opacity: 1 },
        exit: { scale: 0.78, x: -320, opacity: 0 },
      };
    default:
      return {
        initial: { opacity: 1 },
        animate: { opacity: 1 },
        exit: { opacity: 1 },
      };
  }
}

function getEffectState(
  effect: ObjectAnimationKind,
  triggered: boolean
): { opacity: number; x: number; y: number; scale: number; rotate: number } {
  const neutral = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 };

  if (effect === "spin") {
    return triggered ? { ...neutral, rotate: 360 } : neutral;
  }

  if (isExitAnimation(effect)) {
    if (!triggered) return neutral;
    switch (effect) {
      case "disappear":
      case "fade_out":
        return { ...neutral, opacity: 0 };
      case "fly_out_left":
        return { ...neutral, opacity: 0, x: -240 };
      case "fly_out_right":
        return { ...neutral, opacity: 0, x: 240 };
      case "fly_out_top":
        return { ...neutral, opacity: 0, y: -180 };
      case "fly_out_bottom":
        return { ...neutral, opacity: 0, y: 180 };
      case "zoom_out":
        return { ...neutral, opacity: 0, scale: 0.2 };
      default:
        return neutral;
    }
  }

  // Entrance animations
  if (triggered) return neutral;
  switch (effect) {
    case "appear":
    case "fade_in":
      return { ...neutral, opacity: 0 };
    case "fly_in_left":
      return { ...neutral, opacity: 0, x: -240 };
    case "fly_in_right":
      return { ...neutral, opacity: 0, x: 240 };
    case "fly_in_top":
      return { ...neutral, opacity: 0, y: -180 };
    case "fly_in_bottom":
      return { ...neutral, opacity: 0, y: 180 };
    case "zoom_in":
      return { ...neutral, opacity: 0, scale: 0.2 };
    default:
      return neutral;
  }
}

/** Group animations into click steps (`on_click` starts a new step). */
export function buildAnimationSteps(
  animations: SlideObjectAnimation[] = []
): { anim: SlideObjectAnimation; delay: number }[][] {
  const steps: { anim: SlideObjectAnimation; delay: number }[][] = [];

  for (const anim of animations) {
    if (steps.length === 0 || anim.trigger === "on_click") {
      steps.push([{ anim, delay: 0 }]);
    } else {
      const currentGroup = steps[steps.length - 1];
      const prev = currentGroup[currentGroup.length - 1];
      const delay =
        anim.trigger === "after_previous"
          ? prev.delay + (prev.anim.duration || 0.5)
          : prev.delay;
      currentGroup.push({ anim, delay });
    }
  }

  return steps;
}

export function AnimatedSlideCanvas({
  slide,
  themeId,
  completedSteps,
}: {
  slide: SlidePage;
  themeId: string;
  completedSteps: number;
}) {
  const theme = getSlideTheme(themeId);
  const bg = slide.background || theme.bgGradient || theme.bg;
  const steps = useMemo(
    () => buildAnimationSteps(slide.animations ?? []),
    [slide.animations]
  );

  const elementAnimMap = useMemo(() => {
    const map = new Map<
      string,
      {
        target: { opacity: number; x: number; y: number; scale: number; rotate: number };
        duration: number;
        delay: number;
      }
    >();

    steps.forEach((group, stepIdx) => {
      const triggered = stepIdx < completedSteps;
      group.forEach(({ anim, delay }) => {
        const alreadySet = map.has(anim.elementId);
        if (!alreadySet || triggered) {
          const isInstant = anim.effect === "appear" || anim.effect === "disappear";
          map.set(anim.elementId, {
            target: getEffectState(anim.effect, triggered),
            duration: isInstant ? 0.01 : anim.duration || 0.6,
            delay: triggered ? delay : 0,
          });
        }
      });
    });

    return map;
  }, [steps, completedSteps]);

  const sortedElements = [...slide.elements].sort(
    (a, b) => (a.style.zIndex ?? 1) - (b.style.zIndex ?? 1)
  );

  return (
    <div
      style={{
        width: STAGE_W,
        height: STAGE_H,
        background: bg,
        fontFamily: theme.fontFamily,
      }}
      className="relative overflow-hidden select-none"
    >
      <ThemeDecorationLayer theme={theme} />

      {sortedElements.map((el) => {
        const animInfo = elementAnimMap.get(el.id);
        const baseOpacity = el.style.opacity ?? 1;

        return (
          <motion.div
            key={el.id}
            initial={false}
            animate={
              animInfo
                ? {
                    ...animInfo.target,
                    opacity: animInfo.target.opacity * baseOpacity,
                  }
                : { opacity: baseOpacity, x: 0, y: 0, scale: 1, rotate: 0 }
            }
            transition={{
              duration: animInfo?.duration ?? 0.3,
              delay: animInfo?.delay ?? 0,
              ease: "easeOut",
            }}
            style={{
              position: "absolute",
              left: el.x,
              top: el.y,
              width: el.width,
              height: el.height,
              zIndex: el.style.zIndex ?? 1,
            }}
          >
            <SlideElementContent el={el} theme={theme} />
          </motion.div>
        );
      })}
    </div>
  );
}

/* ---------------- Fullscreen Slideshow Presenter ---------------- */

export function SlidesPresenter({
  slides,
  themeId,
  initialIndex = 0,
  onClose,
}: {
  slides: SlidePage[];
  themeId: string;
  initialIndex?: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, slides.length - 1))
  );
  const [animStep, setAnimStep] = useState(0);
  const [scale, setScale] = useState(1);
  const [showNotes, setShowNotes] = useState(false);
  const [laserOn, setLaserOn] = useState(false);
  const [laserPos, setLaserPos] = useState({ x: -100, y: -100 });

  const rootRef = useRef<HTMLDivElement>(null);
  const stageAreaRef = useRef<HTMLDivElement>(null);

  const currentSlide = slides[index] ?? slides[0];
  const currentStepsCount = useMemo(
    () => buildAnimationSteps(currentSlide?.animations ?? []).length,
    [currentSlide?.animations]
  );

  // Auto-fit 960x540 stage to viewport
  useEffect(() => {
    const updateScale = () => {
      const box = stageAreaRef.current;
      if (!box) return;
      const pad = 32;
      const sx = (box.clientWidth - pad) / STAGE_W;
      const sy = (box.clientHeight - pad) / STAGE_H;
      setScale(Math.max(0.25, Math.min(sx, sy)));
    };
    updateScale();
    const obs = new ResizeObserver(updateScale);
    if (stageAreaRef.current) obs.observe(stageAreaRef.current);
    return () => obs.disconnect();
  }, [showNotes]);

  const advanceNext = useCallback(() => {
    if (animStep < currentStepsCount) {
      setAnimStep((s) => s + 1);
    } else if (index < slides.length - 1) {
      setIndex((i) => i + 1);
      setAnimStep(0);
    }
  }, [animStep, currentStepsCount, index, slides.length]);

  const goPrevious = useCallback(() => {
    if (animStep > 0) {
      setAnimStep((s) => s - 1);
    } else if (index > 0) {
      const prevIdx = index - 1;
      setIndex(prevIdx);
      setAnimStep(buildAnimationSteps(slides[prevIdx]?.animations ?? []).length);
    }
  }, [animStep, index, slides]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        onClose();
      } else if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        advanceNext();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrevious();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advanceNext, goPrevious, onClose]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) rootRef.current?.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  };

  if (!currentSlide) return null;

  const transMotion = getSlideTransitionMotion(currentSlide.transition || "none");
  const transDuration =
    currentSlide.transition === "none" ? 0 : currentSlide.transitionDuration ?? 0.65;

  return (
    <div
      ref={rootRef}
      onMouseMove={(e) => {
        if (laserOn) setLaserPos({ x: e.clientX, y: e.clientY });
      }}
      className={`fixed inset-0 z-[90] flex flex-col bg-slate-950 ${
        laserOn ? "cursor-none" : ""
      }`}
    >
      {laserOn && (
        <div
          style={{ left: laserPos.x - 8, top: laserPos.y - 8 }}
          className="pointer-events-none fixed z-[100] h-4 w-4 rounded-full bg-rose-500 shadow-[0_0_16px_4px_rgba(244,63,94,0.85)]"
        />
      )}

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div
          ref={stageAreaRef}
          onClick={advanceNext}
          style={{ perspective: "1400px" }}
          className="flex flex-1 items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: STAGE_W * scale, height: STAGE_H * scale }}
            className="relative overflow-hidden rounded-lg shadow-2xl"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                {...transMotion}
                transition={{ duration: transDuration, ease: "easeInOut" }}
                style={{
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                  width: STAGE_W,
                  height: STAGE_H,
                }}
              >
                <AnimatedSlideCanvas
                  slide={currentSlide}
                  themeId={themeId}
                  completedSteps={animStep}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {showNotes && (
          <aside className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-900 p-5 text-slate-200">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Speaker Notes — Slide {index + 1}
              </span>
              <button
                type="button"
                onClick={() => setShowNotes(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="flex-1 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
              {currentSlide.notes?.trim() || "No speaker notes for this slide."}
            </p>
          </aside>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="flex items-center justify-between border-t border-slate-800/80 bg-slate-900/90 px-5 py-2.5 text-slate-200">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={index === 0 && animStep === 0}
            onClick={goPrevious}
            className="rounded-lg p-1.5 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[82px] text-center font-mono text-xs text-slate-300">
            {index + 1} / {slides.length}
            {currentStepsCount > 0 ? ` (${animStep}/${currentStepsCount})` : ""}
          </span>
          <button
            type="button"
            disabled={index >= slides.length - 1 && animStep >= currentStepsCount}
            onClick={advanceNext}
            className="rounded-lg p-1.5 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLaserOn((l) => !l)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              laserOn ? "bg-rose-600 text-white" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" /> Laser
          </button>

          <button
            type="button"
            onClick={() => setShowNotes((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              showNotes ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" /> Notes
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
              onClose();
            }}
            className="ml-2 inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Exit
          </button>
        </div>
      </div>
    </div>
  );
}
