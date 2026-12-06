"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  Paperclip,
  Presentation,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { ContactEmailAutocomplete } from "@/components/workspace/contacts/ContactEmailAutocomplete";
import {
  DocRecord,
  FormRecord,
  MailAttachment,
  MailRecord,
  SheetRecord,
  SlideDeckRecord,
} from "@/types/workspace";

export interface ComposeSeed {
  draftId?: string;
  threadId?: string;
  to?: string[];
  cc?: string[];
  subject?: string;
  body?: string;
  attachments?: MailAttachment[];
}

interface MailComposeModalProps {
  open: boolean;
  seed: ComposeSeed | null;
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks: SlideDeckRecord[];
  forms: FormRecord[];
  onSent: (email: MailRecord, smtpSent: boolean, replacedDraftId?: string) => void;
  onDraftSaved: (draft: MailRecord) => void;
  onDiscardDraft?: (draftId: string) => void;
  onClose: () => void;
}

export function MailComposeModal({
  open,
  seed,
  docs,
  sheets,
  decks,
  forms,
  onSent,
  onDraftSaved,
  onDiscardDraft,
  onClose,
}: MailComposeModalProps) {
  const [toList, setToList] = useState<string[]>([]);
  const [toInput, setToInput] = useState("");
  const [ccList, setCcList] = useState<string[]>([]);
  const [ccInput, setCcInput] = useState("");
  const [bccList, setBccList] = useState<string[]>([]);
  const [bccInput, setBccInput] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<MailAttachment[]>([]);
  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setToList(seed?.to ? [...seed.to] : []);
    setToInput("");
    setCcList(seed?.cc ? [...seed.cc] : []);
    setCcInput("");
    setBccList([]);
    setBccInput("");
    setShowCc(Boolean(seed?.cc && seed.cc.length > 0));
    setShowBcc(false);
    setSubject(seed?.subject || "");
    setBody(seed?.body || "");
    setAttachments(seed?.attachments ? [...seed.attachments] : []);
    setMinimized(false);
    setShowAttachMenu(false);
    setError("");
  }, [open, seed]);

  const commitRecipient = (
    raw: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput: () => void
  ) => {
    const candidates = raw
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
    if (candidates.length === 0) return;
    setter((prev) => Array.from(new Set([...prev, ...candidates])));
    clearInput();
  };

  const getMergedList = (list: string[], pending: string) => {
    const extra = pending
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
    return Array.from(new Set([...list, ...extra]));
  };

  const handleSaveDraft = async (closeAfter = true) => {
    if (savingDraft) return;
    const mergedTo = getMergedList(toList, toInput);
    const mergedCc = getMergedList(ccList, ccInput);
    const mergedBcc = getMergedList(bccList, bccInput);

    const hasAnything =
      mergedTo.length > 0 ||
      subject.trim().length > 0 ||
      body.trim().length > 0 ||
      attachments.length > 0;

    if (!hasAnything) {
      if (closeAfter) onClose();
      return;
    }

    setSavingDraft(true);
    try {
      const res = await fetch("/api/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isDraft: true,
          draftId: seed?.draftId,
          threadId: seed?.threadId,
          to: mergedTo,
          cc: mergedCc,
          bcc: mergedBcc,
          subject,
          body,
          attachments,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.email) onDraftSaved(data.email);
      }
      if (closeAfter) onClose();
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setError("");

    const mergedTo = getMergedList(toList, toInput);
    const mergedCc = getMergedList(ccList, ccInput);
    const mergedBcc = getMergedList(bccList, bccInput);

    if (mergedTo.length === 0) {
      setError("Please add at least one valid recipient email.");
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isDraft: false,
          draftId: seed?.draftId,
          threadId: seed?.threadId,
          to: mergedTo,
          cc: mergedCc,
          bcc: mergedBcc,
          subject,
          body,
          attachments,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to send message.");
        return;
      }
      onSent(data.email, Boolean(data.smtpSent), seed?.draftId);
      onClose();
    } finally {
      setSending(false);
    }
  };

  const driveFiles: MailAttachment[] = [
    ...docs.slice(0, 6).map((d) => ({
      id: `doc-${d._id}`,
      kind: "doc" as const,
      title: d.title,
      resourceId: d._id,
    })),
    ...sheets.slice(0, 6).map((s) => ({
      id: `sheet-${s._id}`,
      kind: "sheet" as const,
      title: s.title,
      resourceId: s._id,
    })),
    ...decks.slice(0, 6).map((d) => ({
      id: `slide-${d._id}`,
      kind: "slide" as const,
      title: d.title,
      resourceId: d._id,
    })),
    ...forms.slice(0, 6).map((f) => ({
      id: `form-${f._id}`,
      kind: "form" as const,
      title: f.title,
      resourceId: f._id,
      url: `/f/${f.publicToken}`,
    })),
  ];

  const renderRecipientRow = (
    label: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    inputVal: string,
    setInputVal: (v: string) => void,
    rightSlot?: React.ReactNode
  ) => (
    <div className="flex items-start gap-2 border-b border-slate-100 px-4 py-2 text-xs">
      <span className="w-8 pt-1.5 font-medium text-slate-400">{label}</span>
      <div className="flex flex-1 flex-wrap items-center gap-1.5">
        {list.map((em) => (
          <span
            key={em}
            className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-800"
          >
            {em}
            <button
              type="button"
              onClick={() => setList((prev) => prev.filter((x) => x !== em))}
              className="hover:text-blue-950 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <div
          className="min-w-[160px] flex-1"
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === ",") && inputVal.includes("@")) {
              e.preventDefault();
              commitRecipient(inputVal, setList, () => setInputVal(""));
            }
          }}
        >
          <ContactEmailAutocomplete
            value={inputVal}
            onChange={setInputVal}
            onSelectContact={(c) => {
              if (c.email) {
                commitRecipient(c.email, setList, () => setInputVal(""));
              }
            }}
            placeholder="Name or email..."
            className="w-full bg-transparent py-1 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      </div>
      {rightSlot}
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ duration: 0.16 }}
          className={
            expanded
              ? "fixed inset-6 z-50 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
              : "fixed bottom-0 right-4 sm:right-6 z-50 flex w-[calc(100vw-2rem)] sm:w-[540px] flex-col overflow-hidden rounded-t-2xl border border-b-0 border-slate-200 bg-white shadow-2xl"
          }
        >
          {/* Compose Header Bar */}
          <div
            onClick={() => {
              if (minimized) setMinimized(false);
            }}
            className="flex items-center justify-between bg-slate-900 px-4 py-2.5 text-white cursor-pointer"
          >
            <span className="truncate text-xs font-semibold">
              {subject.trim() ? subject : "New Message"}
            </span>
            <div
              className="flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                title={minimized ? "Restore" : "Minimize"}
                onClick={() => {
                  setExpanded(false);
                  setMinimized((m) => !m);
                }}
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={expanded ? "Exit full screen" : "Full screen"}
                onClick={() => {
                  setMinimized(false);
                  setExpanded((ex) => !ex);
                }}
                className="hidden sm:inline-flex rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Save draft & close"
                onClick={() => void handleSaveDraft(true)}
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!minimized && (
            <form onSubmit={handleSend} className="flex flex-1 flex-col min-h-0">
              {/* Recipients */}
              {renderRecipientRow(
                "To",
                toList,
                setToList,
                toInput,
                setToInput,
                <div className="flex shrink-0 items-center gap-2 pt-1 text-[11px] font-medium text-slate-400">
                  {!showCc && (
                    <button
                      type="button"
                      onClick={() => setShowCc(true)}
                      className="hover:text-slate-700 cursor-pointer"
                    >
                      Cc
                    </button>
                  )}
                  {!showBcc && (
                    <button
                      type="button"
                      onClick={() => setShowBcc(true)}
                      className="hover:text-slate-700 cursor-pointer"
                    >
                      Bcc
                    </button>
                  )}
                </div>
              )}

              {showCc &&
                renderRecipientRow("Cc", ccList, setCcList, ccInput, setCcInput)}
              {showBcc &&
                renderRecipientRow("Bcc", bccList, setBccList, bccInput, setBccInput)}

              {/* Subject */}
              <div className="border-b border-slate-100 px-4 py-2">
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-4 py-3">
                <textarea
                  rows={expanded ? 16 : 10}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your message..."
                  className="h-full w-full resize-none text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              {/* Attached Drive Files */}
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-slate-100 px-4 py-2">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                    >
                      <span className="max-w-[180px] truncate">{att.title}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {error && (
                <div className="px-4 pb-2 text-xs font-medium text-rose-600">{error}</div>
              )}

              {/* Bottom Action Bar */}
              <div className="relative flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                  >
                    {sending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {sending ? "Sending..." : "Send"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAttachMenu((o) => !o)}
                    title="Attach Worksuite file"
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-200/70 hover:text-blue-600 cursor-pointer"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>

                  {showAttachMenu && (
                    <div className="absolute bottom-full left-4 mb-2 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xl">
                      <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 pb-1.5 px-1">
                        <span className="text-[11px] font-semibold text-slate-700">
                          Attach from Worksuite Drive
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAttachMenu(false)}
                          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="max-h-48 space-y-0.5 overflow-y-auto">
                        {driveFiles.length === 0 ? (
                          <p className="py-5 text-center text-xs text-slate-400">
                            No Drive files yet.
                          </p>
                        ) : (
                          driveFiles.map((f) => {
                            const Icon =
                              f.kind === "doc"
                                ? FileText
                                : f.kind === "sheet"
                                ? FileSpreadsheet
                                : f.kind === "slide"
                                ? Presentation
                                : ClipboardList;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  setAttachments((prev) => [
                                    ...prev,
                                    { ...f, id: `${f.id}-${Date.now()}` },
                                  ]);
                                  setShowAttachMenu(false);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                              >
                                <Icon className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                                <span className="truncate text-slate-800">{f.title}</span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={() => void handleSaveDraft(true)}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/60 cursor-pointer"
                  >
                    {savingDraft ? "Saving..." : "Save draft"}
                  </button>
                  <button
                    type="button"
                    title="Discard draft"
                    onClick={() => {
                      if (seed?.draftId) onDiscardDraft?.(seed.draftId);
                      onClose();
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </form>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
