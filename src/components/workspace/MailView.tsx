"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  ArchiveRestore,
  CheckSquare,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  FileText,
  Forward,
  Inbox,
  Loader2,
  Mail,
  MailOpen,
  Paperclip,
  PenSquare,
  Plus,
  Presentation,
  RefreshCw,
  Reply,
  ReplyAll,
  RotateCcw,
  Search,
  Send,
  Star,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";
import { WorkspaceUser } from "@/components/workspace/AccountMenu";
import {
  ComposeSeed,
  MailComposeModal,
} from "@/components/workspace/mail/MailComposeModal";
import {
  DocRecord,
  FormRecord,
  MailAttachment,
  MailFolder,
  MailRecord,
  SheetRecord,
  SlideDeckRecord,
  TaskRecord,
} from "@/types/workspace";

type MailViewScope = "inbox" | "starred" | "snoozed" | "sent" | "drafts" | "all" | "trash";

function formatShortDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

interface MailViewProps {
  user: WorkspaceUser | null;
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks: SlideDeckRecord[];
  forms: FormRecord[];
  onOpenDoc: (id: string) => void;
  onOpenSheet: (id: string) => void;
  onOpenDeck: (id: string) => void;
  onOpenForm: (id: string) => void;
  onSavedToDoc?: (doc: DocRecord, openNow?: boolean) => void;
  onConvertedToTask?: (task: TaskRecord, openNow?: boolean) => void;
}

export function MailView({
  user,
  docs,
  sheets,
  decks,
  forms,
  onOpenDoc,
  onOpenSheet,
  onOpenDeck,
  onOpenForm,
  onSavedToDoc,
  onConvertedToTask,
}: MailViewProps) {
  const [emails, setEmails] = useState<MailRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [scope, setScope] = useState<MailViewScope>("inbox");
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeSeed, setComposeSeed] = useState<ComposeSeed | null>(null);

  const [snoozeMenuOpen, setSnoozeMenuOpen] = useState(false);
  const [labelMenuOpen, setLabelMenuOpen] = useState(false);
  const [newLabelDraft, setNewLabelDraft] = useState("");
  const [toast, setToast] = useState<{
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const showToast = (text: string, actionLabel?: string, onAction?: () => void) => {
    setToast({ text, actionLabel, onAction });
    setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  const loadMailbox = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/mail");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.emails)) setEmails(data.emails);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMailbox(false);
    const timer = setInterval(() => void loadMailbox(true), 12_000);
    return () => clearInterval(timer);
  }, [loadMailbox]);

  /* ---------------- Mail Mutations ---------------- */

  const patchEmail = useCallback(
    async (id: string, patch: Partial<MailRecord>) => {
      setEmails((prev) => prev.map((m) => (m._id === id ? { ...m, ...patch } : m)));
      const res = await fetch(`/api/mail/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const { email } = await res.json();
        if (email) {
          setEmails((prev) => prev.map((m) => (m._id === id ? email : m)));
        }
      }
    },
    []
  );

  const handleTrashEmail = useCallback(
    async (mail: MailRecord) => {
      const prevFolder = mail.folder;
      const res = await fetch(`/api/mail/${mail._id}`, { method: "DELETE" });
      if (res.ok) {
        const data = await res.json();
        if (data.permanent) {
          setEmails((prev) => prev.filter((m) => m._id !== mail._id));
          showToast("Deleted permanently");
        } else if (data.email) {
          setEmails((prev) => prev.map((m) => (m._id === mail._id ? data.email : m)));
          showToast("Moved to Trash", "Undo", () => {
            void patchEmail(mail._id, { folder: prevFolder, trashedAt: null });
          });
        }
        if (selectedId === mail._id) setSelectedId(null);
      }
    },
    [patchEmail, selectedId]
  );

  const handleEmptyTrash = async () => {
    const res = await fetch("/api/mail/empty-trash", { method: "DELETE" });
    if (res.ok) {
      setEmails((prev) => prev.filter((m) => m.folder !== "trash"));
      setSelectedId(null);
      showToast("Trash emptied");
    }
  };

  const handleSnooze = async (mail: MailRecord, hoursFromNow: number) => {
    const until = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
    setSnoozeMenuOpen(false);
    await patchEmail(mail._id, { folder: "snoozed", snoozedUntil: until });
    setSelectedId(null);
    showToast("Email snoozed", "Undo", () => {
      void patchEmail(mail._id, { folder: "inbox", snoozedUntil: null });
    });
  };

  const handleSaveToDoc = async (mail: MailRecord) => {
    const html = `<h1>${mail.subject}</h1><p><strong>From:</strong> ${mail.fromName} (${mail.fromEmail})<br/><strong>To:</strong> ${mail.to.join(", ")}<br/><strong>Date:</strong> ${new Date(mail.sentAt).toLocaleString()}</p><hr/><p>${mail.body.replace(/\n/g, "<br/>")}</p>`;
    const res = await fetch("/api/docs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `Email: ${mail.subject.slice(0, 70)}`,
        content: html,
        wordCount: mail.body.trim().split(/\s+/).length + 10,
      }),
    });
    if (res.ok) {
      const { doc } = await res.json();
      onSavedToDoc?.(doc, false);
      showToast("Saved email to Worksuite Docs", "Open Doc", () =>
        onSavedToDoc?.(doc, true)
      );
    }
  };

  const handleConvertToTask = async (mail: MailRecord) => {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: mail.subject || "Follow up on email",
        notes: `From ${mail.fromName} (${mail.fromEmail}):\n${mail.snippet}`,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const created = data.task || data;
      if (created?._id) {
        onConvertedToTask?.(created, false);
        showToast("Added to Worksuite Tasks", "Open Tasks", () =>
          onConvertedToTask?.(created, true)
        );
      }
    }
  };

  const openAttachment = (att: MailAttachment) => {
    if (att.kind === "doc" && att.resourceId) onOpenDoc(att.resourceId);
    else if (att.kind === "sheet" && att.resourceId) onOpenSheet(att.resourceId);
    else if (att.kind === "slide" && att.resourceId) onOpenDeck(att.resourceId);
    else if (att.kind === "form" && att.resourceId) onOpenForm(att.resourceId);
    else if (att.url) window.open(att.url, "_blank", "noopener");
  };

  const openComposeReply = (mail: MailRecord, mode: "reply" | "reply_all" | "forward") => {
    const myEmail = user?.email?.toLowerCase();
    const subjectBase = mail.subject.replace(/^(Re:|Fwd:)\s*/i, "");
    const quoteHeader = `\n\n--- On ${new Date(mail.sentAt).toLocaleString()}, ${mail.fromName} <${mail.fromEmail}> wrote: ---\n${mail.body}`;

    if (mode === "forward") {
      setComposeSeed({
        to: [],
        subject: `Fwd: ${subjectBase}`,
        body: quoteHeader,
        attachments: mail.attachments,
      });
    } else if (mode === "reply_all") {
      const recipients = Array.from(
        new Set([mail.fromEmail, ...mail.to, ...mail.cc].filter((e) => e !== myEmail))
      );
      setComposeSeed({
        threadId: mail.threadId,
        to: recipients.length > 0 ? [recipients[0]] : [mail.fromEmail],
        cc: recipients.slice(1),
        subject: `Re: ${subjectBase}`,
        body: quoteHeader,
      });
    } else {
      const target =
        mail.fromEmail === myEmail && mail.to[0] ? mail.to[0] : mail.fromEmail;
      setComposeSeed({
        threadId: mail.threadId,
        to: [target],
        subject: `Re: ${subjectBase}`,
        body: quoteHeader,
      });
    }
    setComposeOpen(true);
  };

  /* ---------------- Derived Lists & Counts ---------------- */

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    emails
      .filter((m) => m.folder !== "trash")
      .forEach((m) => (m.labels ?? []).forEach((l) => set.add(l)));
    return Array.from(set).sort();
  }, [emails]);

  const counts = useMemo(
    () => ({
      inboxUnread: emails.filter((m) => m.folder === "inbox" && !m.isRead).length,
      starred: emails.filter((m) => m.starred && m.folder !== "trash").length,
      snoozed: emails.filter((m) => m.folder === "snoozed").length,
      drafts: emails.filter((m) => m.folder === "drafts").length,
      trash: emails.filter((m) => m.folder === "trash").length,
    }),
    [emails]
  );

  const visibleEmails = useMemo(() => {
    const q = search.trim().toLowerCase();
    return emails.filter((m) => {
      if (activeLabel) {
        if (m.folder === "trash" || !(m.labels ?? []).includes(activeLabel)) return false;
      } else {
        if (scope === "inbox" && m.folder !== "inbox") return false;
        if (scope === "starred" && (!m.starred || m.folder === "trash")) return false;
        if (scope === "snoozed" && m.folder !== "snoozed") return false;
        if (scope === "sent" && m.folder !== "sent") return false;
        if (scope === "drafts" && m.folder !== "drafts") return false;
        if (scope === "trash" && m.folder !== "trash") return false;
        if (scope === "all" && m.folder === "trash") return false;
      }

      if (unreadOnly && m.isRead) return false;

      if (q) {
        const hay = [
          m.subject,
          m.fromName,
          m.fromEmail,
          ...m.to,
          m.body,
          ...(m.labels ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [emails, scope, activeLabel, unreadOnly, search]);

  const selectedEmail = useMemo(
    () => emails.find((m) => m._id === selectedId) ?? null,
    [emails, selectedId]
  );

  const threadMessages = useMemo(() => {
    if (!selectedEmail) return [];
    return emails
      .filter((m) => m.threadId === selectedEmail.threadId && m.folder !== "trash")
      .sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime());
  }, [emails, selectedEmail]);

  const handleSelectRow = (mail: MailRecord) => {
    if (mail.folder === "drafts") {
      setComposeSeed({
        draftId: mail._id,
        threadId: mail.threadId,
        to: mail.to,
        cc: mail.cc,
        subject: mail.subject === "(no subject)" ? "" : mail.subject,
        body: mail.body,
        attachments: mail.attachments,
      });
      setComposeOpen(true);
      return;
    }

    setSelectedId(mail._id);
    setSnoozeMenuOpen(false);
    setLabelMenuOpen(false);
    if (!mail.isRead) {
      void patchEmail(mail._id, { isRead: true });
    }
  };

  const toggleLabelOnSelected = (lbl: string) => {
    if (!selectedEmail) return;
    const current = selectedEmail.labels ?? [];
    const next = current.includes(lbl)
      ? current.filter((x) => x !== lbl)
      : [...current, lbl];
    void patchEmail(selectedEmail._id, { labels: next });
  };

  const folders: {
    id: MailViewScope;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }[] = [
    { id: "inbox", label: "Inbox", icon: Inbox, badge: counts.inboxUnread },
    { id: "starred", label: "Starred", icon: Star, badge: counts.starred },
    { id: "snoozed", label: "Snoozed", icon: Clock, badge: counts.snoozed },
    { id: "sent", label: "Sent", icon: Send },
    { id: "drafts", label: "Drafts", icon: FileText, badge: counts.drafts },
    { id: "all", label: "All Mail", icon: Mail },
    { id: "trash", label: "Trash", icon: Trash2, badge: counts.trash },
  ];

  return (
    <div className="flex h-full bg-[#F8FAFC] overflow-hidden">
      {/* Left Rail: Compose + Folders + Labels */}
      <aside className="hidden md:flex w-56 shrink-0 flex-col border-r border-slate-200/80 bg-white p-3 space-y-4">
        <button
          type="button"
          onClick={() => {
            setComposeSeed(null);
            setComposeOpen(true);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
        >
          <PenSquare className="h-4 w-4" /> Compose
        </button>

        <nav className="flex-1 space-y-0.5 overflow-y-auto">
          {folders.map(({ id, label, icon: Icon, badge }) => {
            const active = scope === id && !activeLabel;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setScope(id);
                  setActiveLabel(null);
                  setSelectedId(null);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-blue-50 font-semibold text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </span>
                {badge !== undefined && badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                      active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}

          {allLabels.length > 0 && (
            <div className="pt-4">
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Labels
              </p>
              <div className="space-y-0.5">
                {allLabels.map((lbl) => {
                  const active = activeLabel === lbl;
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => {
                        setActiveLabel(active ? null : lbl);
                        setSelectedId(null);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-900 font-semibold text-white"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Tag className="h-3.5 w-3.5" />
                      <span className="truncate">{lbl}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>
      </aside>

      {/* Center Column: Search & Message List */}
      <div
        className={`flex flex-col border-r border-slate-200/80 bg-white ${
          selectedEmail
            ? "hidden lg:flex lg:w-[370px] shrink-0"
            : "flex-1 min-w-0"
        }`}
      >
        {/* List Header */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setComposeSeed(null);
              setComposeOpen(true);
            }}
            className="inline-flex md:hidden items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <PenSquare className="h-3.5 w-3.5" /> Compose
          </button>

          <div className="relative flex-1 min-w-[160px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search mail..."
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setUnreadOnly((u) => !u)}
            className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              unreadOnly
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Unread
          </button>

          <Tooltip label="Refresh">
            <button
              type="button"
              onClick={() => void loadMailbox(false)}
              className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </Tooltip>
        </div>

        {/* Trash Empty Bar */}
        {scope === "trash" && counts.trash > 0 && !activeLabel && (
          <div className="flex items-center justify-between border-b border-rose-100 bg-rose-50/60 px-4 py-2 text-xs">
            <span className="text-slate-600">{counts.trash} in Trash</span>
            <button
              type="button"
              onClick={() => void handleEmptyTrash()}
              className="font-semibold text-rose-600 hover:underline cursor-pointer"
            >
              Empty trash
            </button>
          </div>
        )}

        {/* Messages Scroll List */}
        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading mail...
            </div>
          ) : visibleEmails.length === 0 ? (
            <div className="py-20 text-center px-6">
              <Inbox className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
              <p className="text-sm font-semibold text-slate-700">
                No messages in {activeLabel || scope}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Click Compose to send an internal Worksuite message or outbound email.
              </p>
            </div>
          ) : (
            visibleEmails.map((m) => {
              const selected = m._id === selectedId;
              const isSentOrDraft = m.folder === "sent" || m.folder === "drafts";
              const displayParty = isSentOrDraft
                ? m.to.length > 0
                  ? `To: ${m.to.join(", ")}`
                  : "(no recipient)"
                : m.fromName || m.fromEmail;

              return (
                <div
                  key={m._id}
                  onClick={() => handleSelectRow(m)}
                  className={`group flex items-start gap-2.5 px-4 py-3 transition-colors cursor-pointer ${
                    selected
                      ? "bg-blue-50/80"
                      : !m.isRead
                      ? "bg-white hover:bg-slate-50"
                      : "bg-slate-50/35 hover:bg-slate-50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void patchEmail(m._id, { starred: !m.starred });
                    }}
                    className="mt-0.5 shrink-0 text-slate-300 hover:text-amber-400 cursor-pointer"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        m.starred ? "fill-amber-400 text-amber-400" : ""
                      }`}
                    />
                  </button>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-xs ${
                          !m.isRead
                            ? "font-bold text-slate-900"
                            : "font-medium text-slate-700"
                        }`}
                      >
                        {m.folder === "drafts" && (
                          <span className="mr-1.5 text-rose-600">Draft</span>
                        )}
                        {displayParty}
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
                        {formatShortDate(m.sentAt)}
                      </span>
                    </div>

                    <p
                      className={`truncate text-xs ${
                        !m.isRead
                          ? "font-semibold text-slate-900"
                          : "font-medium text-slate-600"
                      }`}
                    >
                      {m.subject}
                    </p>

                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] text-slate-400">
                        {m.snippet || "(no content)"}
                      </p>
                      <div className="flex shrink-0 items-center gap-1">
                        {m.attachments?.length > 0 && (
                          <Paperclip className="h-3 w-3 text-slate-400" />
                        )}
                        {!m.isRead && (
                          <span className="h-2 w-2 rounded-full bg-blue-600" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Reading & Thread Pane */}
      {selectedEmail && (
        <div className="flex flex-1 min-w-0 flex-col bg-[#F8FAFC]">
          {/* Action Toolbar */}
          <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-5 py-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              {selectedEmail.folder === "trash" ? (
                <button
                  type="button"
                  onClick={() => {
                    void patchEmail(selectedEmail._id, {
                      folder: "inbox",
                      trashedAt: null,
                    });
                    showToast("Restored to Inbox");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </button>
              ) : (
                <Tooltip
                  label={selectedEmail.folder === "archive" ? "Move to Inbox" : "Archive"}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const nextFolder: MailFolder =
                        selectedEmail.folder === "archive" ? "inbox" : "archive";
                      void patchEmail(selectedEmail._id, { folder: nextFolder });
                      setSelectedId(null);
                      showToast(
                        nextFolder === "archive" ? "Archived" : "Moved to Inbox"
                      );
                    }}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    {selectedEmail.folder === "archive" ? (
                      <ArchiveRestore className="h-4 w-4" />
                    ) : (
                      <Archive className="h-4 w-4" />
                    )}
                  </button>
                </Tooltip>
              )}

              <Tooltip label={selectedEmail.isRead ? "Mark unread" : "Mark read"}>
                <button
                  type="button"
                  onClick={() =>
                    void patchEmail(selectedEmail._id, {
                      isRead: !selectedEmail.isRead,
                    })
                  }
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  {selectedEmail.isRead ? (
                    <Mail className="h-4 w-4" />
                  ) : (
                    <MailOpen className="h-4 w-4" />
                  )}
                </button>
              </Tooltip>

              {/* Snooze Menu */}
              <div className="relative">
                <Tooltip label="Snooze">
                  <button
                    type="button"
                    onClick={() => {
                      setLabelMenuOpen(false);
                      setSnoozeMenuOpen((s) => !s);
                    }}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <Clock className="h-4 w-4" />
                  </button>
                </Tooltip>
                {snoozeMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl text-xs">
                    {[
                      { label: "Later today (4h)", hrs: 4 },
                      { label: "Tomorrow (24h)", hrs: 24 },
                      { label: "Next week (7d)", hrs: 168 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => void handleSnooze(selectedEmail, opt.hrs)}
                        className="flex w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Labels Popover */}
              <div className="relative">
                <Tooltip label="Labels">
                  <button
                    type="button"
                    onClick={() => {
                      setSnoozeMenuOpen(false);
                      setLabelMenuOpen((s) => !s);
                    }}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <Tag className="h-4 w-4" />
                  </button>
                </Tooltip>
                {labelMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 z-40 w-56 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl space-y-2 text-xs">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clean = newLabelDraft.trim();
                        if (!clean) return;
                        toggleLabelOnSelected(clean);
                        setNewLabelDraft("");
                      }}
                      className="flex gap-1"
                    >
                      <input
                        value={newLabelDraft}
                        onChange={(e) => setNewLabelDraft(e.target.value)}
                        placeholder="New label..."
                        className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-slate-900 p-1 text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </form>
                    <div className="flex flex-wrap gap-1">
                      {Array.from(
                        new Set([...allLabels, ...(selectedEmail.labels ?? [])])
                      ).map((lbl) => {
                        const active = (selectedEmail.labels ?? []).includes(lbl);
                        return (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => toggleLabelOnSelected(lbl)}
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                              active
                                ? "bg-blue-600 text-white"
                                : "border border-slate-200 bg-slate-50 text-slate-600"
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <Tooltip label="Delete">
                <button
                  type="button"
                  onClick={() => void handleTrashEmail(selectedEmail)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </Tooltip>
            </div>

            {/* Cross-App Suite Shortcuts */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleConvertToTask(selectedEmail)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-amber-300 hover:bg-amber-50/40 cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5 text-amber-600" /> Add to Tasks
              </button>
              <button
                type="button"
                onClick={() => void handleSaveToDoc(selectedEmail)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-blue-600" /> Save to Doc
              </button>
            </div>
          </div>

          {/* Scrollable Thread Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                {selectedEmail.subject}
              </h2>
              {(selectedEmail.labels ?? []).map((lbl) => (
                <span
                  key={lbl}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-600"
                >
                  {lbl}
                </span>
              ))}
            </div>

            {threadMessages.map((msg) => (
              <div
                key={msg._id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold uppercase text-white">
                      {msg.fromName[0] || "U"}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">
                        {msg.fromName}{" "}
                        <span className="font-normal text-slate-400">
                          ({msg.fromEmail})
                        </span>
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        to {msg.to.join(", ")}
                        {msg.cc.length > 0 ? ` • cc ${msg.cc.join(", ")}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {new Date(msg.sentAt).toLocaleString()}
                  </span>
                </div>

                <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                  {msg.body || "(empty message)"}
                </div>

                {msg.attachments?.length > 0 && (
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {msg.attachments.map((att) => {
                      const Icon =
                        att.kind === "doc"
                          ? FileText
                          : att.kind === "sheet"
                          ? FileSpreadsheet
                          : att.kind === "slide"
                          ? Presentation
                          : ClipboardList;
                      return (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => openAttachment(att)}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700 cursor-pointer"
                        >
                          <Icon className="h-4 w-4 text-blue-600" />
                          <span className="max-w-[200px] truncate">{att.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {/* Quick Reply / Reply All / Forward Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => openComposeReply(selectedEmail, "reply")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Reply className="h-3.5 w-3.5" /> Reply
              </button>
              <button
                type="button"
                onClick={() => openComposeReply(selectedEmail, "reply_all")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ReplyAll className="h-3.5 w-3.5" /> Reply all
              </button>
              <button
                type="button"
                onClick={() => openComposeReply(selectedEmail, "forward")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Forward className="h-3.5 w-3.5" /> Forward
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Compose Modal */}
      <MailComposeModal
        open={composeOpen}
        seed={composeSeed}
        docs={docs}
        sheets={sheets}
        decks={decks}
        forms={forms}
        onSent={(sentMail, smtpSent, replacedDraftId) => {
          setEmails((prev) => [
            sentMail,
            ...prev.filter((m) => m._id !== replacedDraftId && m._id !== sentMail._id),
          ]);
          void loadMailbox(true);
          showToast(
            smtpSent
              ? "Email sent via SMTP & Worksuite Mail"
              : "Email delivered to Worksuite Mail"
          );
        }}
        onDraftSaved={(draft) => {
          setEmails((prev) => [
            draft,
            ...prev.filter((m) => m._id !== draft._id),
          ]);
          showToast("Draft saved");
        }}
        onDiscardDraft={async (draftId) => {
          await fetch(`/api/mail/${draftId}?permanent=true`, { method: "DELETE" });
          setEmails((prev) => prev.filter((m) => m._id !== draftId));
          showToast("Draft discarded");
        }}
        onClose={() => setComposeOpen(false)}
      />

      {/* Toast */}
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
                className="font-semibold text-blue-300 hover:text-blue-200 cursor-pointer"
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
