"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar as CalendarIcon,
  CheckSquare,
  FileText,
  Plus,
  Sheet as SheetIcon,
  Star,
  Trash2,
} from "lucide-react";
import { DocRecord, EventRecord, SheetRecord, TaskRecord } from "@/types/workspace";

interface HubViewProps {
  docs: DocRecord[];
  sheets: SheetRecord[];
  events: EventRecord[];
  tasks: TaskRecord[];
  searchQuery: string;
  onCreateDoc: () => void;
  onCreateSheet: () => void;
  onOpenDoc: (doc: DocRecord) => void;
  onOpenSheet: (sheet: SheetRecord) => void;
  onToggleStarDoc: (doc: DocRecord) => void;
  onToggleStarSheet: (sheet: SheetRecord) => void;
  onDeleteDoc: (id: string) => void;
  onDeleteSheet: (id: string) => void;
  onNavigate: (module: "calendar" | "tasks") => void;
}

type FileFilter = "All" | "Docs" | "Sheets" | "Starred";

export function HubView({
  docs,
  sheets,
  events,
  tasks,
  searchQuery,
  onCreateDoc,
  onCreateSheet,
  onOpenDoc,
  onOpenSheet,
  onToggleStarDoc,
  onToggleStarSheet,
  onDeleteDoc,
  onDeleteSheet,
  onNavigate,
}: HubViewProps) {
  const [filter, setFilter] = useState<FileFilter>("All");

  const combinedFiles = useMemo(() => {
    const docItems = docs.map((d) => ({
      id: d._id,
      type: "doc" as const,
      title: d.title,
      meta: `${d.wordCount} words`,
      starred: d.starred,
      updatedAt: d.updatedAt,
      raw: d,
    }));

    const sheetItems = sheets.map((s) => ({
      id: s._id,
      type: "sheet" as const,
      title: s.title,
      meta: `${Object.keys(s.cells || {}).length} cells`,
      starred: s.starred,
      updatedAt: s.updatedAt,
      raw: s,
    }));

    return [...docItems, ...sheetItems]
      .filter((item) => {
        if (filter === "Docs" && item.type !== "doc") return false;
        if (filter === "Sheets" && item.type !== "sheet") return false;
        if (filter === "Starred" && !item.starred) return false;
        if (searchQuery.trim()) {
          return item.title.toLowerCase().includes(searchQuery.toLowerCase());
        }
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [docs, sheets, filter, searchQuery]);

  const activeTasksCount = tasks.filter((t) => !t.completed).length;

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6 sm:p-10">
      {/* Header & Quick Create */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Workspace Hub</h1>
          <p className="mt-1 text-xs text-slate-500">
            Create, organize, and sync your documents, spreadsheets, schedule, and tasks.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCreateDoc}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-blue-600" /> New Doc
          </button>
          <button
            type="button"
            onClick={onCreateSheet}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-400" /> New Sheet
          </button>
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Documents</span>
            <FileText className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{docs.length}</p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Spreadsheets</span>
            <SheetIcon className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{sheets.length}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("calendar")}
          className="rounded-xl border border-slate-200/80 bg-white p-4 text-left hover:border-slate-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Scheduled Events</span>
            <CalendarIcon className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{events.length}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("tasks")}
          className="rounded-xl border border-slate-200/80 bg-white p-4 text-left hover:border-slate-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Open Tasks</span>
            <CheckSquare className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{activeTasksCount}</p>
        </button>
      </div>

      {/* File Manager Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Recent Files</h2>

          <div className="flex rounded-lg border border-slate-200/80 bg-slate-50/70 p-0.5">
            {(["All", "Docs", "Sheets", "Starred"] as FileFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`relative rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  filter === tab ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {filter === tab && (
                  <motion.span
                    layoutId="hub-file-filter"
                    className="absolute inset-0 rounded-md bg-white shadow-xs"
                    transition={{ type: "spring", bounce: 0.15, duration: 0.3 }}
                  />
                )}
                <span className="relative z-10">{tab}</span>
              </button>
            ))}
          </div>
        </div>

        {combinedFiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <p className="text-sm font-medium text-slate-700">No files found</p>
            <p className="mt-1 text-xs text-slate-400">
              Create a new Doc or Sheet above to get started.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {combinedFiles.map((file) => (
              <div
                key={`${file.type}-${file.id}`}
                className="group flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50/80 transition-colors"
              >
                <button
                  type="button"
                  onClick={() =>
                    file.type === "doc" ? onOpenDoc(file.raw) : onOpenSheet(file.raw)
                  }
                  className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      file.type === "doc"
                        ? "bg-blue-50 text-blue-600"
                        : "bg-emerald-50 text-emerald-600"
                    }`}
                  >
                    {file.type === "doc" ? (
                      <FileText className="h-4 w-4" />
                    ) : (
                      <SheetIcon className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800 group-hover:text-blue-600 transition-colors">
                      {file.title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {file.meta} • Updated{" "}
                      {new Date(file.updatedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      file.type === "doc"
                        ? onToggleStarDoc(file.raw)
                        : onToggleStarSheet(file.raw)
                    }
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                    aria-label="Star file"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        file.starred ? "fill-amber-400 text-amber-400" : "text-slate-300"
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      file.type === "doc" ? onDeleteDoc(file.id) : onDeleteSheet(file.id)
                    }
                    className="rounded-md p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500 transition-colors cursor-pointer"
                    aria-label="Delete file"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
