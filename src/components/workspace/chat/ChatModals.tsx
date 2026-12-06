"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Hash,
  MessageSquarePlus,
  Paperclip,
  Plus,
  Presentation,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { ContactEmailAutocomplete } from "@/components/workspace/contacts/ContactEmailAutocomplete";
import {
  ChatAttachment,
  ChatRoomRecord,
  DocRecord,
  FormRecord,
  SheetRecord,
  SlideDeckRecord,
} from "@/types/workspace";

const SPACE_COLORS = [
  "#2563EB",
  "#059669",
  "#4F46E5",
  "#7C3AED",
  "#D97706",
  "#DC2626",
  "#0F172A",
];

/* ---------------- 1. Start Direct Message Modal ---------------- */

export function NewDmModal({
  open,
  onStartDm,
  onClose,
}: {
  open: boolean;
  onStartDm: (email: string, name?: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [pickedName, setPickedName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setError("");
    setBusy(true);
    try {
      const err = await onStartDm(email.trim(), pickedName || undefined);
      if (err) setError(err);
      else {
        setEmail("");
        setPickedName("");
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
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MessageSquarePlus className="h-4 w-4 text-blue-600" /> New Direct Message
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Search your Worksuite Contacts or enter any email address.
            </p>

            <ContactEmailAutocomplete
              value={email}
              onChange={(val) => {
                setEmail(val);
                setPickedName("");
              }}
              onSelectContact={(c) =>
                setPickedName(`${c.firstName} ${c.lastName}`.trim())
              }
              placeholder="teammate@example.com"
            />

            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !email.trim()}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Opening..." : "Start chat"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- 2. Create Space Modal ---------------- */

export function CreateSpaceModal({
  open,
  onCreate,
  onClose,
}: {
  open: boolean;
  onCreate: (payload: {
    name: string;
    description: string;
    avatarColor: string;
    memberEmails: string[];
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatarColor, setAvatarColor] = useState("#2563EB");
  const [emailInput, setEmailInput] = useState("");
  const [memberEmails, setMemberEmails] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const addEmail = () => {
    const clean = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return;
    if (!memberEmails.includes(clean)) {
      setMemberEmails((prev) => [...prev, clean]);
    }
    setEmailInput("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await onCreate({
        name: name.trim(),
        description: description.trim(),
        avatarColor,
        memberEmails,
      });
      setName("");
      setDescription("");
      setMemberEmails([]);
      setEmailInput("");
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
                <Hash className="h-4 w-4 text-blue-600" /> Create Space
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
                placeholder="Space name (e.g. Engineering, Q4 Launch)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (optional)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />

              <div className="flex items-center gap-2">
                {SPACE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAvatarColor(hex)}
                    style={{ backgroundColor: hex }}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-white cursor-pointer"
                  >
                    {avatarColor === hex && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                <label className="text-[11px] font-medium text-slate-500">
                  Invite members (optional)
                </label>
                <div className="flex items-center gap-1.5">
                  <ContactEmailAutocomplete
                    value={emailInput}
                    onChange={setEmailInput}
                    placeholder="Add member email..."
                  />
                  <button
                    type="button"
                    onClick={addEmail}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {memberEmails.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {memberEmails.map((em) => (
                      <span
                        key={em}
                        className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700"
                      >
                        {em}
                        <button
                          type="button"
                          onClick={() =>
                            setMemberEmails((p) => p.filter((x) => x !== em))
                          }
                          className="cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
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
                disabled={busy || !name.trim()}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Creating..." : "Create space"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- 3. Manage Space Members Modal ---------------- */

export function SpaceMembersModal({
  room,
  currentEmail,
  onAddMember,
  onRemoveMember,
  onClose,
}: {
  room: ChatRoomRecord | null;
  currentEmail?: string;
  onAddMember: (email: string, name?: string) => Promise<void>;
  onRemoveMember: (email: string) => Promise<void>;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [pickedName, setPickedName] = useState("");
  const [busy, setBusy] = useState(false);

  if (!room) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Users className="h-4 w-4 text-blue-600" /> Members ({room.members.length})
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {room.type === "space" && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!email.trim() || busy) return;
              setBusy(true);
              try {
                await onAddMember(email.trim(), pickedName || undefined);
                setEmail("");
                setPickedName("");
              } finally {
                setBusy(false);
              }
            }}
            className="flex items-center gap-1.5"
          >
            <ContactEmailAutocomplete
              value={email}
              onChange={(v) => {
                setEmail(v);
                setPickedName("");
              }}
              onSelectContact={(c) =>
                setPickedName(`${c.firstName} ${c.lastName}`.trim())
              }
              placeholder="Invite member by name or email..."
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" /> Add
            </button>
          </form>
        )}

        <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
          {room.members.map((m) => (
            <div key={m.email} className="flex items-center justify-between py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {m.name}
                  {m.email.toLowerCase() === currentEmail?.toLowerCase() && (
                    <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                      (You)
                    </span>
                  )}
                </p>
                <p className="truncate text-[11px] text-slate-400">{m.email}</p>
              </div>
              {room.type === "space" &&
                m.email.toLowerCase() !== currentEmail?.toLowerCase() && (
                  <button
                    type="button"
                    onClick={() => void onRemoveMember(m.email)}
                    className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 4. Worksuite File Picker Popover ---------------- */

export function ChatFilePicker({
  docs,
  sheets,
  decks,
  forms,
  onSelect,
}: {
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks: SlideDeckRecord[];
  forms: FormRecord[];
  onSelect: (att: ChatAttachment) => void;
}) {
  const [open, setOpen] = useState(false);

  const items: ChatAttachment[] = [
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

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Attach Worksuite file"
        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition-colors cursor-pointer"
      >
        <Paperclip className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 mb-2 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5 px-1">
            <span className="text-[11px] font-semibold text-slate-700">
              Attach Worksuite File
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="max-h-56 space-y-1 overflow-y-auto">
            {items.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No Drive files available yet.
              </p>
            ) : (
              items.map((item) => {
                const Icon =
                  item.kind === "doc"
                    ? FileText
                    : item.kind === "sheet"
                    ? FileSpreadsheet
                    : item.kind === "slide"
                    ? Presentation
                    : ClipboardList;
                const color =
                  item.kind === "doc"
                    ? "text-blue-600"
                    : item.kind === "sheet"
                    ? "text-emerald-600"
                    : item.kind === "slide"
                    ? "text-amber-500"
                    : "text-violet-600";

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect({ ...item, id: `${item.id}-${Date.now()}` });
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${color}`} />
                    <span className="truncate font-medium text-slate-800">{item.title}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
