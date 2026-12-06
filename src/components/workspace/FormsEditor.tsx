"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ClipboardList,
  Cloud,
  Code2,
  Copy,
  Eye,
  EyeOff,
  FileInput,
  GripHorizontal,
  Image as ImageIcon,
  Keyboard,
  Link2,
  MoreVertical,
  Palette,
  Plus,
  Printer,
  Redo2,
  SlidersHorizontal,
  SplitSquareVertical,
  Star,
  Trash2,
  Type,
  Undo2,
  Video,
  X,
} from "lucide-react";
import { useAutosave } from "@/hooks/useAutosave";
import { CustomDropdown, Tooltip } from "@/components/ui/Primitives";
import { FormResponsesPanel } from "@/components/workspace/forms/FormResponsesPanel";
import {
  DEFAULT_FORM_THEME,
  FormThemeDrawer,
} from "@/components/workspace/forms/FormThemeDrawer";
import {
  EmbedHtmlModal,
  FormShortcutsModal,
  ImportQuestionsModal,
  PrefillFormModal,
  PublishFormModal,
} from "@/components/workspace/forms/FormUtilityModals";
import {
  FormQuestion,
  FormQuestionType,
  FormRecord,
  FormSettings,
  FormThemeConfig,
  SheetRecord,
} from "@/types/workspace";

const QUESTION_TYPE_OPTIONS: { label: string; value: FormQuestionType }[] = [
  { label: "Short answer", value: "short_text" },
  { label: "Paragraph", value: "paragraph" },
  { label: "Multiple choice", value: "multiple_choice" },
  { label: "Checkboxes", value: "checkboxes" },
  { label: "Dropdown", value: "dropdown" },
  { label: "Linear scale", value: "linear_scale" },
  { label: "Date", value: "date" },
  { label: "Time", value: "time" },
];

export function toYouTubeEmbedUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const watchMatch = s.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  const shortMatch = s.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  if (s.includes("youtube.com/embed/")) return s;
  return null;
}

interface FormsEditorProps {
  form: FormRecord;
  onUpdated: (updated: FormRecord) => void;
  onFormCopied?: (copy: FormRecord) => void;
  onFormTrashed?: (id: string) => void;
  onExportedSheet?: (sheet: SheetRecord) => void;
  onBack: () => void;
}

export function FormsEditor({
  form,
  onUpdated,
  onFormCopied,
  onFormTrashed,
  onExportedSheet,
  onBack,
}: FormsEditorProps) {
  const [title, setTitle] = useState(form.title);
  const [description, setDescription] = useState(form.description || "");
  const [starred, setStarred] = useState(Boolean(form.starred));
  const [published, setPublished] = useState(form.published ?? true);
  const [theme, setTheme] = useState<FormThemeConfig>({
    ...DEFAULT_FORM_THEME,
    ...(form.theme ?? {}),
    color: form.theme?.color || form.themeColor || DEFAULT_FORM_THEME.color,
  });
  const [questions, setQuestions] = useState<FormQuestion[]>(
    form.questions && form.questions.length > 0
      ? form.questions
      : [
          {
            id: `q-${Date.now()}`,
            title: "Untitled Question",
            type: "multiple_choice",
            required: false,
            options: ["Option 1"],
          },
        ]
  );
  const [settings, setSettings] = useState<FormSettings>(
    form.settings ?? {
      acceptingResponses: true,
      collectEmail: false,
      requireLogin: false,
      limitOneResponse: false,
      confirmationMessage: "Your response has been recorded.",
    }
  );
  const [responseCount, setResponseCount] = useState(form.responseCount ?? 0);

  // Undo / Redo History for Questions
  const [past, setPast] = useState<FormQuestion[][]>([]);
  const [future, setFuture] = useState<FormQuestion[][]>([]);

  // UI Chrome States
  const [activeTab, setActiveTab] = useState<"questions" | "responses" | "settings">(
    "questions"
  );
  const [focusedQId, setFocusedQId] = useState<string | null>(
    () => questions[0]?.id ?? null
  );
  const [showThemeDrawer, setShowThemeDrawer] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null);
  const [copiedQuickLink, setCopiedQuickLink] = useState(false);

  // Modals
  const [activeModal, setActiveModal] = useState<
    null | "publish" | "embed" | "import" | "prefill" | "shortcuts"
  >(null);

  // Inline image upload target
  const [imageTargetId, setImageTargetId] = useState<string | null>(null);
  const inlineFileRef = useRef<HTMLInputElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  // Autosave
  const payload = useMemo(
    () => ({
      title,
      description,
      starred,
      published,
      themeColor: theme.color,
      theme,
      questions,
      settings,
    }),
    [title, description, starred, published, theme, questions, settings]
  );

  const persistForm = useCallback(
    async (data: typeof payload) => {
      const res = await fetch(`/api/forms/${form._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Save failed");
      const json = await res.json();
      if (json.form) onUpdated(json.form);
    },
    [form._id, onUpdated]
  );

  const saveStatus = useAutosave(payload, persistForm, 850);

  const publicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/f/${form.publicToken}`
      : `/f/${form.publicToken}`;

  /* ---------------- Undo/Redo & Question Mutations ---------------- */

  const commitQuestions = useCallback(
    (updater: (prev: FormQuestion[]) => FormQuestion[], recordHistory = true) => {
      setQuestions((prev) => {
        if (recordHistory) {
          setPast((h) => [...h.slice(-29), prev]);
          setFuture([]);
        }
        return updater(prev);
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const prev = prevPast[prevPast.length - 1];
      setFuture((f) => [questions, ...f]);
      setQuestions(prev);
      return prevPast.slice(0, -1);
    });
  }, [questions]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p, questions]);
      setQuestions(next);
      return prevFuture.slice(1);
    });
  }, [questions]);

  const insertBlock = useCallback(
    (type: FormQuestionType) => {
      const fresh: FormQuestion = {
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title:
          type === "title_desc"
            ? "Untitled title"
            : type === "image_block"
            ? "Image title"
            : type === "video_block"
            ? "Video title"
            : type === "section_break"
            ? "Untitled Section"
            : "",
        description: "",
        showDescription: type === "title_desc" || type === "section_break",
        type,
        required: false,
        options:
          type === "multiple_choice" || type === "checkboxes" || type === "dropdown"
            ? ["Option 1"]
            : [],
        allowOther: false,
        mediaUrl: "",
        scaleMin: 1,
        scaleMax: 5,
      };

      commitQuestions((prev) => {
        const focusIdx = prev.findIndex((q) => q.id === focusedQId);
        const insertAt = focusIdx >= 0 ? focusIdx + 1 : prev.length;
        const next = [...prev];
        next.splice(insertAt, 0, fresh);
        return next;
      });
      setFocusedQId(fresh.id);
    },
    [commitQuestions, focusedQId]
  );

  // Keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Enter)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.shiftKey && e.key === "Enter") {
        e.preventDefault();
        insertBlock("multiple_choice");
      } else if (mod && e.key.toLowerCase() === "z" && !inField) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (mod && e.key.toLowerCase() === "y" && !inField) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [insertBlock, handleUndo, handleRedo]);

  const updateQuestion = (
    id: string,
    patch: Partial<FormQuestion>,
    recordHistory = false
  ) => {
    commitQuestions(
      (prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)),
      recordHistory
    );
  };

  const duplicateQuestion = (idx: number) => {
    const src = questions[idx];
    if (!src) return;
    const copy: FormQuestion = {
      ...src,
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      options: [...(src.options ?? [])],
    };
    commitQuestions((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setFocusedQId(copy.id);
  };

  const deleteQuestion = (id: string) => {
    commitQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    commitQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleMakeCopy = async () => {
    setShowMoreMenu(false);
    const res = await fetch("/api/forms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `Copy of ${title}`,
        description,
        themeColor: theme.color,
        theme,
        published: false,
        questions,
        folderId: form.folderId || null,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.form && onFormCopied) onFormCopied(data.form);
    }
  };

  const handleMoveToTrash = async () => {
    setShowMoreMenu(false);
    const res = await fetch(`/api/forms/${form._id}`, { method: "DELETE" });
    if (res.ok) {
      if (onFormTrashed) onFormTrashed(form._id);
      else onBack();
    }
  };

  const handleInlineImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !imageTargetId) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateQuestion(imageTargetId, { mediaUrl: reader.result }, true);
      }
      setImageTargetId(null);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Count sections for "Section X of Y" badges
  const totalSections =
    1 + questions.filter((q) => q.type === "section_break").length;
  let runningSection = 1;

  return (
    <div
      style={{ backgroundColor: theme.backgroundColor }}
      className="flex h-full flex-col overflow-hidden transition-colors duration-200"
    >
      <input
        ref={inlineFileRef}
        type="file"
        accept="image/*"
        onChange={handleInlineImageFile}
        className="hidden"
      />

      {/* Top Worksuite Forms Header Bar */}
      <header className="print:hidden shrink-0 border-b border-slate-200/80 bg-white">
        <div className="flex items-center justify-between gap-3 px-4 pt-2.5 pb-2">
          {/* Left: Logo, Title, Star, Cloud Status */}
          <div className="flex min-w-0 items-center gap-2.5">
            <Tooltip label="Back to Workspace Hub">
              <button
                type="button"
                onClick={onBack}
                style={{ backgroundColor: theme.color }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs hover:opacity-90 transition-opacity cursor-pointer"
              >
                <ClipboardList className="h-5 w-5" />
              </button>
            </Tooltip>

            <div className="flex min-w-0 items-center gap-1.5">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-40 sm:w-64 truncate rounded-md px-1.5 py-0.5 text-[16px] font-semibold text-slate-900 hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                aria-label="Form title"
              />
              <Tooltip label={starred ? "Remove star" : "Star form"}>
                <button
                  type="button"
                  onClick={() => setStarred((s) => !s)}
                  className="rounded-full p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <Star
                    className={`h-4 w-4 ${
                      starred ? "fill-amber-400 text-amber-400" : "text-slate-400"
                    }`}
                  />
                </button>
              </Tooltip>
              <span
                className={`hidden md:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  saveStatus === "Error" ? "bg-rose-50 text-rose-600" : "text-slate-500"
                }`}
              >
                <Cloud className="h-3.5 w-3.5" />
                {saveStatus}
              </span>
            </div>
          </div>

          {/* Right Controls: Theme, Preview, Undo, Redo, Copy Link, Publish, More Menu */}
          <div className="flex shrink-0 items-center gap-1">
            <Tooltip label="Customize theme">
              <button
                type="button"
                onClick={() => setShowThemeDrawer((s) => !s)}
                className={`rounded-full p-2 transition-colors cursor-pointer ${
                  showThemeDrawer
                    ? "bg-blue-50 text-blue-600"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Palette className="h-[18px] w-[18px]" />
              </button>
            </Tooltip>

            <Tooltip label="Preview form">
              <button
                type="button"
                onClick={() =>
                  window.open(`/f/${form.publicToken}?preview=1`, "_blank", "noopener")
                }
                className="rounded-full p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Eye className="h-[18px] w-[18px]" />
              </button>
            </Tooltip>

            <Tooltip label="Undo (Ctrl+Z)">
              <button
                type="button"
                disabled={past.length === 0}
                onClick={handleUndo}
                className="hidden sm:inline-flex rounded-full p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="h-[18px] w-[18px]" />
              </button>
            </Tooltip>

            <Tooltip label="Redo (Ctrl+Y)">
              <button
                type="button"
                disabled={future.length === 0}
                onClick={handleRedo}
                className="hidden sm:inline-flex rounded-full p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="h-[18px] w-[18px]" />
              </button>
            </Tooltip>

            <Tooltip label={copiedQuickLink ? "Link copied!" : "Copy responder link"}>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(publicUrl).catch(() => {});
                  setCopiedQuickLink(true);
                  setTimeout(() => setCopiedQuickLink(false), 1800);
                }}
                className="rounded-full p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                {copiedQuickLink ? (
                  <Check className="h-[18px] w-[18px] text-emerald-600" />
                ) : (
                  <Link2 className="h-[18px] w-[18px]" />
                )}
              </button>
            </Tooltip>

            {/* Primary Publish / Published Button */}
            <button
              type="button"
              onClick={() => setActiveModal("publish")}
              style={published ? undefined : { backgroundColor: theme.color }}
              className={`ml-1 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                published
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "text-white shadow-2xs hover:opacity-90"
              }`}
            >
              {published && (
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              )}
              <span>{published ? "Published" : "Publish"}</span>
            </button>

            {/* 3-Dot More Menu */}
            <div ref={moreMenuRef} className="relative">
              <Tooltip label="More options">
                <button
                  type="button"
                  onClick={() => setShowMoreMenu((s) => !s)}
                  className="rounded-full p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <MoreVertical className="h-[18px] w-[18px]" />
                </button>
              </Tooltip>

              <AnimatePresence>
                {showMoreMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.12 }}
                    className="absolute right-0 top-full mt-1.5 z-50 w-56 rounded-2xl border border-slate-200/90 bg-white py-1.5 shadow-xl text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => void handleMakeCopy()}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5 text-slate-400" /> Make a copy
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMoveToTrash()}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-slate-400" /> Move to trash
                    </button>

                    <div className="my-1 h-px bg-slate-100" />

                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setActiveModal("prefill");
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" /> Pre-fill form
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setActiveModal("embed");
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Code2 className="h-3.5 w-3.5 text-slate-400" /> Embed HTML
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        window.print();
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5 text-slate-400" /> Print
                    </button>

                    <div className="my-1 h-px bg-slate-100" />

                    <button
                      type="button"
                      disabled={!published}
                      onClick={() => {
                        setPublished(false);
                        setShowMoreMenu(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <EyeOff className="h-3.5 w-3.5 text-slate-400" /> Unpublish form
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setActiveModal("shortcuts");
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Keyboard className="h-3.5 w-3.5 text-slate-400" /> Keyboard shortcuts
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Center Tabs: Questions | Responses | Settings */}
        <div className="flex items-center justify-center gap-6 px-4 text-xs font-semibold">
          {(
            [
              { id: "questions", label: "Questions" },
              { id: "responses", label: "Responses", badge: responseCount },
              { id: "settings", label: "Settings" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={active ? { color: theme.color, borderColor: theme.color } : undefined}
                className={`inline-flex items-center gap-1.5 border-b-2 px-2 py-2.5 transition-colors cursor-pointer ${
                  active
                    ? ""
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <span>{tab.label}</span>
                {"badge" in tab && tab.badge > 0 && (
                  <span
                    style={active ? { backgroundColor: theme.color } : undefined}
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      active ? "text-white" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Body + Optional Right Theme Drawer */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {activeTab === "questions" && (
            <div className="mx-auto flex max-w-[820px] items-start justify-center gap-3 pb-20">
              {/* Main Form Canvas Column */}
              <div className="w-full max-w-[740px] space-y-3.5">
                {/* Optional Header Banner Image */}
                {theme.headerImage && (
                  <div className="h-40 w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={theme.headerImage}
                      alt="Form header"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                {/* Form Title & Description Card */}
                <div
                  style={{ borderTopColor: theme.color }}
                  className="rounded-2xl border border-slate-200/90 border-t-[8px] bg-white p-6 shadow-2xs space-y-2.5"
                >
                  {totalSections > 1 && (
                    <span
                      style={{ backgroundColor: theme.color }}
                      className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
                    >
                      Section 1 of {totalSections}
                    </span>
                  )}
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Untitled form"
                    style={{
                      fontFamily: theme.headerFont,
                      fontSize: `${theme.headerSize}px`,
                    }}
                    className="w-full border-b border-transparent pb-1 font-bold text-slate-900 placeholder:text-slate-300 focus:border-slate-300 focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Form description"
                    style={{
                      fontFamily: theme.textFont,
                      fontSize: `${theme.textSize}px`,
                    }}
                    className="w-full resize-none border-b border-transparent text-slate-600 placeholder:text-slate-400 focus:border-slate-300 focus:outline-none"
                  />
                </div>

                {/* Question & Content Block Cards */}
                {questions.map((q, idx) => {
                  const isFocused = focusedQId === q.id;
                  const isChoice =
                    q.type === "multiple_choice" ||
                    q.type === "checkboxes" ||
                    q.type === "dropdown";
                  const isSection = q.type === "section_break";
                  if (isSection) runningSection += 1;
                  const sectionNum = runningSection;

                  return (
                    <div
                      key={q.id}
                      onClick={() => setFocusedQId(q.id)}
                      style={
                        isSection
                          ? { borderTopColor: theme.color }
                          : isFocused
                          ? { borderLeftColor: theme.color }
                          : undefined
                      }
                      className={`relative rounded-2xl border bg-white p-5 shadow-2xs transition-all ${
                        isSection
                          ? "border-slate-200/90 border-t-4 mt-6"
                          : isFocused
                          ? "border-slate-300 border-l-4 shadow-sm"
                          : "border-slate-200/80 hover:border-slate-300"
                      }`}
                    >
                      {/* Top Subtle Drag Indicator */}
                      <div className="mb-2 flex justify-center text-slate-300">
                        <GripHorizontal className="h-3.5 w-3.5" />
                      </div>

                      {isSection ? (
                        /* Section Break Card */
                        <div className="space-y-2.5">
                          <span
                            style={{ backgroundColor: theme.color }}
                            className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
                          >
                            Section {sectionNum} of {totalSections}
                          </span>
                          <input
                            value={q.title}
                            onChange={(e) => updateQuestion(q.id, { title: e.target.value })}
                            placeholder="Untitled Section"
                            style={{ fontFamily: theme.headerFont }}
                            className="w-full border-b border-transparent pb-1 text-lg font-bold text-slate-900 focus:border-slate-300 focus:outline-none"
                          />
                          <input
                            value={q.description || ""}
                            onChange={(e) =>
                              updateQuestion(q.id, { description: e.target.value })
                            }
                            placeholder="Description (optional)"
                            className="w-full border-b border-transparent text-xs text-slate-500 focus:border-slate-300 focus:outline-none"
                          />
                        </div>
                      ) : q.type === "title_desc" ? (
                        /* Standalone Title & Description Block */
                        <div className="space-y-2">
                          <input
                            value={q.title}
                            onChange={(e) => updateQuestion(q.id, { title: e.target.value })}
                            placeholder="Title"
                            style={{ fontFamily: theme.questionFont }}
                            className="w-full border-b border-slate-200 pb-1.5 text-base font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                          />
                          <textarea
                            rows={2}
                            value={q.description || ""}
                            onChange={(e) =>
                              updateQuestion(q.id, { description: e.target.value })
                            }
                            placeholder="Description (optional)"
                            className="w-full resize-none text-xs text-slate-600 focus:outline-none"
                          />
                        </div>
                      ) : q.type === "image_block" ? (
                        /* Standalone Image Block */
                        <div className="space-y-3">
                          <input
                            value={q.title}
                            onChange={(e) => updateQuestion(q.id, { title: e.target.value })}
                            placeholder="Image title"
                            className="w-full border-b border-slate-200 pb-1 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                          />
                          {q.mediaUrl ? (
                            <div className="relative overflow-hidden rounded-xl border border-slate-200">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={q.mediaUrl}
                                alt={q.title}
                                className="max-h-72 w-full object-contain bg-slate-50"
                              />
                              <button
                                type="button"
                                onClick={() => updateQuestion(q.id, { mediaUrl: "" }, true)}
                                className="absolute right-2 top-2 rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-rose-600 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
                              <button
                                type="button"
                                onClick={() => {
                                  setImageTargetId(q.id);
                                  inlineFileRef.current?.click();
                                }}
                                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                              >
                                Upload image
                              </button>
                              <input
                                value={q.mediaUrl || ""}
                                onChange={(e) =>
                                  updateQuestion(q.id, { mediaUrl: e.target.value })
                                }
                                placeholder="Or paste image URL..."
                                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                              />
                            </div>
                          )}
                        </div>
                      ) : q.type === "video_block" ? (
                        /* Standalone Video Block */
                        <div className="space-y-3">
                          <input
                            value={q.title}
                            onChange={(e) => updateQuestion(q.id, { title: e.target.value })}
                            placeholder="Video title"
                            className="w-full border-b border-slate-200 pb-1 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                          />
                          <input
                            value={q.mediaUrl || ""}
                            onChange={(e) =>
                              updateQuestion(q.id, { mediaUrl: e.target.value })
                            }
                            placeholder="Paste YouTube URL (e.g. https://youtu.be/...)"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                          />
                          {toYouTubeEmbedUrl(q.mediaUrl || "") && (
                            <iframe
                              src={toYouTubeEmbedUrl(q.mediaUrl || "")!}
                              className="aspect-video w-full rounded-xl border border-slate-200"
                              allowFullScreen
                              title={q.title || "Embedded video"}
                            />
                          )}
                        </div>
                      ) : (
                        /* Standard Question Card */
                        <>
                          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                            <input
                              value={q.title}
                              onChange={(e) => updateQuestion(q.id, { title: e.target.value })}
                              placeholder="Untitled Question"
                              style={{
                                fontFamily: theme.questionFont,
                                fontSize: `${theme.questionSize}px`,
                              }}
                              className="flex-1 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                            />

                            <Tooltip label="Attach image to question">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setImageTargetId(q.id);
                                  inlineFileRef.current?.click();
                                }}
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                              >
                                <ImageIcon className="h-4 w-4" />
                              </button>
                            </Tooltip>

                            <div className="shrink-0">
                              <CustomDropdown
                                value={q.type}
                                onChange={(nextType) =>
                                  updateQuestion(
                                    q.id,
                                    {
                                      type: nextType,
                                      options:
                                        q.options && q.options.length > 0
                                          ? q.options
                                          : ["Option 1"],
                                    },
                                    true
                                  )
                                }
                                widthClass="w-44"
                                options={QUESTION_TYPE_OPTIONS}
                              />
                            </div>
                          </div>

                          {q.showDescription && (
                            <input
                              value={q.description || ""}
                              onChange={(e) =>
                                updateQuestion(q.id, { description: e.target.value })
                              }
                              placeholder="Question helper description..."
                              className="mt-2 w-full border-b border-slate-200 pb-1 text-xs text-slate-500 focus:border-blue-500 focus:outline-none"
                            />
                          )}

                          {q.mediaUrl && (
                            <div className="relative mt-3 overflow-hidden rounded-xl border border-slate-200">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={q.mediaUrl}
                                alt="Question media"
                                className="max-h-56 w-full object-contain bg-slate-50"
                              />
                              <button
                                type="button"
                                onClick={() => updateQuestion(q.id, { mediaUrl: "" }, true)}
                                className="absolute right-2 top-2 rounded-lg bg-slate-900/75 p-1 text-white hover:bg-rose-600 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          {/* Question Answer Preview / Options Editor */}
                          <div className="mt-4" style={{ fontFamily: theme.textFont }}>
                            {q.type === "short_text" && (
                              <div className="w-2/3 border-b border-dashed border-slate-300 pb-1.5 text-xs text-slate-400">
                                Short answer text
                              </div>
                            )}

                            {q.type === "paragraph" && (
                              <div className="w-full border-b border-dashed border-slate-300 pb-4 text-xs text-slate-400">
                                Long answer text
                              </div>
                            )}

                            {q.type === "date" && (
                              <div className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-400">
                                Month, day, year
                              </div>
                            )}

                            {q.type === "time" && (
                              <div className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-400">
                                Time (HH:MM)
                              </div>
                            )}

                            {q.type === "linear_scale" && (
                              <div className="space-y-3 rounded-xl bg-slate-50/70 p-3.5 text-xs">
                                <div className="flex items-center gap-3">
                                  <CustomDropdown
                                    value={String(q.scaleMin ?? 1)}
                                    onChange={(v) =>
                                      updateQuestion(q.id, { scaleMin: Number(v) }, true)
                                    }
                                    widthClass="w-20"
                                    options={[
                                      { label: "0", value: "0" },
                                      { label: "1", value: "1" },
                                    ]}
                                  />
                                  <span className="text-slate-500">to</span>
                                  <CustomDropdown
                                    value={String(q.scaleMax ?? 5)}
                                    onChange={(v) =>
                                      updateQuestion(q.id, { scaleMax: Number(v) }, true)
                                    }
                                    widthClass="w-20"
                                    options={["3", "4", "5", "7", "10"].map((n) => ({
                                      label: n,
                                      value: n,
                                    }))}
                                  />
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <input
                                    value={q.scaleMinLabel || ""}
                                    onChange={(e) =>
                                      updateQuestion(q.id, { scaleMinLabel: e.target.value })
                                    }
                                    placeholder={`Label for ${q.scaleMin ?? 1} (optional)`}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                                  />
                                  <input
                                    value={q.scaleMaxLabel || ""}
                                    onChange={(e) =>
                                      updateQuestion(q.id, { scaleMaxLabel: e.target.value })
                                    }
                                    placeholder={`Label for ${q.scaleMax ?? 5} (optional)`}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                                  />
                                </div>
                              </div>
                            )}

                            {isChoice && (
                              <div className="space-y-2">
                                {(q.options ?? []).map((opt, optIdx) => (
                                  <div key={optIdx} className="flex items-center gap-2.5">
                                    {q.type === "multiple_choice" ? (
                                      <span className="h-4 w-4 shrink-0 rounded-full border-2 border-slate-300" />
                                    ) : q.type === "checkboxes" ? (
                                      <CheckSquare className="h-4 w-4 shrink-0 text-slate-300" />
                                    ) : (
                                      <span className="w-5 text-right text-xs font-medium text-slate-400">
                                        {optIdx + 1}.
                                      </span>
                                    )}
                                    <input
                                      value={opt}
                                      onChange={(e) => {
                                        const nextOpts = [...q.options];
                                        nextOpts[optIdx] = e.target.value;
                                        updateQuestion(q.id, { options: nextOpts });
                                      }}
                                      style={{ fontSize: `${theme.textSize}px` }}
                                      className="flex-1 border-b border-transparent py-1 text-slate-800 hover:border-slate-200 focus:border-blue-500 focus:outline-none"
                                    />
                                    {q.options.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateQuestion(
                                            q.id,
                                            {
                                              options: q.options.filter((_, i) => i !== optIdx),
                                            },
                                            true
                                          )
                                        }
                                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}

                                {q.allowOther && q.type !== "dropdown" && (
                                  <div className="flex items-center gap-2.5">
                                    {q.type === "multiple_choice" ? (
                                      <span className="h-4 w-4 shrink-0 rounded-full border-2 border-slate-300" />
                                    ) : (
                                      <CheckSquare className="h-4 w-4 shrink-0 text-slate-300" />
                                    )}
                                    <span className="flex-1 border-b border-dashed border-slate-200 py-1 text-xs text-slate-400">
                                      Other...
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateQuestion(q.id, { allowOther: false }, true)
                                      }
                                      className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}

                                {/* Add option or add "Other" */}
                                <div className="flex items-center gap-1.5 pt-1 text-xs">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuestion(
                                        q.id,
                                        {
                                          options: [
                                            ...q.options,
                                            `Option ${q.options.length + 1}`,
                                          ],
                                        },
                                        true
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                                  >
                                    <Plus className="h-3.5 w-3.5" /> Add option
                                  </button>

                                  {!q.allowOther && q.type !== "dropdown" && (
                                    <>
                                      <span className="text-slate-400">or</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateQuestion(q.id, { allowOther: true }, true)
                                        }
                                        className="rounded-md px-1.5 py-1 font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
                                      >
                                        add &ldquo;Other&rdquo;
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      {/* Card Footer Controls */}
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-1">
                          <Tooltip label="Move up">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveQuestion(idx, -1);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                          </Tooltip>
                          <Tooltip label="Move down">
                            <button
                              type="button"
                              disabled={idx === questions.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveQuestion(idx, 1);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                          </Tooltip>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Tooltip label="Duplicate">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                duplicateQuestion(idx);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                          </Tooltip>

                          {questions.length > 1 && (
                            <Tooltip label="Delete">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteQuestion(q.id);
                                }}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </Tooltip>
                          )}

                          {!isSection &&
                            q.type !== "title_desc" &&
                            q.type !== "image_block" &&
                            q.type !== "video_block" && (
                              <>
                                <div className="mx-1 h-4 w-px bg-slate-200" />
                                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                                  <span>Required</span>
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={q.required}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      updateQuestion(q.id, { required: !q.required }, true);
                                    }}
                                    style={
                                      q.required ? { backgroundColor: theme.color } : undefined
                                    }
                                    className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer ${
                                      q.required ? "" : "bg-slate-300"
                                    }`}
                                  >
                                    <span
                                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                        q.required ? "left-4.5" : "left-0.5"
                                      }`}
                                    />
                                  </button>
                                </label>

                                {/* Question Card 3-Dot Menu */}
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenCardMenuId((prev) =>
                                        prev === q.id ? null : q.id
                                      );
                                    }}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                                  >
                                    <MoreVertical className="h-4 w-4" />
                                  </button>
                                  {openCardMenuId === q.id && (
                                    <div className="absolute right-0 bottom-full mb-1.5 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl text-xs">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          updateQuestion(
                                            q.id,
                                            { showDescription: !q.showDescription },
                                            true
                                          );
                                          setOpenCardMenuId(null);
                                        }}
                                        className="flex w-full items-center justify-between px-3 py-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                                      >
                                        <span>Description</span>
                                        {q.showDescription && (
                                          <Check className="h-3.5 w-3.5 text-blue-600" />
                                        )}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </>
                            )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Sticky Floating Right Vertical Action Toolbar */}
              <div className="print:hidden sticky top-4 flex flex-col gap-1 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-sm">
                <Tooltip label="Add question (Ctrl+Shift+Enter)">
                  <button
                    type="button"
                    onClick={() => insertBlock("multiple_choice")}
                    className="rounded-xl p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </Tooltip>
                <Tooltip label="Import questions">
                  <button
                    type="button"
                    onClick={() => setActiveModal("import")}
                    className="rounded-xl p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <FileInput className="h-4 w-4" />
                  </button>
                </Tooltip>
                <Tooltip label="Add title and description">
                  <button
                    type="button"
                    onClick={() => insertBlock("title_desc")}
                    className="rounded-xl p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <Type className="h-4 w-4" />
                  </button>
                </Tooltip>
                <Tooltip label="Add image">
                  <button
                    type="button"
                    onClick={() => insertBlock("image_block")}
                    className="rounded-xl p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <ImageIcon className="h-4 w-4" />
                  </button>
                </Tooltip>
                <Tooltip label="Add video">
                  <button
                    type="button"
                    onClick={() => insertBlock("video_block")}
                    className="rounded-xl p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <Video className="h-4 w-4" />
                  </button>
                </Tooltip>
                <Tooltip label="Add section">
                  <button
                    type="button"
                    onClick={() => insertBlock("section_break")}
                    className="rounded-xl p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <SplitSquareVertical className="h-4 w-4" />
                  </button>
                </Tooltip>
              </div>
            </div>
          )}

          {activeTab === "responses" && (
            <FormResponsesPanel
              formId={form._id}
              formTitle={title}
              themeColor={theme.color}
              questions={questions.filter(
                (q) =>
                  q.type !== "title_desc" &&
                  q.type !== "image_block" &&
                  q.type !== "video_block" &&
                  q.type !== "section_break"
              )}
              acceptingResponses={settings.acceptingResponses}
              onToggleAccepting={(next) =>
                setSettings((s) => ({ ...s, acceptingResponses: next }))
              }
              onResponseCountChange={setResponseCount}
              onExportedSheet={onExportedSheet}
            />
          )}

          {activeTab === "settings" && (
            <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-5">
              <h2 className="text-base font-semibold text-slate-900">Form Settings</h2>

              {(
                [
                  {
                    key: "acceptingResponses",
                    label: "Accepting responses",
                    desc: "Allow respondents to submit answers through the public link.",
                  },
                  {
                    key: "collectEmail",
                    label: "Collect email addresses",
                    desc: "Require respondents to enter an email address before submitting.",
                  },
                  {
                    key: "requireLogin",
                    label: "Require Worksuite sign-in",
                    desc: "Only authenticated Worksuite users can open and submit this form.",
                  },
                  {
                    key: "limitOneResponse",
                    label: "Limit to 1 response per email",
                    desc: "Prevents duplicate submissions from the same email address.",
                  },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-800">{item.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings[item.key]}
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                        ...(item.key === "limitOneResponse" && !prev.limitOneResponse
                          ? { collectEmail: true }
                          : {}),
                      }))
                    }
                    style={
                      settings[item.key] ? { backgroundColor: theme.color } : undefined
                    }
                    className={`relative h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                      settings[item.key] ? "" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        settings[item.key] ? "left-4.5" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>
              ))}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800">
                  Confirmation message
                </label>
                <input
                  value={settings.confirmationMessage}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      confirmationMessage: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Theme Drawer */}
        {showThemeDrawer && (
          <FormThemeDrawer
            theme={theme}
            onChange={(patch) => setTheme((prev) => ({ ...prev, ...patch }))}
            onClose={() => setShowThemeDrawer(false)}
          />
        )}
      </div>

      {/* Utility Modals */}
      <PublishFormModal
        open={activeModal === "publish"}
        published={published}
        requireLogin={settings.requireLogin}
        publicUrl={publicUrl}
        onPublish={() => setPublished(true)}
        onUnpublish={() => setPublished(false)}
        onToggleRequireLogin={(val) =>
          setSettings((prev) => ({ ...prev, requireLogin: val }))
        }
        onClose={() => setActiveModal(null)}
      />

      <EmbedHtmlModal
        open={activeModal === "embed"}
        publicUrl={publicUrl}
        onClose={() => setActiveModal(null)}
      />

      <ImportQuestionsModal
        open={activeModal === "import"}
        currentFormId={form._id}
        onImport={(imported) =>
          commitQuestions((prev) => [...prev, ...imported], true)
        }
        onClose={() => setActiveModal(null)}
      />

      <PrefillFormModal
        open={activeModal === "prefill"}
        publicUrl={publicUrl}
        questions={questions}
        onClose={() => setActiveModal(null)}
      />

      <FormShortcutsModal
        open={activeModal === "shortcuts"}
        onClose={() => setActiveModal(null)}
      />
    </div>
  );
}
