"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, LogOut, ShieldCheck, X } from "lucide-react";

export interface WorkspaceUser {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
}

const SWATCHES = ["#2563EB", "#059669", "#7C3AED", "#D97706", "#0284C7", "#DB2777", "#0F172A"];

export function AccountMenu({
  user,
  onUserUpdated,
}: {
  user: WorkspaceUser | null;
  onUserUpdated: (next: WorkspaceUser) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor || "#2563EB");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setAvatarColor(user.avatarColor);
    }
  }, [user]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  if (!user) return null;

  const firstName = user.name.split(" ")[0];

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          avatarColor,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Could not update profile");
      } else {
        onUserUpdated(data.user);
        setCurrentPassword("");
        setNewPassword("");
        setMsg("Account updated.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{ backgroundColor: user.avatarColor }}
        title={`${user.name} (${user.email})`}
        className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold uppercase text-white ring-2 ring-white hover:ring-blue-200 transition-all cursor-pointer"
      >
        {user.name[0]}
      </button>

      {/* Google Account Popover */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full mt-2 z-50 w-80 rounded-[26px] border border-slate-200/90 bg-[#EDF2FA] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="mx-auto truncate text-xs font-medium text-slate-700">
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-col items-center py-2">
              <div
                style={{ backgroundColor: user.avatarColor }}
                className="flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold uppercase text-white shadow-sm"
              >
                {user.name[0]}
              </div>
              <h3 className="mt-2.5 text-base font-semibold text-slate-900">
                Hi, {firstName}!
              </h3>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setMsg("");
                  setManageOpen(true);
                }}
                className="mt-3 rounded-full border border-slate-400/60 bg-white/80 px-5 py-2 text-xs font-semibold text-blue-700 hover:bg-white transition-colors cursor-pointer"
              >
                Manage your Worksuite Account
              </button>
            </div>

            <div className="mt-3 overflow-hidden rounded-2xl bg-white">
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-500" />
                Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Manage Account Modal */}
      <AnimatePresence>
        {manageOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setManageOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[1px]"
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveProfile}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-blue-600" /> Manage Worksuite Account
                </span>
                <button
                  type="button"
                  onClick={() => setManageOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Display Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Avatar Color</label>
                <div className="flex items-center gap-2">
                  {SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAvatarColor(hex)}
                      style={{ backgroundColor: hex }}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-white cursor-pointer"
                    >
                      {avatarColor === hex && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-700">Change Password (optional)</p>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (8+ characters)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              {msg && (
                <p className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">
                  {msg}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setManageOpen(false)}
                  className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-blue-600 px-5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
