"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  ArchiveRestore,
  Bell,
  Check,
  CheckSquare,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Lightbulb,
  List,
  ListTodo,
  Loader2,
  Palette,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Square,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";
import {
  KEEP_COLORS,
  KeepNoteModal,
  getKeepBorder,
} from "@/components/workspace/keep/KeepNoteModal";
import {
  DocRecord,
  KeepChecklistItem,
  KeepNoteRecord,
  TaskRecord,
} from "@/types/workspace";

type KeepScope = "notes" | "reminders" | "archive" | "trash";

interface KeepViewProps {
  onCopiedToDoc?: (doc: DocRecord, openNow?: boolean) => void;
  onConvertedToTask?: (task: TaskRecord, openNow?: boolean) => void;
}

export function KeepView({ onCopiedToDoc, onConvertedToTask }: KeepViewProps) {
  const [notes, setNotes] = useState<KeepNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Navigation & Filters
  const [scope, setScope] = useState<KeepScope>("notes");
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [colorFilter, setColorFilter] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"grid" | "list">("grid");

  // Quick Note Composer
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [draftIsChecklist, setDraftIsChecklist] = useState(false);
  const [draftChecklist, setDraftChecklist] = useState<KeepChecklistItem[]>([]);
  const [draftItemText, setDraftItemText] = useState("");
  const [draftColor, setDraftColor] = useState("#FFFFFF");
  const [draftPinned, setDraftPinned] = useState(false);
  const [draftLabels, setDraftLabels] = useState<string[]>([]);
  const [draftReminder, setDraftReminder] = useState("");
  const [draftImage, setDraftImage] = useState("");
  const [composerPop, setComposerPop] = useState<null | "color" | "label" | "reminder">(
    null
  );
  const [composerLabelInput, setComposerLabelInput] = useState("");
  const [savingComposer, setSavingComposer] = useState(false);

  // Card Popovers & Lightbox
  const [editingNote, setEditingNote] = useState<KeepNoteRecord | null>(null);
  const [cardColorMenuId, setCardColorMenuId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const composerRef = useRef<HTMLDivElement>(null);
  const composerFileRef = useRef<HTMLInputElement>(null);

  const showToast = (text: string, actionLabel?: string, onAction?: () => void) => {
    setToast({ text, actionLabel, onAction });
    setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 4200);
  };

  // Load notes
  useEffect(() => {
    fetch("/api/keep")
      .then((r) => (r.ok ? r.json() : { notes: [] }))
      .then((data) => {
        if (Array.isArray(data.notes)) setNotes(data.notes);
      })
      .finally(() => setLoading(false));
  }, []);

  const resetComposer = () => {
    setDraftTitle("");
    setDraftContent("");
    setDraftIsChecklist(false);
    setDraftChecklist([]);
    setDraftItemText("");
    setDraftColor("#FFFFFF");
    setDraftPinned(false);
    setDraftLabels(activeLabel ? [activeLabel] : []);
    setDraftReminder("");
    setDraftImage("");
    setComposerPop(null);
    setComposerLabelInput("");
    setComposerOpen(false);
  };

  const handleSaveComposer = useCallback(async () => {
    if (savingComposer) return;
    const finalChecklist = [...draftChecklist];
    if (draftItemText.trim()) {
      finalChecklist.push({
        id: crypto.randomUUID(),
        text: draftItemText.trim(),
        checked: false,
      });
    }

    const hasBody =
      draftTitle.trim() ||
      draftContent.trim() ||
      finalChecklist.length > 0 ||
      draftImage;

    if (!hasBody) {
      resetComposer();
      return;
    }

    setSavingComposer(true);
    try {
      const res = await fetch("/api/keep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draftTitle.trim(),
          content: draftContent,
          isChecklist: draftIsChecklist,
          checklist: finalChecklist,
          color: draftColor,
          pinned: draftPinned,
          labels: activeLabel
            ? Array.from(new Set([...draftLabels, activeLabel]))
            : draftLabels,
          reminderAt: draftReminder ? new Date(draftReminder).toISOString() : null,
          imageUrl: draftImage,
        }),
      });
      if (res.ok) {
        const { note } = await res.json();
        setNotes((prev) => [note, ...prev]);
      }
      resetComposer();
    } finally {
      setSavingComposer(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    savingComposer,
    draftTitle,
    draftContent,
    draftIsChecklist,
    draftChecklist,
    draftItemText,
    draftColor,
    draftPinned,
    draftLabels,
    draftReminder,
    draftImage,
    activeLabel,
  ]);

  // Click outside composer to save cleanly
  useEffect(() => {
    if (!composerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (composerRef.current && !composerRef.current.contains(e.target as Node)) {
        void handleSaveComposer();
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [composerOpen, handleSaveComposer]);

  /* ---------------- Note Mutations ---------------- */

  const patchNote = useCallback(
    async (id: string, patch: Partial<KeepNoteRecord>) => {
      setNotes((prev) => prev.map((n) => (n._id === id ? { ...n, ...patch } : n)));
      const res = await fetch(`/api/keep/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const { note } = await res.json();
        if (note) setNotes((prev) => prev.map((n) => (n._id === id ? note : n)));
      }
    },
    []
  );

  const handleTrashNote = useCallback(
    async (note: KeepNoteRecord) => {
      const res = await fetch(`/api/keep/${note._id}`, { method: "DELETE" });
      if (res.ok) {
        const { note: trashed } = await res.json();
        setNotes((prev) => prev.map((n) => (n._id === note._id ? trashed : n)));
        showToast("Note moved to Trash", "Undo", () => {
          void patchNote(note._id, { trashedAt: null });
        });
      }
    },
    [patchNote]
  );

  const handleDeleteForever = useCallback(async (id: string) => {
    const res = await fetch(`/api/keep/${id}?permanent=true`, { method: "DELETE" });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n._id !== id));
      showToast("Note deleted permanently");
    }
  }, []);

  const handleEmptyTrash = useCallback(async () => {
    const res = await fetch("/api/keep/empty-trash", { method: "DELETE" });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => !n.trashedAt));
      showToast("Trash emptied");
    }
  }, []);

  const handleDuplicateNote = useCallback(async (note: KeepNoteRecord) => {
    const res = await fetch("/api/keep", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: note.title ? `${note.title} (Copy)` : "",
        content: note.content,
        isChecklist: note.isChecklist,
        checklist: note.checklist.map((i) => ({ ...i, id: crypto.randomUUID() })),
        color: note.color,
        pinned: false,
        labels: note.labels,
        imageUrl: note.imageUrl,
      }),
    });
    if (res.ok) {
      const { note: copy } = await res.json();
      setNotes((prev) => [copy, ...prev]);
      showToast("Note duplicated");
    }
  }, []);

  const handleCopyToDoc = useCallback(
    async (note: KeepNoteRecord) => {
      const title = note.title || "Keep Note";
      const imgHtml = note.imageUrl
        ? `<p><img src="${note.imageUrl}" alt="Note image" style="max-width:100%;border-radius:10px;" /></p>`
        : "";
      const bodyHtml = note.isChecklist
        ? `<ul>${note.checklist
            .map(
              (i) =>
                `<li>${i.checked ? "<s>" : ""}${i.text}${i.checked ? "</s>" : ""}</li>`
            )
            .join("")}</ul>`
        : `<p>${note.content.replace(/\n/g, "<br/>")}</p>`;

      const res = await fetch("/api/docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content: `<h1>${title}</h1>${imgHtml}${bodyHtml}`,
          wordCount: (title + " " + note.content).trim().split(/\s+/).length,
        }),
      });
      if (res.ok) {
        const { doc } = await res.json();
        onCopiedToDoc?.(doc, false);
        showToast("Copied to Worksuite Docs", "Open Doc →", () =>
          onCopiedToDoc?.(doc, true)
        );
      }
    },
    [onCopiedToDoc]
  );

  const handleConvertToTask = useCallback(
    async (note: KeepNoteRecord) => {
      const taskTitle =
        note.title ||
        (note.isChecklist
          ? note.checklist[0]?.text || "Note checklist"
          : note.content.split("\n")[0]?.slice(0, 80) || "New task from Keep");
      const taskNotes = note.isChecklist
        ? note.checklist
            .map((i) => `${i.checked ? "[x]" : "[ ]"} ${i.text}`)
            .join("\n")
        : note.content;
      const dueDate = note.reminderAt
        ? new Date(note.reminderAt).toISOString().slice(0, 10)
        : undefined;

      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle,
          notes: taskNotes,
          dueDate,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const createdTask = data.task || data;
        if (createdTask?._id) {
          onConvertedToTask?.(createdTask, false);
          showToast("Added to Worksuite Tasks", "View Tasks →", () =>
            onConvertedToTask?.(createdTask, true)
          );
        }
      }
    },
    [onConvertedToTask]
  );

  /* ---------------- Derived Filters ---------------- */

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    notes
      .filter((n) => !n.trashedAt)
      .forEach((n) => (n.labels ?? []).forEach((l) => set.add(l)));
    return Array.from(set).sort();
  }, [notes]);

  const counts = useMemo(
    () => ({
      notes: notes.filter((n) => !n.trashedAt && !n.archived).length,
      reminders: notes.filter((n) => !n.trashedAt && Boolean(n.reminderAt)).length,
      archive: notes.filter((n) => !n.trashedAt && n.archived).length,
      trash: notes.filter((n) => Boolean(n.trashedAt)).length,
    }),
    [notes]
  );

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (scope === "trash") {
        if (!n.trashedAt) return false;
      } else {
        if (n.trashedAt) return false;
        if (scope === "archive" && !n.archived) return false;
        if (scope === "notes" && n.archived) return false;
        if (scope === "reminders" && !n.reminderAt) return false;
      }

      if (activeLabel && !(n.labels ?? []).includes(activeLabel)) return false;
      if (colorFilter && n.color.toLowerCase() !== colorFilter.toLowerCase()) {
        return false;
      }

      if (q) {
        const hay = [
          n.title,
          n.content,
          ...(n.labels ?? []),
          ...(n.checklist ?? []).map((i) => i.text),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, scope, activeLabel, colorFilter, query]);

  const pinnedNotes = useMemo(
    () => (scope === "notes" ? filteredNotes.filter((n) => n.pinned) : []),
    [filteredNotes, scope]
  );
  const otherNotes = useMemo(
    () => (scope === "notes" ? filteredNotes.filter((n) => !n.pinned) : filteredNotes),
    [filteredNotes, scope]
  );

  const renderNoteCard = (note: KeepNoteRecord) => {
    const isTrashed = Boolean(note.trashedAt);
    const unchecked = (note.checklist ?? []).filter((i) => !i.checked);
    const checkedCount = (note.checklist ?? []).filter((i) => i.checked).length;

    return (
      <div
        key={note._id}
        onClick={() => {
          if (!isTrashed) setEditingNote(note);
        }}
        style={{
          backgroundColor: note.color || "#FFFFFF",
          borderColor: getKeepBorder(note.color || "#FFFFFF"),
        }}
        className={`group relative mb-3.5 break-inside-avoid rounded-2xl border transition-all ${
          isTrashed
            ? "opacity-90"
            : "hover:shadow-md hover:border-slate-300 cursor-pointer"
        }`}
      >
        {note.imageUrl && (
          <div className="max-h-48 w-full overflow-hidden rounded-t-[15px] border-b border-black/5 bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={note.imageUrl}
              alt="Note media"
              className="max-h-48 w-full object-cover"
            />
          </div>
        )}

        <div className="p-4 space-y-2.5">
          {/* Title & Quick Pin */}
          <div className="flex items-start justify-between gap-2">
            {note.title ? (
              <h3 className="text-sm font-bold leading-snug text-slate-900">
                {note.title}
              </h3>
            ) : (
              <span />
            )}

            {!isTrashed && (
              <Tooltip label={note.pinned ? "Unpin" : "Pin note"}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void patchNote(note._id, {
                      pinned: !note.pinned,
                      archived: false,
                    });
                  }}
                  className={`rounded-full p-1 transition-opacity cursor-pointer ${
                    note.pinned
                      ? "bg-slate-900 text-white opacity-100"
                      : "text-slate-500 opacity-0 group-hover:opacity-100 hover:bg-black/5"
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
            )}
          </div>

          {/* Body: Interactive Checklist OR Text */}
          {note.isChecklist ? (
            <div className="space-y-1.5">
              {unchecked.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isTrashed) return;
                    const nextList = note.checklist.map((x) =>
                      x.id === item.id ? { ...x, checked: !x.checked } : x
                    );
                    void patchNote(note._id, { checklist: nextList });
                  }}
                  className="flex items-start gap-2 text-xs text-slate-700 hover:text-slate-900"
                >
                  <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="leading-snug">{item.text}</span>
                </div>
              ))}
              {unchecked.length > 8 && (
                <p className="text-[11px] font-medium text-slate-400">
                  +{unchecked.length - 8} more items
                </p>
              )}
              {checkedCount > 0 && (
                <p className="pt-1 text-[11px] font-medium text-slate-400">
                  + {checkedCount} ticked item{checkedCount === 1 ? "" : "s"}
                </p>
              )}
            </div>
          ) : (
            note.content && (
              <p className="line-clamp-8 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {note.content}
              </p>
            )
          )}

          {/* Reminder & Labels Chips */}
          {(note.reminderAt || (note.labels?.length ?? 0) > 0) && (
            <div className="flex flex-wrap gap-1 pt-1">
              {note.reminderAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                  <Bell className="h-2.5 w-2.5 text-amber-600" />
                  {new Date(note.reminderAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              )}
              {(note.labels ?? []).map((lbl) => (
                <span
                  key={lbl}
                  className="rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                >
                  {lbl}
                </span>
              ))}
            </div>
          )}

          {/* Hover Footer Action Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex items-center justify-between pt-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
          >
            {isTrashed ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void patchNote(note._id, { trashedAt: null });
                    showToast("Note restored");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/90 border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> Restore
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteForever(note._id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/90 border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" /> Delete forever
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-0.5">
                  <Tooltip label="Color">
                    <button
                      type="button"
                      onClick={() =>
                        setCardColorMenuId((prev) =>
                          prev === note._id ? null : note._id
                        )
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-black/5 hover:text-slate-800 cursor-pointer"
                    >
                      <Palette className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip label={note.archived ? "Unarchive" : "Archive"}>
                    <button
                      type="button"
                      onClick={() => {
                        const nextArch = !note.archived;
                        void patchNote(note._id, { archived: nextArch, pinned: false });
                        showToast(
                          nextArch ? "Note archived" : "Note unarchived",
                          "Undo",
                          () => void patchNote(note._id, { archived: !nextArch })
                        );
                      }}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-black/5 hover:text-slate-800 cursor-pointer"
                    >
                      {note.archived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </Tooltip>
                  <Tooltip label="Copy to Worksuite Doc">
                    <button
                      type="button"
                      onClick={() => void handleCopyToDoc(note)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip label="Convert to Task">
                    <button
                      type="button"
                      onClick={() => void handleConvertToTask(note)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                </div>

                <Tooltip label="Delete">
                  <button
                    type="button"
                    onClick={() => void handleTrashNote(note)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
              </>
            )}

            {/* Quick Inline Color Swatch Popover */}
            {cardColorMenuId === note._id && (
              <div className="absolute left-0 bottom-full mb-1.5 z-30 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                {KEEP_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => {
                      void patchNote(note._id, { color: c.hex });
                      setCardColorMenuId(null);
                    }}
                    style={{ backgroundColor: c.hex, borderColor: c.border }}
                    className="flex h-5 w-5 items-center justify-center rounded-full border hover:scale-110 transition-transform cursor-pointer"
                  >
                    {note.color === c.hex && <Check className="h-3 w-3 text-slate-800" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const gridClass =
    layout === "grid"
      ? "columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3.5"
      : "mx-auto max-w-2xl space-y-3";

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC] overflow-hidden">
      <input
        ref={composerFileRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") {
              setDraftImage(reader.result);
              setComposerOpen(true);
            }
          };
          reader.readAsDataURL(file);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Top Keep Header & Filter Bar */}
      <div className="shrink-0 border-b border-slate-200/80 bg-white px-5 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
              <Lightbulb className="h-4.5 w-4.5" />
            </span>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                Worksuite Keep
              </h1>
              <p className="text-[11px] text-slate-500">
                Quick notes, checklists, labels & instant Doc/Task export
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Pills */}
            <div className="inline-flex rounded-xl border border-slate-200/90 bg-slate-50 p-0.5 text-xs">
              {(
                [
                  { id: "notes", label: "Notes", count: counts.notes },
                  { id: "reminders", label: "Reminders", count: counts.reminders },
                  { id: "archive", label: "Archive", count: counts.archive },
                  { id: "trash", label: "Trash", count: counts.trash },
                ] as { id: KeepScope; label: string; count: number }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setScope(tab.id);
                    setActiveLabel(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                    scope === tab.id && !activeLabel
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span className="text-[10px] text-slate-400">{tab.count}</span>
                  )}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes..."
                className="w-40 sm:w-52 rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Grid / List Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200/90 bg-slate-50 p-0.5">
              <Tooltip label="Masonry grid">
                <button
                  type="button"
                  onClick={() => setLayout("grid")}
                  className={`rounded-lg p-1.5 cursor-pointer ${
                    layout === "grid"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-400 hover:text-slate-700"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
              <Tooltip label="Single column list">
                <button
                  type="button"
                  onClick={() => setLayout("list")}
                  className={`rounded-lg p-1.5 cursor-pointer ${
                    layout === "list"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-400 hover:text-slate-700"
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
            </div>
          </div>
        </div>

        {/* Dynamic Labels & Color Filter Strip */}
        {(allLabels.length > 0 || colorFilter) && scope !== "trash" && (
          <div className="mx-auto mt-3 flex max-w-6xl flex-wrap items-center gap-1.5">
            {allLabels.map((lbl) => {
              const active = activeLabel === lbl;
              return (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => {
                    setScope("notes");
                    setActiveLabel(active ? null : lbl);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <Tag className="h-2.5 w-2.5" />
                  {lbl}
                </button>
              );
            })}

            <div className="ml-auto flex items-center gap-1">
              {KEEP_COLORS.slice(1).map((c) => {
                const active = colorFilter === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    title={`Filter by ${c.name}`}
                    onClick={() => setColorFilter(active ? null : c.hex)}
                    style={{ backgroundColor: c.hex, borderColor: c.border }}
                    className={`flex h-4 w-4 items-center justify-center rounded-full border cursor-pointer ${
                      active ? "ring-2 ring-slate-900/40 scale-110" : ""
                    }`}
                  >
                    {active && <Check className="h-2.5 w-2.5 text-slate-800" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Scrollable Pinboard */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Expandable "Take a note..." Composer (Visible on Notes & Reminders tabs) */}
          {(scope === "notes" || scope === "reminders") && (
            <div
              ref={composerRef}
              style={{
                backgroundColor: draftColor,
                borderColor: getKeepBorder(draftColor),
              }}
              className="mx-auto max-w-xl rounded-2xl border shadow-sm transition-all"
            >
              {!composerOpen ? (
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftIsChecklist(false);
                      setComposerOpen(true);
                    }}
                    className="flex-1 text-left text-sm font-medium text-slate-400 cursor-text"
                  >
                    Take a note...
                  </button>
                  <div className="flex items-center gap-1">
                    <Tooltip label="New checklist">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftIsChecklist(true);
                          setComposerOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      >
                        <ListTodo className="h-4 w-4" />
                      </button>
                    </Tooltip>
                    <Tooltip label="New note with image">
                      <button
                        type="button"
                        onClick={() => composerFileRef.current?.click()}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      >
                        <ImageIcon className="h-4 w-4" />
                      </button>
                    </Tooltip>
                  </div>
                </div>
              ) : (
                <div>
                  {draftImage && (
                    <div className="relative max-h-56 overflow-hidden rounded-t-[15px] border-b border-black/5 bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={draftImage}
                        alt="Draft attachment"
                        className="max-h-56 w-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setDraftImage("")}
                        className="absolute right-2 top-2 rounded-lg bg-slate-900/75 p-1 text-white hover:bg-rose-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        autoFocus={!draftIsChecklist}
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        placeholder="Title"
                        className="w-full bg-transparent text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                      />
                      <Tooltip label={draftPinned ? "Unpin" : "Pin note"}>
                        <button
                          type="button"
                          onClick={() => setDraftPinned((p) => !p)}
                          className={`rounded-full p-1.5 cursor-pointer ${
                            draftPinned
                              ? "bg-slate-900 text-white"
                              : "text-slate-500 hover:bg-black/5"
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </div>

                    {draftIsChecklist ? (
                      <div className="space-y-1.5">
                        {draftChecklist.map((item) => (
                          <div key={item.id} className="flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftChecklist((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id
                                      ? { ...x, checked: !x.checked }
                                      : x
                                  )
                                )
                              }
                              className="text-slate-400 cursor-pointer"
                            >
                              {item.checked ? (
                                <CheckSquare className="h-3.5 w-3.5 text-blue-600" />
                              ) : (
                                <Square className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <span
                              className={`flex-1 ${
                                item.checked
                                  ? "line-through text-slate-400"
                                  : "text-slate-800"
                              }`}
                            >
                              {item.text}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftChecklist((prev) =>
                                  prev.filter((x) => x.id !== item.id)
                                )
                              }
                              className="text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}

                        <div className="flex items-center gap-2 pt-1">
                          <Plus className="h-3.5 w-3.5 text-slate-400" />
                          <input
                            autoFocus
                            value={draftItemText}
                            onChange={(e) => setDraftItemText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                if (!draftItemText.trim()) return;
                                setDraftChecklist((prev) => [
                                  ...prev,
                                  {
                                    id: crypto.randomUUID(),
                                    text: draftItemText.trim(),
                                    checked: false,
                                  },
                                ]);
                                setDraftItemText("");
                              }
                            }}
                            placeholder="List item (press Enter)"
                            className="flex-1 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <textarea
                        rows={3}
                        value={draftContent}
                        onChange={(e) => setDraftContent(e.target.value)}
                        placeholder="Take a note..."
                        className="w-full resize-none bg-transparent text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none"
                      />
                    )}

                    {(draftReminder || draftLabels.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {draftReminder && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                            <Bell className="h-2.5 w-2.5 text-amber-600" />
                            {new Date(draftReminder).toLocaleDateString()}
                          </span>
                        )}
                        {draftLabels.map((lbl) => (
                          <span
                            key={lbl}
                            className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                          >
                            {lbl}
                            <button
                              type="button"
                              onClick={() =>
                                setDraftLabels((p) => p.filter((x) => x !== lbl))
                              }
                              className="cursor-pointer"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Composer Sub-Popovers */}
                  {composerPop === "color" && (
                    <div className="flex flex-wrap gap-1.5 border-t border-black/5 bg-white/90 px-4 py-2.5">
                      {KEEP_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setDraftColor(c.hex)}
                          style={{ backgroundColor: c.hex, borderColor: c.border }}
                          className="flex h-5 w-5 items-center justify-center rounded-full border cursor-pointer"
                        >
                          {draftColor === c.hex && (
                            <Check className="h-3 w-3 text-slate-800" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {composerPop === "reminder" && (
                    <div className="flex items-center gap-2 border-t border-black/5 bg-white/90 px-4 py-2.5">
                      <input
                        type="datetime-local"
                        value={draftReminder}
                        onChange={(e) => setDraftReminder(e.target.value)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                  )}

                  {composerPop === "label" && (
                    <div className="flex items-center gap-1.5 border-t border-black/5 bg-white/90 px-4 py-2.5">
                      <input
                        value={composerLabelInput}
                        onChange={(e) => setComposerLabelInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && composerLabelInput.trim()) {
                            e.preventDefault();
                            const clean = composerLabelInput.trim();
                            if (!draftLabels.includes(clean)) {
                              setDraftLabels((p) => [...p, clean]);
                            }
                            setComposerLabelInput("");
                          }
                        }}
                        placeholder="Add label..."
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const clean = composerLabelInput.trim();
                          if (!clean) return;
                          if (!draftLabels.includes(clean)) {
                            setDraftLabels((p) => [...p, clean]);
                          }
                          setComposerLabelInput("");
                        }}
                        className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  )}

                  {/* Composer Action Bar */}
                  <div className="flex items-center justify-between border-t border-black/5 px-3 py-2">
                    <div className="flex items-center gap-0.5">
                      <Tooltip label="Color">
                        <button
                          type="button"
                          onClick={() =>
                            setComposerPop((p) => (p === "color" ? null : "color"))
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-black/5 cursor-pointer"
                        >
                          <Palette className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip label="Reminder">
                        <button
                          type="button"
                          onClick={() =>
                            setComposerPop((p) => (p === "reminder" ? null : "reminder"))
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-black/5 cursor-pointer"
                        >
                          <Bell className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip label="Label">
                        <button
                          type="button"
                          onClick={() =>
                            setComposerPop((p) => (p === "label" ? null : "label"))
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-black/5 cursor-pointer"
                        >
                          <Tag className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip label="Attach image">
                        <button
                          type="button"
                          onClick={() => composerFileRef.current?.click()}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-black/5 cursor-pointer"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip label="Toggle checklist">
                        <button
                          type="button"
                          onClick={() => setDraftIsChecklist((c) => !c)}
                          className={`rounded-lg p-1.5 cursor-pointer ${
                            draftIsChecklist
                              ? "bg-blue-50 text-blue-600"
                              : "text-slate-500 hover:bg-black/5"
                          }`}
                        >
                          <ListTodo className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </div>

                    <button
                      type="button"
                      disabled={savingComposer}
                      onClick={() => void handleSaveComposer()}
                      className="rounded-lg px-3.5 py-1 text-xs font-semibold text-slate-700 hover:bg-black/5 cursor-pointer"
                    >
                      {savingComposer ? "Saving..." : "Close"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Trash Banner */}
          {scope === "trash" && counts.trash > 0 && (
            <div className="mx-auto flex max-w-3xl items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-xs">
              <span className="text-slate-700">
                Notes in Trash can be restored or deleted permanently.
              </span>
              <button
                type="button"
                onClick={() => void handleEmptyTrash()}
                className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Empty trash
              </button>
            </div>
          )}

          {/* Notes Canvas */}
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-amber-500" /> Loading your notes...
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="py-20 text-center">
              <Lightbulb className="mx-auto mb-3 h-10 w-10 text-slate-200" />
              <p className="text-sm font-semibold text-slate-600">
                {scope === "trash"
                  ? "No notes in Trash"
                  : scope === "archive"
                  ? "Your archive is empty"
                  : scope === "reminders"
                  ? "No notes with reminders"
                  : "Notes you add appear here"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Jot down quick ideas, checklists, or snippets and convert them to Docs or Tasks anytime.
              </p>
            </div>
          ) : (
            <div className="space-y-6 pb-12">
              {pinnedNotes.length > 0 && (
                <section className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Pinned
                  </p>
                  <div className={gridClass}>{pinnedNotes.map(renderNoteCard)}</div>
                </section>
              )}

              {otherNotes.length > 0 && (
                <section className="space-y-2.5">
                  {pinnedNotes.length > 0 && (
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Others
                    </p>
                  )}
                  <div className={gridClass}>{otherNotes.map(renderNoteCard)}</div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Full Note Editor Lightbox */}
      <KeepNoteModal
        note={editingNote}
        allLabels={allLabels}
        onSave={patchNote}
        onDuplicate={handleDuplicateNote}
        onCopyToDoc={handleCopyToDoc}
        onConvertToTask={handleConvertToTask}
        onTrash={handleTrashNote}
        onClose={() => setEditingNote(null)}
      />

      {/* Undo / Cross-App Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
          >
            <span>{toast.text}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className="font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                {toast.actionLabel}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
