"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Code2,
  Copy,
  FileInput,
  Globe,
  Keyboard,
  Link2,
  Loader2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { FormQuestion, FormRecord } from "@/types/workspace";

function ModalShell({
  open,
  title,
  icon: Icon,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  icon: React.ElementType;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Icon className="h-4 w-4 text-blue-600" /> {title}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- 1. Publish Form Modal ---------------- */

export function PublishFormModal({
  open,
  published,
  requireLogin,
  publicUrl,
  onPublish,
  onUnpublish,
  onToggleRequireLogin,
  onClose,
}: {
  open: boolean;
  published: boolean;
  requireLogin: boolean;
  publicUrl: string;
  onPublish: () => void;
  onUnpublish: () => void;
  onToggleRequireLogin: (val: boolean) => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <ModalShell
      open={open}
      title={published ? "Form Published" : "Publish Form"}
      icon={Globe}
      onClose={onClose}
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-slate-600">
          {published
            ? "Your form is live and accepting responses via the link below."
            : "Publishing makes this form accessible via its public responder URL."}
        </p>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
          <div>
            <p className="text-xs font-semibold text-slate-800">Responder access</p>
            <p className="text-[11px] text-slate-500">
              {requireLogin
                ? "Signed-in Worksuite users only"
                : "Anyone with the link can respond"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleRequireLogin(!requireLogin)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
          >
            {requireLogin ? "Make public" : "Require sign-in"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            readOnly
            value={publicUrl}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
          />
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(publicUrl).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <div className="flex items-center justify-between pt-2">
          {published ? (
            <button
              type="button"
              onClick={() => {
                onUnpublish();
                onClose();
              }}
              className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
            >
              Unpublish form
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Close
            </button>
            {!published && (
              <button
                type="button"
                onClick={() => {
                  onPublish();
                  onClose();
                }}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                Publish now
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------------- 2. Embed HTML Modal ---------------- */

export function EmbedHtmlModal({
  open,
  publicUrl,
  onClose,
}: {
  open: boolean;
  publicUrl: string;
  onClose: () => void;
}) {
  const [width, setWidth] = useState("640");
  const [height, setHeight] = useState("780");
  const [copied, setCopied] = useState(false);

  const snippet = `<iframe src="${publicUrl}" width="${width}" height="${height}" frameborder="0" marginheight="0" marginwidth="0">Loading…</iframe>`;

  return (
    <ModalShell open={open} title="Embed HTML" icon={Code2} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-500">Width (px)</label>
            <input
              value={width}
              onChange={(e) => setWidth(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-500">Height (px)</label>
            <input
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <textarea
          readOnly
          rows={3}
          value={snippet}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700 focus:outline-none"
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(snippet).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied snippet" : "Copy HTML"}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------------- 3. Import Questions Modal ---------------- */

export function ImportQuestionsModal({
  open,
  currentFormId,
  onImport,
  onClose,
}: {
  open: boolean;
  currentFormId: string;
  onImport: (imported: FormQuestion[]) => void;
  onClose: () => void;
}) {
  const [forms, setForms] = useState<FormRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedForm, setSelectedForm] = useState<FormRecord | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setSelectedForm(null);
    setCheckedIds(new Set());
    fetch("/api/forms")
      .then((r) => (r.ok ? r.json() : { forms: [] }))
      .then((data) => {
        const others = (data.forms || []).filter(
          (f: FormRecord) => f._id !== currentFormId && !f.trashedAt
        );
        setForms(others);
      })
      .finally(() => setLoading(false));
  }, [open, currentFormId]);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <ModalShell open={open} title="Import questions" icon={FileInput} onClose={onClose}>
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading your forms...
        </div>
      ) : !selectedForm ? (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {forms.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              You have no other forms to import questions from yet.
            </p>
          ) : (
            forms.map((f) => (
              <button
                key={f._id}
                type="button"
                onClick={() => {
                  setSelectedForm(f);
                  setCheckedIds(new Set(f.questions.map((q) => q.id)));
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-left hover:border-blue-300 hover:bg-blue-50/30 cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-800">{f.title}</p>
                  <p className="text-[11px] text-slate-400">
                    {f.questions.length} item{f.questions.length === 1 ? "" : "s"}
                  </p>
                </div>
                <span className="text-xs font-semibold text-blue-600">Select →</span>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSelectedForm(null)}
              className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
            >
              ← Back to forms
            </button>
            <span className="text-xs font-semibold text-slate-700">{selectedForm.title}</span>
          </div>

          <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
            {selectedForm.questions.map((q) => (
              <label
                key={q.id}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checkedIds.has(q.id)}
                  onChange={() => toggleCheck(q.id)}
                  className="h-3.5 w-3.5 accent-blue-600"
                />
                <span className="truncate font-medium text-slate-800">
                  {q.title || "Untitled Question"}
                </span>
                <span className="ml-auto text-[10px] text-slate-400 capitalize">
                  {q.type.replace("_", " ")}
                </span>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={checkedIds.size === 0}
              onClick={() => {
                const chosen = selectedForm.questions
                  .filter((q) => checkedIds.has(q.id))
                  .map((q) => ({
                    ...q,
                    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  }));
                onImport(chosen);
                onClose();
              }}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
            >
              Import ({checkedIds.size})
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

/* ---------------- 4. Pre-fill Link Generator Modal ---------------- */

export function PrefillFormModal({
  open,
  publicUrl,
  questions,
  onClose,
}: {
  open: boolean;
  publicUrl: string;
  questions: FormQuestion[];
  onClose: () => void;
}) {
  const [defaults, setDefaults] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const fillable = questions.filter(
    (q) =>
      q.type !== "title_desc" &&
      q.type !== "image_block" &&
      q.type !== "video_block" &&
      q.type !== "section_break"
  );

  const generateLink = () => {
    const clean: Record<string, string> = {};
    Object.entries(defaults).forEach(([k, v]) => {
      if (v.trim()) clean[k] = v.trim();
    });
    if (Object.keys(clean).length === 0) return publicUrl;
    return `${publicUrl}?prefill=${encodeURIComponent(JSON.stringify(clean))}`;
  };

  return (
    <ModalShell open={open} title="Get pre-filled link" icon={SlidersHorizontal} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-xs text-slate-500">
          Enter default answers for any questions below to generate a pre-filled responder URL.
        </p>

        <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
          {fillable.map((q) => (
            <div key={q.id} className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">
                {q.title || "Untitled Question"}
              </label>
              <input
                value={defaults[q.id] || ""}
                onChange={(e) =>
                  setDefaults((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                placeholder={
                  q.options?.length ? `e.g. ${q.options[0]}` : "Default answer..."
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(generateLink()).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            {copied ? "Pre-filled link copied" : "Copy pre-filled link"}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------------- 5. Keyboard Shortcuts Modal ---------------- */

export function FormShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const rows = [
    ["Add new question", "Ctrl + Shift + Enter"],
    ["Undo last change", "Ctrl + Z"],
    ["Redo change", "Ctrl + Y"],
    ["Print / Save PDF", "Ctrl + P"],
  ];

  return (
    <ModalShell open={open} title="Keyboard shortcuts" icon={Keyboard} onClose={onClose}>
      <div className="divide-y divide-slate-100 text-xs">
        {rows.map(([label, keys]) => (
          <div key={label} className="flex items-center justify-between py-2.5">
            <span className="text-slate-700">{label}</span>
            <kbd className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600">
              {keys}
            </kbd>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}
