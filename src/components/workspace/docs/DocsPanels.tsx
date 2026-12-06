"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Clock,
  FileText,
  History,
  MessageSquare,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import { DocComment, DocRevision, PageSetup } from "@/types/workspace";

export interface OutlineHeading {
  id: string;
  level: number;
  text: string;
  pos: number;
}

/* ---------------- Document Outline (Left Panel) ---------------- */

export function OutlineSidebar({
  headings,
  onJump,
}: {
  headings: OutlineHeading[];
  onJump: (pos: number) => void;
}) {
  return (
    <aside className="print:hidden hidden w-56 shrink-0 border-r border-slate-200/80 bg-[#F8FAFC] p-4 xl:block overflow-y-auto">
      <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <FileText className="h-3.5 w-3.5" /> Outline
      </p>
      {headings.length === 0 ? (
        <p className="text-xs leading-5 text-slate-400">
          Add Heading 1, 2, or 3 blocks to build an automatic document outline.
        </p>
      ) : (
        <div className="space-y-1">
          {headings.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => onJump(h.pos)}
              style={{ paddingLeft: `${(h.level - 1) * 10 + 8}px` }}
              className="block w-full truncate rounded-md py-1.5 pr-2 text-left text-xs text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 transition-colors cursor-pointer"
            >
              {h.text || "Untitled heading"}
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}

/* ---------------- Find & Replace Floating Bar ---------------- */

export function FindReplaceBar({
  onFindReplace,
  onClose,
}: {
  onFindReplace: (find: string, replace: string, all: boolean) => number;
  onClose: () => void;
}) {
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [resultMsg, setResultMsg] = useState("");

  const trigger = (all: boolean) => {
    if (!findText) return;
    const count = onFindReplace(findText, replaceText, all);
    setResultMsg(count > 0 ? `Replaced ${count} match${count > 1 ? "es" : ""}` : "No matches");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="print:hidden fixed right-6 top-28 z-50 w-80 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl shadow-slate-900/10"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Search className="h-3.5 w-3.5 text-blue-600" /> Find & Replace
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-2">
        <input
          value={findText}
          onChange={(e) => setFindText(e.target.value)}
          placeholder="Find text..."
          autoFocus
          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
        />
        <input
          value={replaceText}
          onChange={(e) => setReplaceText(e.target.value)}
          placeholder="Replace with..."
          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
        />
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-slate-500">{resultMsg}</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => trigger(false)}
              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => trigger(true)}
              className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
            >
              Replace All
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/* ---------------- Comments Drawer ---------------- */

export function CommentsDrawer({
  comments,
  selectedQuote,
  onAddComment,
  onToggleResolve,
  onDeleteComment,
  onClose,
}: {
  comments: DocComment[];
  selectedQuote: string;
  onAddComment: (text: string, quote: string) => void;
  onToggleResolve: (id: string) => void;
  onDeleteComment: (id: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAddComment(draft.trim(), selectedQuote);
    setDraft("");
  };

  return (
    <aside className="print:hidden flex w-80 shrink-0 flex-col border-l border-slate-200/80 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <MessageSquare className="h-4 w-4 text-blue-600" /> Comments ({comments.length})
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="border-b border-slate-100 p-4 space-y-2.5">
        {selectedQuote && (
          <div className="rounded-lg border-l-2 border-blue-500 bg-blue-50/50 px-2.5 py-1.5 text-[11px] italic text-slate-600 line-clamp-2">
            &ldquo;{selectedQuote}&rdquo;
          </div>
        )}
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            selectedQuote
              ? "Comment on selected text..."
              : "Highlight text or add a document comment..."
          }
          className="w-full resize-none rounded-lg border border-slate-200 p-2.5 text-xs focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          className="w-full rounded-lg bg-slate-900 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
        >
          Post Comment
        </button>
      </form>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {comments.length === 0 ? (
          <p className="text-center text-xs text-slate-400 pt-6">No comments yet.</p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className={`rounded-xl border p-3 ${
                c.resolved
                  ? "border-slate-100 bg-slate-50/70 opacity-70"
                  : "border-slate-200/80 bg-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-800">{c.author}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleResolve(c.id)}
                    className="rounded p-1 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer"
                    title={c.resolved ? "Reopen" : "Resolve"}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteComment(c.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {c.quote && (
                <p className="mt-1.5 border-l-2 border-slate-200 pl-2 text-[11px] italic text-slate-500 line-clamp-2">
                  &ldquo;{c.quote}&rdquo;
                </p>
              )}
              <p className="mt-1.5 text-xs text-slate-700">{c.text}</p>
              <p className="mt-2 text-[10px] text-slate-400">
                {new Date(c.createdAt).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

/* ---------------- Version History Drawer ---------------- */

export function VersionHistoryDrawer({
  revisions,
  onSaveSnapshot,
  onRestore,
  onClose,
}: {
  revisions: DocRevision[];
  onSaveSnapshot: (label: string) => void;
  onRestore: (rev: DocRevision) => void;
  onClose: () => void;
}) {
  const [label, setLabel] = useState("");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSnapshot(label.trim() || `Snapshot ${revisions.length + 1}`);
    setLabel("");
  };

  return (
    <aside className="print:hidden flex w-80 shrink-0 flex-col border-l border-slate-200/80 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <History className="h-4 w-4 text-blue-600" /> Version History
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSave} className="border-b border-slate-100 p-4 flex gap-2">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Name this version..."
          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
        >
          Save
        </button>
      </form>

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {revisions.length === 0 ? (
          <p className="text-center text-xs text-slate-400 pt-6">
            Save a named version snapshot to restore anytime.
          </p>
        ) : (
          revisions.map((rev) => (
            <div
              key={rev.id}
              className="rounded-xl border border-slate-200/80 bg-white p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">{rev.label}</span>
                <span className="text-[11px] text-slate-400">{rev.wordCount} words</span>
              </div>
              <p className="flex items-center gap-1 text-[11px] text-slate-500">
                <Clock className="h-3 w-3" /> {new Date(rev.savedAt).toLocaleString()}
              </p>
              <button
                type="button"
                onClick={() => onRestore(rev)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Restore this version
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

/* ---------------- Page Setup Modal ---------------- */

export function PageSetupModal({
  open,
  setup,
  onChange,
  onClose,
}: {
  open: boolean;
  setup: PageSetup;
  onChange: (next: PageSetup) => void;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Page Setup</h3>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Paper Size</span>
                <CustomDropdown
                  value={setup.size}
                  onChange={(size) => onChange({ ...setup, size })}
                  widthClass="w-36"
                  options={[
                    { label: "A4 (210 × 297 mm)", value: "A4" },
                    { label: "US Letter", value: "Letter" },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Margins</span>
                <CustomDropdown
                  value={setup.margins}
                  onChange={(margins) => onChange({ ...setup, margins })}
                  widthClass="w-36"
                  options={[
                    { label: "Narrow", value: "narrow" },
                    { label: "Normal", value: "normal" },
                    { label: "Wide", value: "wide" },
                  ]}
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
