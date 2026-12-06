"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Presentation,
  Send,
  X,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import {
  ClassroomAttachment,
  ClassroomMember,
  ClassroomSubmissionRecord,
  ClassworkItemRecord,
  ClassworkKind,
  DocRecord,
  FormRecord,
  SheetRecord,
  SlideDeckRecord,
} from "@/types/workspace";

export const CLASS_THEME_COLORS = [
  { name: "Worksuite Blue", hex: "#2563EB" },
  { name: "Emerald", hex: "#059669" },
  { name: "Indigo", hex: "#4F46E5" },
  { name: "Amber", hex: "#D97706" },
  { name: "Violet", hex: "#7C3AED" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Slate", hex: "#1E293B" },
];

export function AttachmentChip({
  att,
  onOpen,
  onRemove,
}: {
  att: ClassroomAttachment;
  onOpen?: (att: ClassroomAttachment) => void;
  onRemove?: () => void;
}) {
  const icon =
    att.kind === "doc" ? (
      <FileText className="h-3.5 w-3.5 text-blue-600" />
    ) : att.kind === "sheet" ? (
      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
    ) : att.kind === "slide" ? (
      <Presentation className="h-3.5 w-3.5 text-amber-500" />
    ) : att.kind === "form" ? (
      <ClipboardList className="h-3.5 w-3.5 text-violet-600" />
    ) : (
      <Link2 className="h-3.5 w-3.5 text-slate-500" />
    );

  return (
    <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-1.5 text-xs">
      {icon}
      <button
        type="button"
        onClick={() => onOpen?.(att)}
        className="max-w-[200px] truncate font-medium text-slate-800 hover:text-blue-600 hover:underline cursor-pointer"
      >
        {att.title}
      </button>
      {att.kind === "link" && att.url && (
        <ExternalLink className="h-3 w-3 text-slate-400" />
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

/* ---------------- Reusable Attachment Picker ---------------- */

export function SuiteAttachmentPicker({
  docs,
  sheets,
  decks,
  forms,
  onAttach,
}: {
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks: SlideDeckRecord[];
  forms: FormRecord[];
  onAttach: (att: ClassroomAttachment) => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"drive" | "link">("drive");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  const driveFiles: ClassroomAttachment[] = [
    ...docs.slice(0, 6).map((d) => ({
      id: `att-${d._id}`,
      kind: "doc" as const,
      title: d.title,
      resourceId: d._id,
    })),
    ...sheets.slice(0, 6).map((s) => ({
      id: `att-${s._id}`,
      kind: "sheet" as const,
      title: s.title,
      resourceId: s._id,
    })),
    ...decks.slice(0, 6).map((d) => ({
      id: `att-${d._id}`,
      kind: "slide" as const,
      title: d.title,
      resourceId: d._id,
    })),
    ...forms.slice(0, 6).map((f) => ({
      id: `att-${f._id}`,
      kind: "form" as const,
      title: f.title,
      resourceId: f._id,
      url: `/f/${f.publicToken}`,
    })),
  ];

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
      >
        <Paperclip className="h-3.5 w-3.5 text-blue-600" /> Attach Worksuite file / link
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 z-50 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setTab("drive")}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  tab === "drive" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"
                }`}
              >
                Worksuite Files
              </button>
              <button
                type="button"
                onClick={() => setTab("link")}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  tab === "link" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"
                }`}
              >
                URL Link
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {tab === "drive" ? (
            <div className="max-h-52 space-y-1 overflow-y-auto">
              {driveFiles.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  No Docs, Sheets, Slides, or Forms yet.
                </p>
              ) : (
                driveFiles.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      onAttach({ ...f, id: `${f.id}-${Date.now()}` });
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="truncate font-medium text-slate-800">{f.title}</span>
                    <span className="ml-2 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] capitalize text-slate-500">
                      {f.kind}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <input
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Link label (e.g. Lecture Video)"
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!linkUrl.trim()) return;
                  onAttach({
                    id: `link-${Date.now()}`,
                    kind: "link",
                    title: linkTitle.trim() || linkUrl.trim(),
                    url: linkUrl.trim().startsWith("http")
                      ? linkUrl.trim()
                      : `https://${linkUrl.trim()}`,
                  });
                  setLinkTitle("");
                  setLinkUrl("");
                  setOpen(false);
                }}
                className="w-full rounded-lg bg-blue-600 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                Add Link
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- 1. Create Class Modal ---------------- */

export function CreateClassModal({
  open,
  onCreate,
  onClose,
}: {
  open: boolean;
  onCreate: (payload: {
    name: string;
    section: string;
    subject: string;
    room: string;
    themeColor: string;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [section, setSection] = useState("");
  const [subject, setSubject] = useState("");
  const [room, setRoom] = useState("");
  const [themeColor, setThemeColor] = useState("#2563EB");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await onCreate({ name: name.trim(), section, subject, room, themeColor });
      setName("");
      setSection("");
      setSubject("");
      setRoom("");
      onClose();
    } finally {
      setBusy(false);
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
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <GraduationCap className="h-4 w-4 text-blue-600" /> Create class
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Class name (required, e.g. Full-Stack Web Dev)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="Section (e.g. Batch A)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
                <input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Room (e.g. Lab 204)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (e.g. Computer Science)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs focus:border-blue-500 focus:outline-none"
              />

              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-slate-500">Banner theme color</p>
                <div className="flex items-center gap-2">
                  {CLASS_THEME_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setThemeColor(c.hex)}
                      style={{ backgroundColor: c.hex }}
                      className="flex h-6 w-6 items-center justify-center rounded-full text-white cursor-pointer"
                    >
                      {themeColor === c.hex && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Creating..." : "Create"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- 2. Join Class Modal ---------------- */

export function JoinClassModal({
  open,
  onJoin,
  onClose,
}: {
  open: boolean;
  onJoin: (joinCode: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setError("");
    setBusy(true);
    try {
      const errMsg = await onJoin(code.trim());
      if (errMsg) {
        setError(errMsg);
      } else {
        setCode("");
        onClose();
      }
    } finally {
      setBusy(false);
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
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">Join class</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Ask your teacher for the 7-character class code, then enter it below.
            </p>

            <input
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Class code (e.g. a7k9m2p)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm tracking-wider text-slate-900 focus:border-blue-500 focus:outline-none"
            />

            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Joining..." : "Join"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- 3. Create Classwork Modal ---------------- */

export function CreateClassworkModal({
  open,
  existingTopics,
  docs,
  sheets,
  decks,
  forms,
  onSubmit,
  onClose,
}: {
  open: boolean;
  existingTopics: string[];
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks: SlideDeckRecord[];
  forms: FormRecord[];
  onSubmit: (payload: {
    kind: ClassworkKind;
    title: string;
    instructions: string;
    topic: string;
    points: number;
    dueDate: string;
    dueTime: string;
    attachments: ClassroomAttachment[];
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<ClassworkKind>("assignment");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [topic, setTopic] = useState(existingTopics[0] || "General");
  const [points, setPoints] = useState("100");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("23:59");
  const [attachments, setAttachments] = useState<ClassroomAttachment[]>([]);
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await onSubmit({
        kind,
        title: title.trim(),
        instructions: instructions.trim(),
        topic: topic.trim() || "General",
        points: kind === "material" ? 0 : Math.max(0, Number(points) || 0),
        dueDate: kind === "material" ? "" : dueDate,
        dueTime: kind === "material" ? "" : dueTime,
        attachments,
      });
      setTitle("");
      setInstructions("");
      setAttachments([]);
      onClose();
    } finally {
      setBusy(false);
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
            onSubmit={handleCreate}
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <BookOpen className="h-4 w-4 text-blue-600" /> Create classwork
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600">Type</label>
                <CustomDropdown
                  value={kind}
                  onChange={setKind}
                  widthClass="w-full"
                  options={[
                    { label: "Assignment", value: "assignment" },
                    { label: "Quiz (Worksuite Form)", value: "quiz" },
                    { label: "Study Material", value: "material" },
                  ]}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600">Topic</label>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Week 1, Labs, Reading"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
            />

            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Instructions (optional)"
              className="w-full resize-none rounded-xl border border-slate-200 p-3 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
            />

            {kind !== "material" && (
              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">Points</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={points}
                    onChange={(e) => setPoints(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">Due date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">Due time</label>
                  <input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <SuiteAttachmentPicker
                docs={docs}
                sheets={sheets}
                decks={decks}
                forms={forms}
                onAttach={(att) => setAttachments((prev) => [...prev, att])}
              />
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((att) => (
                    <AttachmentChip
                      key={att.id}
                      att={att}
                      onRemove={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Posting..." : kind === "material" ? "Post Material" : "Assign"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- 4. Assignment Detail & Grading Drawer ---------------- */

export function AssignmentDetailModal({
  item,
  isTeacher,
  students,
  submissions,
  currentUserId,
  docs,
  sheets,
  decks,
  forms,
  onOpenAttachment,
  onStudentSubmit,
  onTeacherGrade,
  onPrivateComment,
  onClose,
}: {
  item: ClassworkItemRecord | null;
  isTeacher: boolean;
  students: ClassroomMember[];
  submissions: ClassroomSubmissionRecord[];
  currentUserId?: string;
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks: SlideDeckRecord[];
  forms: FormRecord[];
  onOpenAttachment: (att: ClassroomAttachment) => void;
  onStudentSubmit: (
    itemId: string,
    action: "turn_in" | "unsubmit",
    answerText: string,
    attachments: ClassroomAttachment[]
  ) => Promise<void>;
  onTeacherGrade: (payload: {
    itemId: string;
    studentId: string;
    studentName: string;
    studentEmail: string;
    grade: number | null;
    feedback: string;
  }) => Promise<void>;
  onPrivateComment: (payload: {
    itemId: string;
    studentId: string;
    studentName: string;
    studentEmail: string;
    text: string;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const itemSubs = item ? submissions.filter((s) => s.itemId === item._id) : [];
  const mySub = itemSubs.find((s) => s.studentId === currentUserId) ?? null;

  const [answerText, setAnswerText] = useState(mySub?.answerText || "");
  const [myAttachments, setMyAttachments] = useState<ClassroomAttachment[]>(
    mySub?.attachments || []
  );
  const [privateDraft, setPrivateDraft] = useState("");
  const [saving, setSaving] = useState(false);

  // Teacher grading drafts keyed by student email
  const [gradeDrafts, setGradeDrafts] = useState<
    Record<string, { grade: string; feedback: string }>
  >({});

  if (!item) return null;

  const turnedInCount = itemSubs.filter(
    (s) => s.status === "turned_in" || s.status === "graded"
  ).length;
  const gradedCount = itemSubs.filter((s) => s.status === "graded").length;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/25 backdrop-blur-[1px]"
    >
      <motion.div
        initial={{ x: 420 }}
        animate={{ x: 0 }}
        exit={{ x: 420 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-blue-700">
                {item.kind}
              </span>
              <span className="text-[11px] text-slate-400">{item.topic}</span>
              {item.points > 0 && (
                <span className="text-[11px] font-semibold text-slate-600">
                  • {item.points} pts
                </span>
              )}
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{item.title}</h2>
            {item.dueDate && (
              <p className="mt-0.5 text-xs text-slate-500">
                Due {item.dueDate} at {item.dueTime || "23:59"}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Instructions & Materials */}
          <div className="space-y-3">
            {item.instructions && (
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {item.instructions}
              </p>
            )}
            {item.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {item.attachments.map((att) => (
                  <AttachmentChip key={att.id} att={att} onOpen={onOpenAttachment} />
                ))}
              </div>
            )}
          </div>

          {item.kind === "material" ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500">
              This is a reference study material — no submission is required.
            </div>
          ) : isTeacher ? (
            /* Teacher Grading View */
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <p className="text-xl font-bold text-slate-900">{turnedInCount}</p>
                  <p className="text-[11px] text-slate-500">Turned in</p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <p className="text-xl font-bold text-slate-900">
                    {Math.max(0, students.length - turnedInCount)}
                  </p>
                  <p className="text-[11px] text-slate-500">Assigned</p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <p className="text-xl font-bold text-emerald-600">{gradedCount}</p>
                  <p className="text-[11px] text-slate-500">Graded</p>
                </div>
              </div>

              {students.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No students enrolled yet. Share your class code from the Stream tab.
                </p>
              ) : (
                <div className="space-y-3">
                  {students.map((st) => {
                    const sub = itemSubs.find(
                      (s) =>
                        s.studentEmail === st.email.toLowerCase() ||
                        (st.userId && s.studentId === st.userId)
                    );
                    const draft = gradeDrafts[st.email] ?? {
                      grade: sub?.grade !== null && sub?.grade !== undefined ? String(sub.grade) : "",
                      feedback: sub?.feedback || "",
                    };

                    return (
                      <div
                        key={st.email}
                        className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-slate-900">{st.name}</p>
                            <p className="text-[11px] text-slate-400">{st.email}</p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${
                              sub?.status === "graded"
                                ? "bg-emerald-50 text-emerald-700"
                                : sub?.status === "turned_in"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {sub?.status?.replace("_", " ") || "assigned"}
                          </span>
                        </div>

                        {sub?.answerText && (
                          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 whitespace-pre-wrap">
                            {sub.answerText}
                          </div>
                        )}

                        {sub && sub.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {sub.attachments.map((att) => (
                              <AttachmentChip
                                key={att.id}
                                att={att}
                                onOpen={onOpenAttachment}
                              />
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={item.points || 1000}
                              value={draft.grade}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [st.email]: { ...draft, grade: e.target.value },
                                }))
                              }
                              placeholder="Score"
                              className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                            />
                            <span className="text-xs text-slate-400">/ {item.points}</span>
                          </div>
                          <input
                            value={draft.feedback}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [st.email]: { ...draft, feedback: e.target.value },
                              }))
                            }
                            placeholder="Feedback comment..."
                            className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              setSaving(true);
                              try {
                                await onTeacherGrade({
                                  itemId: item._id,
                                  studentId: sub?.studentId || st.userId || st.email,
                                  studentName: st.name,
                                  studentEmail: st.email,
                                  grade: draft.grade === "" ? null : Number(draft.grade),
                                  feedback: draft.feedback,
                                });
                              } finally {
                                setSaving(false);
                              }
                            }}
                            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                          >
                            Return
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Student Turn-In Panel */
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Your work</h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                    mySub?.status === "graded"
                      ? "bg-emerald-50 text-emerald-700"
                      : mySub?.status === "turned_in"
                      ? "bg-blue-50 text-blue-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {mySub?.status === "graded"
                    ? `Graded: ${mySub.grade}/${item.points}`
                    : mySub?.status?.replace("_", " ") || "Assigned"}
                </span>
              </div>

              {mySub?.feedback && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-emerald-900">
                  <p className="font-semibold">Teacher feedback</p>
                  <p className="mt-1">{mySub.feedback}</p>
                </div>
              )}

              <textarea
                rows={4}
                disabled={mySub?.status === "turned_in" || mySub?.status === "graded"}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Write your answer or notes for the teacher..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 disabled:bg-slate-50 focus:border-blue-500 focus:outline-none"
              />

              {mySub?.status !== "turned_in" && mySub?.status !== "graded" && (
                <SuiteAttachmentPicker
                  docs={docs}
                  sheets={sheets}
                  decks={decks}
                  forms={forms}
                  onAttach={(att) => setMyAttachments((prev) => [...prev, att])}
                />
              )}

              {myAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {myAttachments.map((att) => (
                    <AttachmentChip
                      key={att.id}
                      att={att}
                      onOpen={onOpenAttachment}
                      onRemove={
                        mySub?.status !== "turned_in" && mySub?.status !== "graded"
                          ? () =>
                              setMyAttachments((prev) =>
                                prev.filter((a) => a.id !== att.id)
                              )
                          : undefined
                      }
                    />
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                {mySub?.status === "turned_in" ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await onStudentSubmit(item._id, "unsubmit", answerText, myAttachments);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Unsubmit
                  </button>
                ) : mySub?.status === "graded" ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Graded & returned
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await onStudentSubmit(item._id, "turn_in", answerText, myAttachments);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Turn in
                  </button>
                )}
              </div>

              {/* Private Comments */}
              <div className="border-t border-slate-100 pt-4 space-y-2.5">
                <p className="text-xs font-semibold text-slate-800">Private comments</p>
                {(mySub?.privateComments ?? []).map((c) => (
                  <div key={c.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-semibold text-slate-800">{c.authorName}: </span>
                    <span className="text-slate-600">{c.text}</span>
                  </div>
                ))}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!privateDraft.trim() || !currentUserId) return;
                    const text = privateDraft.trim();
                    setPrivateDraft("");
                    await onPrivateComment({
                      itemId: item._id,
                      studentId: currentUserId,
                      studentName: mySub?.studentName || "Student",
                      studentEmail: mySub?.studentEmail || "",
                      text,
                    });
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={privateDraft}
                    onChange={(e) => setPrivateDraft(e.target.value)}
                    placeholder="Add private comment to teacher..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 p-2 text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
