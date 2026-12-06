"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  ArchiveRestore,
  Bell,
  Check,
  CheckSquare,
  Copy,
  FileText,
  Image as ImageIcon,
  ListTodo,
  Palette,
  Pin,
  Plus,
  Square,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";
import { KeepChecklistItem, KeepNoteRecord } from "@/types/workspace";

export const KEEP_COLORS = [
  { name: "Default", hex: "#FFFFFF", border: "#E2E8F0" },
  { name: "Coral", hex: "#FEF2F2", border: "#FECACA" },
  { name: "Peach", hex: "#FFF7ED", border: "#FED7AA" },
  { name: "Sand", hex: "#FEFCE8", border: "#FEF08A" },
  { name: "Mint", hex: "#F0FDF4", border: "#BBF7D0" },
  { name: "Sky", hex: "#F0F9FF", border: "#BAE6FD" },
  { name: "Lavender", hex: "#F5F3FF", border: "#DDD6FE" },
  { name: "Blush", hex: "#FDF2F8", border: "#FBCFE8" },
  { name: "Slate", hex: "#F1F5F9", border: "#CBD5E1" },
];

export function getKeepBorder(bgHex: string): string {
  return (
    KEEP_COLORS.find((c) => c.hex.toLowerCase() === bgHex?.toLowerCase())?.border ||
    "#E2E8F0"
  );
}

interface KeepNoteModalProps {
  note: KeepNoteRecord | null;
  allLabels: string[];
  onSave: (id: string, patch: Partial<KeepNoteRecord>) => Promise<void>;
  onDuplicate: (note: KeepNoteRecord) => Promise<void>;
  onCopyToDoc: (note: KeepNoteRecord) => Promise<void>;
  onConvertToTask: (note: KeepNoteRecord) => Promise<void>;
  onTrash: (note: KeepNoteRecord) => Promise<void>;
  onClose: () => void;
}

export function KeepNoteModal({
  note,
  allLabels,
  onSave,
  onDuplicate,
  onCopyToDoc,
  onConvertToTask,
  onTrash,
  onClose,
}: KeepNoteModalProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isChecklist, setIsChecklist] = useState(false);
  const [checklist, setChecklist] = useState<KeepChecklistItem[]>([]);
  const [newItemText, setNewItemText] = useState("");
  const [color, setColor] = useState("#FFFFFF");
  const [pinned, setPinned] = useState(false);
  const [archived, setArchived] = useState(false);
  const [labels, setLabels] = useState<string[]>([]);
  const [reminderAt, setReminderAt] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const [activePopover, setActivePopover] = useState<null | "color" | "labels" | "reminder">(
    null
  );
  const [labelDraft, setLabelDraft] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!note) return;
    setTitle(note.title || "");
    setContent(note.content || "");
    setIsChecklist(Boolean(note.isChecklist));
    setChecklist(note.checklist ? note.checklist.map((i) => ({ ...i })) : []);
    setColor(note.color || "#FFFFFF");
    setPinned(Boolean(note.pinned));
    setArchived(Boolean(note.archived));
    setLabels(note.labels ? [...note.labels] : []);
    setReminderAt(
      note.reminderAt ? new Date(note.reminderAt).toISOString().slice(0, 16) : ""
    );
    setImageUrl(note.imageUrl || "");
    setActivePopover(null);
    setNewItemText("");
  }, [note]);

  if (!note) return null;

  const commitAndClose = async () => {
    const cleanChecklist = checklist.filter((i) => i.text.trim().length > 0);
    if (newItemText.trim()) {
      cleanChecklist.push({
        id: crypto.randomUUID(),
        text: newItemText.trim(),
        checked: false,
      });
    }

    await onSave(note._id, {
      title: title.trim(),
      content,
      isChecklist,
      checklist: cleanChecklist,
      color,
      pinned,
      archived,
      labels,
      reminderAt: reminderAt ? new Date(reminderAt).toISOString() : null,
      imageUrl,
    });
    onClose();
  };

  const toggleChecklistMode = () => {
    if (!isChecklist) {
      const lines = content
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length > 0 && checklist.length === 0) {
        setChecklist(
          lines.map((text) => ({ id: crypto.randomUUID(), text, checked: false }))
        );
      }
      setIsChecklist(true);
    } else {
      if (checklist.length > 0) {
        setContent(checklist.map((i) => i.text).join("\n"));
      }
      setIsChecklist(false);
    }
  };

  const addChecklistItem = () => {
    if (!newItemText.trim()) return;
    setChecklist((prev) => [
      ...prev,
      { id: crypto.randomUUID(), text: newItemText.trim(), checked: false },
    ]);
    setNewItemText("");
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const toggleLabel = (lbl: string) => {
    setLabels((prev) =>
      prev.includes(lbl) ? prev.filter((x) => x !== lbl) : [...prev, lbl]
    );
  };

  const unchecked = checklist.filter((i) => !i.checked);
  const checked = checklist.filter((i) => i.checked);
  const labelChoices = Array.from(new Set([...allLabels, ...labels]));

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => void commitAndClose()}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[1px]"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />

        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 8 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 8 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => e.stopPropagation()}
          style={{
            backgroundColor: color,
            borderColor: getKeepBorder(color),
          }}
          className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        >
          {/* Optional Image Header */}
          {imageUrl && (
            <div className="relative max-h-64 w-full shrink-0 overflow-hidden border-b border-black/5 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt="Note attachment"
                className="max-h-64 w-full object-contain"
              />
              <button
                type="button"
                onClick={() => setImageUrl("")}
                title="Remove image"
                className="absolute right-2.5 top-2.5 rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-rose-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Editable Title & Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title"
                className="w-full bg-transparent text-base font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <Tooltip label={pinned ? "Unpin note" : "Pin note"}>
                <button
                  type="button"
                  onClick={() => setPinned((p) => !p)}
                  className={`rounded-full p-1.5 transition-colors cursor-pointer ${
                    pinned
                      ? "bg-slate-900 text-white"
                      : "text-slate-500 hover:bg-black/5 hover:text-slate-900"
                  }`}
                >
                  <Pin className="h-4 w-4" />
                </button>
              </Tooltip>
            </div>

            {isChecklist ? (
              <div className="space-y-2">
                {unchecked.map((item) => (
                  <div key={item.id} className="group flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setChecklist((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, checked: true } : x
                          )
                        )
                      }
                      className="text-slate-400 hover:text-blue-600 cursor-pointer"
                    >
                      <Square className="h-4 w-4" />
                    </button>
                    <input
                      value={item.text}
                      onChange={(e) =>
                        setChecklist((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, text: e.target.value } : x
                          )
                        )
                      }
                      className="flex-1 bg-transparent text-sm text-slate-800 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setChecklist((prev) => prev.filter((x) => x.id !== item.id))
                      }
                      className="rounded p-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-black/5 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {/* Add Checklist Item Row */}
                <div className="flex items-center gap-2.5 border-t border-black/5 pt-2">
                  <Plus className="h-4 w-4 text-slate-400" />
                  <input
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addChecklistItem();
                      }
                    }}
                    placeholder="List item (press Enter to add)"
                    className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                {checked.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-black/10 pt-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      {checked.length} completed item{checked.length === 1 ? "" : "s"}
                    </p>
                    {checked.map((item) => (
                      <div key={item.id} className="group flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, checked: false } : x
                              )
                            )
                          }
                          className="text-blue-600 cursor-pointer"
                        >
                          <CheckSquare className="h-4 w-4" />
                        </button>
                        <span className="flex-1 text-sm text-slate-400 line-through">
                          {item.text}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) => prev.filter((x) => x.id !== item.id))
                          }
                          className="rounded p-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-black/5 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <textarea
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Take a note..."
                className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            )}

            {/* Reminder & Label Chips */}
            {(reminderAt || labels.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2">
                {reminderAt && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                    <Bell className="h-3 w-3 text-amber-600" />
                    {new Date(reminderAt).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    <button
                      type="button"
                      onClick={() => setReminderAt("")}
                      className="rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                )}
                {labels.map((lbl) => (
                  <span
                    key={lbl}
                    className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                  >
                    {lbl}
                    <button
                      type="button"
                      onClick={() => toggleLabel(lbl)}
                      className="rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <p className="pt-1 text-right text-[10px] text-slate-400">
              Edited {new Date(note.updatedAt).toLocaleString()}
            </p>
          </div>

          {/* Action Popovers (Color / Labels / Reminder) */}
          {activePopover && (
            <div className="border-t border-black/5 bg-white/95 px-5 py-3">
              {activePopover === "color" && (
                <div className="flex flex-wrap items-center gap-2">
                  {KEEP_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      onClick={() => setColor(c.hex)}
                      style={{ backgroundColor: c.hex, borderColor: c.border }}
                      className="flex h-6 w-6 items-center justify-center rounded-full border transition-transform hover:scale-110 cursor-pointer"
                    >
                      {color === c.hex && <Check className="h-3.5 w-3.5 text-slate-800" />}
                    </button>
                  ))}
                </div>
              )}

              {activePopover === "reminder" && (
                <div className="flex items-center gap-2 text-xs">
                  <input
                    type="datetime-local"
                    value={reminderAt}
                    onChange={(e) => setReminderAt(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  {reminderAt && (
                    <button
                      type="button"
                      onClick={() => setReminderAt("")}
                      className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}

              {activePopover === "labels" && (
                <div className="space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      value={labelDraft}
                      onChange={(e) => setLabelDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && labelDraft.trim()) {
                          e.preventDefault();
                          const clean = labelDraft.trim();
                          if (!labels.includes(clean)) setLabels((p) => [...p, clean]);
                          setLabelDraft("");
                        }
                      }}
                      placeholder="Create or filter label..."
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = labelDraft.trim();
                        if (!clean) return;
                        if (!labels.includes(clean)) setLabels((p) => [...p, clean]);
                        setLabelDraft("");
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {labelChoices.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {labelChoices.map((lbl) => {
                        const active = labels.includes(lbl);
                        return (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => toggleLabel(lbl)}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium cursor-pointer ${
                              active
                                ? "bg-blue-600 text-white"
                                : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Bottom Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 px-4 py-2.5">
            <div className="flex items-center gap-0.5">
              <Tooltip label="Background color">
                <button
                  type="button"
                  onClick={() =>
                    setActivePopover((p) => (p === "color" ? null : "color"))
                  }
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-black/5 cursor-pointer"
                >
                  <Palette className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label="Reminder">
                <button
                  type="button"
                  onClick={() =>
                    setActivePopover((p) => (p === "reminder" ? null : "reminder"))
                  }
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-black/5 cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label="Add image">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-black/5 cursor-pointer"
                >
                  <ImageIcon className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label={isChecklist ? "Switch to plain note" : "Convert to checklist"}>
                <button
                  type="button"
                  onClick={toggleChecklistMode}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-black/5 cursor-pointer"
                >
                  <ListTodo className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label="Labels">
                <button
                  type="button"
                  onClick={() =>
                    setActivePopover((p) => (p === "labels" ? null : "labels"))
                  }
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-black/5 cursor-pointer"
                >
                  <Tag className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label={archived ? "Unarchive" : "Archive"}>
                <button
                  type="button"
                  onClick={() => setArchived((a) => !a)}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-black/5 cursor-pointer"
                >
                  {archived ? (
                    <ArchiveRestore className="h-4 w-4" />
                  ) : (
                    <Archive className="h-4 w-4" />
                  )}
                </button>
              </Tooltip>
              <Tooltip label="Make a copy">
                <button
                  type="button"
                  onClick={() => {
                    void onDuplicate({
                      ...note,
                      title,
                      content,
                      isChecklist,
                      checklist,
                      color,
                      labels,
                      imageUrl,
                    });
                    onClose();
                  }}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-black/5 cursor-pointer"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label="Copy to Worksuite Doc">
                <button
                  type="button"
                  onClick={() =>
                    void onCopyToDoc({
                      ...note,
                      title,
                      content,
                      isChecklist,
                      checklist,
                      imageUrl,
                    })
                  }
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label="Convert to Worksuite Task">
                <button
                  type="button"
                  onClick={() =>
                    void onConvertToTask({
                      ...note,
                      title,
                      content,
                      isChecklist,
                      checklist,
                      reminderAt: reminderAt || null,
                    })
                  }
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                >
                  <CheckSquare className="h-4 w-4" />
                </button>
              </Tooltip>
              <Tooltip label="Delete note">
                <button
                  type="button"
                  onClick={() => {
                    void onTrash(note);
                    onClose();
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </Tooltip>
            </div>

            <button
              type="button"
              onClick={() => void commitAndClose()}
              className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Done
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
