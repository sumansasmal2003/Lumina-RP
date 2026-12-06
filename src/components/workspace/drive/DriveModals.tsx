"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Folder,
  FolderInput,
  HardDrive,
  X,
} from "lucide-react";
import { FolderRecord } from "@/types/workspace";

export const FOLDER_COLORS = [
  { name: "Slate", hex: "#64748B" },
  { name: "Blue", hex: "#2563EB" },
  { name: "Emerald", hex: "#059669" },
  { name: "Amber", hex: "#D97706" },
  { name: "Violet", hex: "#7C3AED" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Cyan", hex: "#0284C7" },
];

/* ---------------- Create / Rename Folder Modal ---------------- */

export function FolderModal({
  open,
  mode,
  initialName = "",
  initialColor = "#64748B",
  onSubmit,
  onClose,
}: {
  open: boolean;
  mode: "create" | "edit";
  initialName?: string;
  initialColor?: string;
  onSubmit: (name: string, color: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setColor(initialColor || "#64748B");
    }
  }, [open, initialName, initialColor]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSubmit(name.trim(), color);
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
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Folder className="h-4 w-4" style={{ color }} fill={color} fillOpacity={0.18} />
                {mode === "create" ? "New folder" : "Edit folder"}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Untitled folder"
              autoFocus
              required
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />

            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-slate-500">Folder color</p>
              <div className="flex items-center gap-2">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => setColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-white transition-transform hover:scale-110 cursor-pointer"
                  >
                    {color === c.hex && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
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
                {saving ? "Saving..." : mode === "create" ? "Create" : "Save"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Move To Folder Picker Modal ---------------- */

export function MoveToModal({
  open,
  itemTitle,
  itemKind,
  itemId,
  currentFolderId,
  folders,
  onMove,
  onClose,
}: {
  open: boolean;
  itemTitle: string;
  itemKind: "doc" | "sheet" | "slide" | "form" | "folder";
  itemId: string;
  currentFolderId: string | null;
  folders: FolderRecord[];
  onMove: (targetFolderId: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const [browsingId, setBrowsingId] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (open) setBrowsingId(currentFolderId || null);
  }, [open, currentFolderId]);

  const activeFolders = useMemo(
    () => folders.filter((f) => !f.trashedAt),
    [folders]
  );

  // Disallow moving a folder into itself or any of its descendants
  const blockedIds = useMemo(() => {
    const blocked = new Set<string>();
    if (itemKind !== "folder") return blocked;
    blocked.add(itemId);
    const queue = [itemId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const f of activeFolders) {
        if (f.parentId === curr && !blocked.has(f._id)) {
          blocked.add(f._id);
          queue.push(f._id);
        }
      }
    }
    return blocked;
  }, [itemKind, itemId, activeFolders]);

  const breadcrumbs = useMemo(() => {
    const trail: FolderRecord[] = [];
    let curr = browsingId;
    while (curr) {
      const found = activeFolders.find((f) => f._id === curr);
      if (!found) break;
      trail.unshift(found);
      curr = found.parentId;
    }
    return trail;
  }, [browsingId, activeFolders]);

  const childFolders = useMemo(
    () =>
      activeFolders.filter(
        (f) => (f.parentId || null) === browsingId && !blockedIds.has(f._id)
      ),
    [activeFolders, browsingId, blockedIds]
  );

  const isSameLocation = (browsingId || null) === (currentFolderId || null);

  const handleConfirmMove = async () => {
    if (moving) return;
    setMoving(true);
    try {
      await onMove(browsingId);
      onClose();
    } finally {
      setMoving(false);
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
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-900">
                <FolderInput className="h-4 w-4 shrink-0 text-blue-600" />
                <span className="truncate">Move &ldquo;{itemTitle}&rdquo;</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Breadcrumbs */}
            <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 bg-[#F8FAFC] px-5 py-2 text-xs">
              <button
                type="button"
                onClick={() => setBrowsingId(null)}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium cursor-pointer ${
                  browsingId === null
                    ? "text-blue-700 font-semibold"
                    : "text-slate-600 hover:bg-slate-200/60"
                }`}
              >
                <HardDrive className="h-3.5 w-3.5" /> My Drive
              </button>

              {breadcrumbs.map((crumb) => (
                <React.Fragment key={crumb._id}>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  <button
                    type="button"
                    onClick={() => setBrowsingId(crumb._id)}
                    className={`rounded px-1.5 py-0.5 font-medium cursor-pointer ${
                      browsingId === crumb._id
                        ? "text-blue-700 font-semibold"
                        : "text-slate-600 hover:bg-slate-200/60"
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* Folder List */}
            <div className="max-h-60 min-h-[160px] divide-y divide-slate-100 overflow-y-auto px-3 py-2">
              {childFolders.length === 0 ? (
                <div className="flex h-36 items-center justify-center text-xs text-slate-400">
                  No subfolders here — click &ldquo;Move here&rdquo; below.
                </div>
              ) : (
                childFolders.map((f) => (
                  <button
                    key={f._id}
                    type="button"
                    onClick={() => setBrowsingId(f._id)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Folder
                        className="h-4 w-4 shrink-0"
                        style={{ color: f.color }}
                        fill={f.color}
                        fillOpacity={0.2}
                      />
                      <span className="truncate">{f.name}</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </button>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 bg-[#F8FAFC] px-5 py-3">
              <span className="text-[11px] text-slate-500">
                Destination:{" "}
                <strong className="text-slate-800">
                  {breadcrumbs.length > 0
                    ? breadcrumbs[breadcrumbs.length - 1].name
                    : "My Drive"}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/60 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={moving || isSameLocation}
                  onClick={() => void handleConfirmMove()}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
                >
                  {moving ? "Moving..." : "Move here"}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Custom Permanent Delete / Empty Trash Confirmation ---------------- */

export function ConfirmDeleteModal({
  open,
  title,
  description,
  confirmLabel = "Delete forever",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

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
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{description}</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onConfirm();
                    onClose();
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? "Deleting..." : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
