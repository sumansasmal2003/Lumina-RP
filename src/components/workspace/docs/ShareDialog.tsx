"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Copy,
  Globe,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import { DocSharing, ShareRole } from "@/types/workspace";

interface ShareDialogProps {
  open: boolean;
  docId: string;
  title: string;
  resourceType?: "doc" | "sheet" | "slide";
  onClose: () => void;
}

export function ShareDialog({
  open,
  docId,
  title,
  resourceType = "doc",
  onClose,
}: ShareDialogProps) {
  const [sharing, setSharing] = useState<DocSharing | null>(null);
  const [loading, setLoading] = useState(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<ShareRole>("editor");
  const [inviteNote, setInviteNote] = useState("");
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [inviting, setInviting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [copied, setCopied] = useState(false);

  const apiBase =
  resourceType === "sheet"
    ? `/api/sheets/${docId}/share`
    : resourceType === "slide"
    ? `/api/slides/${docId}/share`
    : `/api/docs/${docId}/share`;

  const shareUrl =
    typeof window !== "undefined" && sharing?.shareToken
      ? `${window.location.origin}/share/${resourceType}/${sharing.shareToken}`
      : "";

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setFeedback("");

    fetch(apiBase)
      .then((r) => r.json())
      .then((data) => {
        if (active && data.sharing) setSharing(data.sharing);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, apiBase]);

  const updateAccess = async (patch: Record<string, unknown>) => {
    const res = await fetch(apiBase, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setSharing(data.sharing);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || inviting) return;
    setInviting(true);
    setFeedback("");
    try {
      const res = await fetch(apiBase, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
          message: inviteNote.trim(),
          notify: notifyEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Could not add collaborator");
      } else {
        setSharing(data.sharing);
        setInviteEmail("");
        setInviteNote("");
        setFeedback(
          data.emailSent
            ? "Collaborator added and email invitation sent."
            : "Collaborator added (copy the link below to share directly)."
        );
      }
    } finally {
      setInviting(false);
    }
  };

  const handleCopyLink = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <h3 className="truncate text-base font-semibold text-slate-900">
                Share &ldquo;{title}&rdquo;
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {loading || !sharing ? (
              <div className="flex items-center justify-center py-10 text-xs text-slate-400 gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                Loading sharing permissions...
              </div>
            ) : (
              <>
                {/* Invite People Form */}
                <form onSubmit={handleInvite} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <UserPlus className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="Add people by email..."
                        className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                      />
                    </div>
                    <CustomDropdown
                      value={inviteRole}
                      onChange={setInviteRole}
                      widthClass="w-28"
                      options={[
                        { label: "Editor", value: "editor" },
                        { label: "Commenter", value: "commenter" },
                        { label: "Viewer", value: "viewer" },
                      ]}
                    />
                  </div>

                  {inviteEmail.trim().length > 0 && (
                    <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                      <input
                        value={inviteNote}
                        onChange={(e) => setInviteNote(e.target.value)}
                        placeholder="Optional message for invite email..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                      />
                      <div className="flex items-center justify-between">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={notifyEmail}
                            onChange={(e) => setNotifyEmail(e.target.checked)}
                            className="accent-blue-600"
                          />
                          <Mail className="h-3.5 w-3.5 text-slate-400" /> Notify via email
                        </label>
                        <button
                          type="submit"
                          disabled={inviting}
                          className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                        >
                          {inviting ? "Sending..." : "Send Invite"}
                        </button>
                      </div>
                    </div>
                  )}

                  {feedback && (
                    <p className="text-[11px] font-medium text-blue-700 bg-blue-50 rounded-lg px-3 py-1.5">
                      {feedback}
                    </p>
                  )}
                </form>

                {/* People With Access */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">People with access</p>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    <div className="flex items-center justify-between rounded-lg px-2 py-1.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                          O
                        </div>
                        <div>
                          <p className="text-xs font-medium text-slate-800">
                            Workspace Owner (you)
                          </p>
                          <p className="text-[11px] text-slate-400">Full control</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-slate-400">Owner</span>
                    </div>

                    {sharing.collaborators.map((collab) => (
                      <div
                        key={collab.email}
                        className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold uppercase text-slate-700">
                            {collab.email[0]}
                          </div>
                          <p className="truncate text-xs font-medium text-slate-800">
                            {collab.email}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <CustomDropdown
                            value={collab.role}
                            onChange={(role) =>
                              updateAccess({
                                updateCollaborator: { email: collab.email, role },
                              })
                            }
                            widthClass="w-28"
                            options={[
                              { label: "Editor", value: "editor" },
                              { label: "Commenter", value: "commenter" },
                              { label: "Viewer", value: "viewer" },
                            ]}
                          />
                          <button
                            type="button"
                            title="Remove access"
                            onClick={() => updateAccess({ removeEmail: collab.email })}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* General Access Section */}
                <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-700">General access</p>
                    <button
                      type="button"
                      onClick={() => updateAccess({ regenerateToken: true })}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      title="Reset share link"
                    >
                      <RefreshCw className="h-3 w-3" /> Reset link
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                          sharing.access === "anyone"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {sharing.access === "anyone" ? (
                          <Globe className="h-4 w-4" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <CustomDropdown
                          value={sharing.access}
                          onChange={(access) => updateAccess({ access })}
                          widthClass="w-40"
                          options={[
                            { label: "Restricted", value: "restricted" },
                            { label: "Anyone with the link", value: "anyone" },
                          ]}
                        />
                        <p className="mt-1 text-[11px] text-slate-400">
                          {sharing.access === "anyone"
                            ? `Anyone on the internet with the link can ${
                                sharing.defaultRole === "editor"
                                  ? "edit"
                                  : sharing.defaultRole === "commenter"
                                  ? "comment"
                                  : "view"
                              }`
                            : "Only invited people can open with this link"}
                        </p>
                      </div>
                    </div>

                    {sharing.access === "anyone" && (
                      <CustomDropdown
                        value={sharing.defaultRole}
                        onChange={(defaultRole) => updateAccess({ defaultRole })}
                        widthClass="w-28"
                        options={[
                          { label: "Viewer", value: "viewer" },
                          { label: "Commenter", value: "commenter" },
                          { label: "Editor", value: "editor" },
                        ]}
                      />
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Link copied!" : "Copy link"}
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
