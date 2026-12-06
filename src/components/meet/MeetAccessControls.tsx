"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Globe,
  Lock,
  LogOut,
  MailPlus,
  ShieldCheck,
  UserPlus,
  Video,
  X,
} from "lucide-react";

export function MeetAccessGate({
  code,
  reason,
  meetingTitle,
  currentEmail,
}: {
  code: string;
  reason: "auth_required" | "email_not_invited";
  meetingTitle?: string;
  currentEmail?: string;
}) {
  const router = useRouter();
  const nextPath = `/meet/${code}`;
  const loginHref = `/login?next=${encodeURIComponent(nextPath)}`;
  const signupHref = `/signup?next=${encodeURIComponent(nextPath)}`;

  const handleSwitchAccount = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(loginHref);
    router.refresh();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F0F4F9] p-4">
      <div className="w-full max-w-md rounded-[28px] border border-slate-200/80 bg-white p-8 shadow-sm text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-xs">
          {reason === "auth_required" ? (
            <Lock className="h-5 w-5" />
          ) : (
            <ShieldCheck className="h-5 w-5" />
          )}
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
            Protected Worksuite Meet
          </p>
          <h1 className="mt-1 text-xl font-bold text-slate-900">
            {reason === "auth_required"
              ? "Sign in to join this meeting"
              : "Email not on the invite list"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {reason === "auth_required" ? (
              <>
                <strong className="text-slate-900">{meetingTitle || code}</strong> is restricted to
                invited emails. Sign in with your invited email—or register first if you don&apos;t
                have an account yet.
              </>
            ) : (
              <>
                You&apos;re signed in as{" "}
                <strong className="text-slate-900">{currentEmail}</strong>, which isn&apos;t invited
                to <strong className="text-slate-900">{meetingTitle || code}</strong>. Switch to the
                invited email or ask the host to add you.
              </>
            )}
          </p>
        </div>

        {reason === "auth_required" ? (
          <div className="space-y-2.5 pt-1">
            <Link
              href={loginHref}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              <Video className="h-4 w-4" /> Sign in with invited email
            </Link>
            <Link
              href={signupHref}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <UserPlus className="h-4 w-4 text-slate-500" /> Not registered? Create account first
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleSwitchAccount()}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Sign in with another email
            </button>
            <Link
              href="/"
              className="block w-full rounded-full border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Back to Workspace
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Host Security Settings Panel (Inside Room) ---------------- */

export function HostMeetSecurityPanel({
  code,
  access,
  allowedEmails,
  onUpdated,
  onClose,
}: {
  code: string;
  access: "public" | "protected";
  allowedEmails: string[];
  onUpdated: (next: { access: "public" | "protected"; allowedEmails: string[] }) => void;
  onClose: () => void;
}) {
  const [emailInput, setEmailInput] = useState("");
  const [saving, setSaving] = useState(false);

  const patchRoom = async (payload: Record<string, unknown>) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/meetings/${encodeURIComponent(code)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const { meeting } = await res.json();
        onUpdated({
          access: meeting.access || "public",
          allowedEmails: meeting.allowedEmails || [],
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return;
    await patchRoom({ addEmail: clean });
    setEmailInput("");
  };

  return (
    <div className="w-80 rounded-2xl border border-slate-700 bg-slate-900 p-4 text-slate-100 shadow-2xl space-y-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs font-semibold">
          <ShieldCheck className="h-4 w-4 text-blue-400" /> Meeting Access
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Public vs Protected Toggle */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void patchRoom({ access: "public" })}
          className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
            access === "public"
              ? "border-blue-500 bg-blue-500/15 text-white"
              : "border-slate-700 bg-slate-800/60 text-slate-400 hover:border-slate-600"
          }`}
        >
          <Globe className="h-4 w-4 text-emerald-400" />
          <span className="text-xs font-semibold">Public</span>
          <span className="text-[10px] opacity-75">Guests can join</span>
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => void patchRoom({ access: "protected" })}
          className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
            access === "protected"
              ? "border-blue-500 bg-blue-500/15 text-white"
              : "border-slate-700 bg-slate-800/60 text-slate-400 hover:border-slate-600"
          }`}
        >
          <Lock className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-semibold">Protected</span>
          <span className="text-[10px] opacity-75">Invited emails only</span>
        </button>
      </div>

      {/* Allowed Emails Manager */}
      {access === "protected" && (
        <div className="space-y-2.5 border-t border-slate-800 pt-3">
          <p className="text-[11px] font-medium text-slate-300">
            Invited emails ({allowedEmails.length})
          </p>

          <form onSubmit={handleAddEmail} className="flex gap-1.5">
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="teammate@example.com"
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <MailPlus className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="max-h-36 space-y-1 overflow-y-auto">
            {allowedEmails.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Only you (host) can join until you add an email.
              </p>
            ) : (
              allowedEmails.map((em) => (
                <div
                  key={em}
                  className="flex items-center justify-between rounded-lg bg-slate-800/80 px-2.5 py-1.5 text-[11px]"
                >
                  <span className="truncate text-slate-200">{em}</span>
                  <button
                    type="button"
                    onClick={() => void patchRoom({ removeEmail: em })}
                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
