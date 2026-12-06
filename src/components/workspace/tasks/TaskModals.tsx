"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  FileText,
  Link2,
  Paperclip,
  Repeat,
  Sheet as SheetIcon,
  Target,
  X,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import {
  DocRecord,
  SheetRecord,
  TaskAttachment,
  TaskListRecord,
  TaskRecord,
} from "@/types/workspace";

/* ---------------- Create / Rename List Modal ---------------- */

export function ListNameModal({
  open,
  title,
  initialValue = "",
  submitLabel = "Done",
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  initialValue?: string;
  submitLabel?: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialValue);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setName(initialValue);
  }, [open, initialValue]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSubmit(name.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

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
          <motion.form
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter list name..."
              autoFocus
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {submitLabel}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Edit Deadline Modal ---------------- */

export function DeadlineModal({
  task,
  onSave,
  onClose,
}: {
  task: TaskRecord | null;
  onSave: (taskId: string, deadline: string) => Promise<void>;
  onClose: () => void;
}) {
  const [date, setDate] = useState("");

  useEffect(() => {
    if (task) setDate(task.deadline || "");
  }, [task]);

  return (
    <AnimatePresence>
      {task && (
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
            className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Target className="h-4 w-4 text-rose-500" /> Edit deadline
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="truncate text-xs text-slate-500">{task.title}</p>

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
            />

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={async () => {
                  await onSave(task._id, "");
                  onClose();
                }}
                className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
              >
                Remove
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onSave(task._id, date);
                    onClose();
                  }}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Attach Doc, Sheet, or URL Modal ---------------- */

export function AttachmentModal({
  task,
  docs,
  sheets,
  onAttach,
  onClose,
}: {
  task: TaskRecord | null;
  docs: DocRecord[];
  sheets: SheetRecord[];
  onAttach: (task: TaskRecord, attachment: TaskAttachment) => Promise<void>;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"workspace" | "url">("workspace");
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");

  useEffect(() => {
    if (task) {
      setUrl("");
      setLabel("");
      setTab(docs.length + sheets.length > 0 ? "workspace" : "url");
    }
  }, [task, docs.length, sheets.length]);

  const handleAttachUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !url.trim()) return;
    const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    await onAttach(task, {
      id: crypto.randomUUID(),
      type: "link",
      label: label.trim() || normalized.replace(/^https?:\/\//, "").slice(0, 28),
      url: normalized,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {task && (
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
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Paperclip className="h-4 w-4 text-blue-600" /> Add attachment
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab("workspace")}
                className={`flex-1 rounded-md py-1.5 font-medium cursor-pointer ${
                  tab === "workspace" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"
                }`}
              >
                Workspace Files
              </button>
              <button
                type="button"
                onClick={() => setTab("url")}
                className={`flex-1 rounded-md py-1.5 font-medium cursor-pointer ${
                  tab === "url" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"
                }`}
              >
                External Link
              </button>
            </div>

            {tab === "workspace" ? (
              <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {docs.length === 0 && sheets.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No Docs or Sheets yet. Switch to External Link to attach a URL.
                  </p>
                ) : (
                  <>
                    {docs.map((d) => (
                      <button
                        key={d._id}
                        type="button"
                        onClick={async () => {
                          await onAttach(task, {
                            id: crypto.randomUUID(),
                            type: "doc",
                            label: d.title,
                            targetId: d._id,
                          });
                          onClose();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl border border-slate-100 px-3 py-2 text-left hover:border-blue-200 hover:bg-blue-50/50 transition-colors cursor-pointer"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-blue-600" />
                        <span className="truncate text-xs font-medium text-slate-800">{d.title}</span>
                        <span className="ml-auto text-[10px] text-slate-400">Doc</span>
                      </button>
                    ))}
                    {sheets.map((s) => (
                      <button
                        key={s._id}
                        type="button"
                        onClick={async () => {
                          await onAttach(task, {
                            id: crypto.randomUUID(),
                            type: "sheet",
                            label: s.title,
                            targetId: s._id,
                          });
                          onClose();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl border border-slate-100 px-3 py-2 text-left hover:border-emerald-200 hover:bg-emerald-50/50 transition-colors cursor-pointer"
                      >
                        <SheetIcon className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="truncate text-xs font-medium text-slate-800">{s.title}</span>
                        <span className="ml-auto text-[10px] text-slate-400">Sheet</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            ) : (
              <form onSubmit={handleAttachUrl} className="space-y-3">
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://example.com/report"
                    required
                    autoFocus
                    className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Optional display label..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Attach Link
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Full + Create Task Modal ---------------- */

export function CreateTaskModal({
  open,
  lists,
  defaultListId,
  onCreate,
  onClose,
}: {
  open: boolean;
  lists: TaskListRecord[];
  defaultListId: string;
  onCreate: (payload: {
    listId: string;
    title: string;
    details: string;
    dueDate: string;
    dueTime: string;
    deadline: string;
    priority: "Low" | "Medium" | "High";
    recurrence: "none" | "daily" | "weekly" | "monthly";
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [listId, setListId] = useState(defaultListId);
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [deadline, setDeadline] = useState("");
  const [priority, setPriority] = useState<"Low" | "Medium" | "High">("Medium");
  const [recurrence, setRecurrence] = useState<"none" | "daily" | "weekly" | "monthly">("none");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle("");
      setDetails("");
      setListId(defaultListId);
      setDueDate("");
      setDueTime("");
      setDeadline("");
      setPriority("Medium");
      setRecurrence("none");
    }
  }, [open, defaultListId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onCreate({
        listId,
        title: title.trim(),
        details: details.trim(),
        dueDate,
        dueTime,
        deadline,
        priority,
        recurrence,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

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
          <motion.form
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Create task</h3>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add title..."
              required
              autoFocus
              className="w-full border-b border-slate-200 pb-2 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />

            <textarea
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Add description or details..."
              className="w-full resize-none rounded-xl border border-slate-200 p-2.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  <Calendar className="h-3 w-3" /> Scheduled date
                </span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </label>

              <label className="space-y-1">
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  <Target className="h-3 w-3 text-rose-500" /> Hard deadline
                </span>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {lists.length > 0 && (
                <CustomDropdown
                  value={listId}
                  onChange={setListId}
                  widthClass="flex-1 min-w-[120px]"
                  options={lists.map((l) => ({ label: l.name, value: l._id }))}
                />
              )}

              <CustomDropdown
                value={priority}
                onChange={setPriority}
                widthClass="w-28"
                options={[
                  { label: "Low", value: "Low" },
                  { label: "Medium", value: "Medium" },
                  { label: "High", value: "High" },
                ]}
              />

              <div className="flex items-center gap-1">
                <Repeat className="h-3.5 w-3.5 text-slate-400" />
                <CustomDropdown
                  value={recurrence}
                  onChange={setRecurrence}
                  widthClass="w-32"
                  options={[
                    { label: "No repeat", value: "none" },
                    { label: "Daily", value: "daily" },
                    { label: "Weekly", value: "weekly" },
                    { label: "Monthly", value: "monthly" },
                  ]}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
