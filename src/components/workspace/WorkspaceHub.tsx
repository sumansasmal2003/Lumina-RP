"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Edit3,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  List,
  Presentation,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";
import { WorkspaceUser } from "@/components/workspace/AccountMenu";
import {
  ConfirmDeleteModal,
  FolderModal,
  MoveToModal,
} from "@/components/workspace/drive/DriveModals";
import {
  DocRecord,
  EventRecord,
  FolderRecord,
  FormRecord,
  SheetRecord,
  SlideDeckRecord,
  TaskRecord,
} from "@/types/workspace";

type HubScope = "drive" | "shared" | "starred" | "trash";
type FileKindFilter = "all" | "doc" | "sheet" | "slide" | "form";
type SortBy = "updated" | "name";
type ViewLayout = "list" | "grid";

interface UnifiedFile {
  id: string;
  kind: "doc" | "sheet" | "slide" | "form";
  title: string;
  subtitle: string;
  starred: boolean;
  folderId: string | null;
  trashedAt: string | null;
  updatedAt: string;
  ownerName: string;
  ownerEmail: string;
  accessRole: "owner" | "editor" | "commenter" | "viewer";
  isSharedWithMe: boolean;
  rawDoc?: DocRecord;
  rawSheet?: SheetRecord;
  rawDeck?: SlideDeckRecord;
  rawForm?: FormRecord;
}

interface WorkspaceHubProps {
  user: WorkspaceUser | null;
  folders: FolderRecord[];
  docs: DocRecord[];
  sheets: SheetRecord[];
  decks?: SlideDeckRecord[];
  forms?: FormRecord[];
  events: EventRecord[];
  tasks: TaskRecord[];
  onCreateFolder: (name: string, parentId: string | null, color: string) => Promise<void>;
  onUpdateFolder: (
    id: string,
    patch: { name?: string; color?: string; starred?: boolean }
  ) => Promise<void>;
  onMoveFolder: (id: string, parentId: string | null) => Promise<void>;
  onTrashFolder: (id: string) => Promise<void>;
  onRestoreFolder: (id: string) => Promise<void>;
  onDeleteFolderForever: (id: string) => Promise<void>;
  onCreateDoc: (folderId?: string | null) => void;
  onCreateSheet: (folderId?: string | null) => void;
  onCreateDeck?: (folderId?: string | null) => void;
  onCreateForm?: (folderId?: string | null) => void;
  onOpenDoc: (doc: DocRecord) => void;
  onOpenSheet: (sheet: SheetRecord) => void;
  onOpenDeck?: (deck: SlideDeckRecord) => void;
  onOpenForm?: (form: FormRecord) => void;
  onMoveDoc: (id: string, folderId: string | null) => Promise<void>;
  onMoveSheet: (id: string, folderId: string | null) => Promise<void>;
  onMoveDeck?: (id: string, folderId: string | null) => Promise<void>;
  onMoveForm?: (id: string, folderId: string | null) => Promise<void>;
  onTrashDoc: (id: string) => Promise<void>;
  onTrashSheet: (id: string) => Promise<void>;
  onTrashDeck?: (id: string) => Promise<void>;
  onTrashForm?: (id: string) => Promise<void>;
  onRestoreDoc: (id: string) => Promise<void>;
  onRestoreSheet: (id: string) => Promise<void>;
  onRestoreDeck?: (id: string) => Promise<void>;
  onRestoreForm?: (id: string) => Promise<void>;
  onDeleteDocForever: (id: string) => Promise<void>;
  onDeleteSheetForever: (id: string) => Promise<void>;
  onDeleteDeckForever?: (id: string) => Promise<void>;
  onDeleteFormForever?: (id: string) => Promise<void>;
  onEmptyTrash: () => Promise<void>;
  onNavigate: (app: "calendar" | "tasks") => void;
}

const ROLE_BADGE_STYLES: Record<
  UnifiedFile["accessRole"],
  { label: string; className: string }
> = {
  owner: {
    label: "Owner",
    className: "border border-slate-200/80 bg-slate-50 text-slate-600",
  },
  editor: {
    label: "Editor",
    className: "border border-blue-200/70 bg-blue-50 text-blue-700",
  },
  commenter: {
    label: "Commenter",
    className: "border border-amber-200/70 bg-amber-50 text-amber-700",
  },
  viewer: {
    label: "Viewer",
    className: "border border-emerald-200/70 bg-emerald-50 text-emerald-700",
  },
};

const FILE_KIND_VISUALS: Record<
  UnifiedFile["kind"],
  { icon: React.ElementType; wrapClass: string }
> = {
  doc: { icon: FileText, wrapClass: "bg-blue-50 text-blue-600" },
  sheet: { icon: FileSpreadsheet, wrapClass: "bg-emerald-50 text-emerald-600" },
  slide: { icon: Presentation, wrapClass: "bg-amber-50 text-amber-600" },
  form: { icon: ClipboardList, wrapClass: "bg-violet-50 text-violet-600" },
};

function getTrashDaysLeft(trashedAt?: string | null): number {
  if (!trashedAt) return 30;
  const elapsedDays = Math.floor(
    (Date.now() - new Date(trashedAt).getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(0, 30 - elapsedDays);
}

export function WorkspaceHub({
  user,
  folders,
  docs,
  sheets,
  decks = [],
  forms = [],
  events,
  tasks,
  onCreateFolder,
  onUpdateFolder,
  onMoveFolder,
  onTrashFolder,
  onRestoreFolder,
  onDeleteFolderForever,
  onCreateDoc,
  onCreateSheet,
  onCreateDeck,
  onCreateForm,
  onOpenDoc,
  onOpenSheet,
  onOpenDeck,
  onOpenForm,
  onMoveDoc,
  onMoveSheet,
  onMoveDeck,
  onMoveForm,
  onTrashDoc,
  onTrashSheet,
  onTrashDeck,
  onTrashForm,
  onRestoreDoc,
  onRestoreSheet,
  onRestoreDeck,
  onRestoreForm,
  onDeleteDocForever,
  onDeleteSheetForever,
  onDeleteDeckForever,
  onDeleteFormForever,
  onEmptyTrash,
  onNavigate,
}: WorkspaceHubProps) {
  const [scope, setScope] = useState<HubScope>("drive");
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<FileKindFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("updated");
  const [layout, setLayout] = useState<ViewLayout>("list");
  const [query, setQuery] = useState("");

  const [folderModal, setFolderModal] = useState<{
    open: boolean;
    mode: "create" | "edit";
    target?: FolderRecord;
  }>({ open: false, mode: "create" });

  const [moveTarget, setMoveTarget] = useState<{
    kind: "doc" | "sheet" | "slide" | "form" | "folder";
    id: string;
    title: string;
    currentFolderId: string | null;
  } | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    run: () => Promise<void>;
  } | null>(null);

  const [toast, setToast] = useState<{ text: string; onUndo?: () => void } | null>(null);

  const showToast = (text: string, onUndo?: () => void) => {
    setToast({ text, onUndo });
    setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  // Unify Docs, Sheets, Slides, and Forms
  const allFiles: UnifiedFile[] = useMemo(() => {
    const mappedDocs: UnifiedFile[] = docs.map((d) => {
      const role =
        d.accessRole ?? (d.ownerId && user && d.ownerId !== user.id ? "viewer" : "owner");
      return {
        id: d._id,
        kind: "doc",
        title: d.title || "Untitled document",
        subtitle: "Worksuite Doc",
        starred: Boolean(d.starred),
        folderId: d.folderId || null,
        trashedAt: d.trashedAt || null,
        updatedAt: d.updatedAt,
        ownerName: d.ownerName || (role === "owner" ? user?.name || "You" : "Teammate"),
        ownerEmail: d.ownerEmail || "",
        accessRole: role,
        isSharedWithMe: role !== "owner",
        rawDoc: d,
      };
    });

    const mappedSheets: UnifiedFile[] = sheets.map((s) => {
      const role =
        s.accessRole ?? (s.ownerId && user && s.ownerId !== user.id ? "viewer" : "owner");
      return {
        id: s._id,
        kind: "sheet",
        title: s.title || "Untitled spreadsheet",
        subtitle: "Worksuite Sheet",
        starred: Boolean(s.starred),
        folderId: s.folderId || null,
        trashedAt: s.trashedAt || null,
        updatedAt: s.updatedAt,
        ownerName: s.ownerName || (role === "owner" ? user?.name || "You" : "Teammate"),
        ownerEmail: s.ownerEmail || "",
        accessRole: role,
        isSharedWithMe: role !== "owner",
        rawSheet: s,
      };
    });

    const mappedDecks: UnifiedFile[] = decks.map((deck) => {
      const role =
        deck.accessRole ??
        (deck.ownerId && user && deck.ownerId !== user.id ? "viewer" : "owner");
      const slideCount = deck.slides?.length ?? 1;
      return {
        id: deck._id,
        kind: "slide",
        title: deck.title || "Untitled presentation",
        subtitle: `Worksuite Slides • ${slideCount} slide${slideCount === 1 ? "" : "s"}`,
        starred: Boolean(deck.starred),
        folderId: deck.folderId || null,
        trashedAt: deck.trashedAt || null,
        updatedAt: deck.updatedAt,
        ownerName: deck.ownerName || (role === "owner" ? user?.name || "You" : "Teammate"),
        ownerEmail: deck.ownerEmail || "",
        accessRole: role,
        isSharedWithMe: role !== "owner",
        rawDeck: deck,
      };
    });

    const mappedForms: UnifiedFile[] = forms.map((f) => {
      const count = f.responseCount ?? 0;
      return {
        id: f._id,
        kind: "form",
        title: f.title || "Untitled form",
        subtitle: `Worksuite Form • ${count} response${count === 1 ? "" : "s"}`,
        starred: Boolean(f.starred),
        folderId: f.folderId || null,
        trashedAt: f.trashedAt || null,
        updatedAt: f.updatedAt,
        ownerName: f.ownerName || user?.name || "You",
        ownerEmail: f.ownerEmail || "",
        accessRole: "owner",
        isSharedWithMe: false,
        rawForm: f,
      };
    });

    return [...mappedDocs, ...mappedSheets, ...mappedDecks, ...mappedForms];
  }, [docs, sheets, decks, forms, user]);

  const activeFolders = useMemo(() => folders.filter((f) => !f.trashedAt), [folders]);
  const trashedFolders = useMemo(() => folders.filter((f) => Boolean(f.trashedAt)), [folders]);

  const visibleTrashedFolders = useMemo(() => {
    const trashedSet = new Set(trashedFolders.map((f) => f._id));
    return trashedFolders.filter((f) => !f.parentId || !trashedSet.has(f.parentId));
  }, [trashedFolders]);

  const visibleTrashedFiles = useMemo(() => {
    const trashedFolderIds = new Set(trashedFolders.map((f) => f._id));
    return allFiles.filter(
      (f) =>
        Boolean(f.trashedAt) &&
        !f.isSharedWithMe &&
        (!f.folderId || !trashedFolderIds.has(f.folderId))
    );
  }, [allFiles, trashedFolders]);

  const breadcrumbs = useMemo(() => {
    const trail: FolderRecord[] = [];
    let curr = currentFolderId;
    while (curr) {
      const found = activeFolders.find((f) => f._id === curr);
      if (!found) break;
      trail.unshift(found);
      curr = found.parentId;
    }
    return trail;
  }, [currentFolderId, activeFolders]);

  const counts = useMemo(
    () => ({
      drive:
        allFiles.filter((f) => !f.trashedAt && !f.isSharedWithMe).length +
        activeFolders.length,
      shared: allFiles.filter((f) => !f.trashedAt && f.isSharedWithMe).length,
      starred:
        allFiles.filter((f) => !f.trashedAt && f.starred).length +
        activeFolders.filter((f) => f.starred).length,
      trash: visibleTrashedFiles.length + visibleTrashedFolders.length,
    }),
    [allFiles, activeFolders, visibleTrashedFiles, visibleTrashedFolders]
  );

  const visibleFolders = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list: FolderRecord[] = [];

    if (scope === "shared") return [];
    if (scope === "trash") {
      list = visibleTrashedFolders.filter((f) => (q ? f.name.toLowerCase().includes(q) : true));
    } else if (scope === "starred") {
      list = activeFolders.filter(
        (f) => f.starred && (q ? f.name.toLowerCase().includes(q) : true)
      );
    } else if (q) {
      list = activeFolders.filter((f) => f.name.toLowerCase().includes(q));
    } else {
      list = activeFolders.filter((f) => (f.parentId || null) === currentFolderId);
    }

    return [...list].sort((a, b) =>
      sortBy === "name"
        ? a.name.localeCompare(b.name)
        : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [scope, query, activeFolders, visibleTrashedFolders, currentFolderId, sortBy]);

  const visibleFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base =
      scope === "trash"
        ? visibleTrashedFiles
        : scope === "shared"
        ? allFiles.filter((f) => !f.trashedAt && f.isSharedWithMe)
        : scope === "starred"
        ? allFiles.filter((f) => !f.trashedAt && f.starred)
        : q
        ? allFiles.filter((f) => !f.trashedAt && !f.isSharedWithMe)
        : allFiles.filter(
            (f) =>
              !f.trashedAt &&
              !f.isSharedWithMe &&
              (f.folderId || null) === currentFolderId
          );

    const filtered = base.filter((f) => {
      if (kindFilter !== "all" && f.kind !== kindFilter) return false;
      if (q && !f.title.toLowerCase().includes(q) && !f.ownerName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return filtered.sort((a, b) =>
      sortBy === "name"
        ? a.title.localeCompare(b.title)
        : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [scope, query, kindFilter, allFiles, visibleTrashedFiles, currentFolderId, sortBy]);

  const getFolderItemCount = (folderId: string) => {
    const subFolders = activeFolders.filter((f) => f.parentId === folderId).length;
    const subFiles = allFiles.filter(
      (f) => !f.trashedAt && !f.isSharedWithMe && f.folderId === folderId
    ).length;
    return subFolders + subFiles;
  };

  const pendingTasksCount = tasks.filter((t) => !t.completed).length;
  const firstName = user?.name?.split(" ")[0] || "there";

  const handleOpenFile = (file: UnifiedFile) => {
    if (file.trashedAt) return;
    if (file.kind === "doc" && file.rawDoc) onOpenDoc(file.rawDoc);
    else if (file.kind === "sheet" && file.rawSheet) onOpenSheet(file.rawSheet);
    else if (file.kind === "slide" && file.rawDeck) onOpenDeck?.(file.rawDeck);
    else if (file.kind === "form" && file.rawForm) onOpenForm?.(file.rawForm);
  };

  const handleRestoreFile = (file: UnifiedFile) => {
    if (file.kind === "doc") void onRestoreDoc(file.id);
    else if (file.kind === "sheet") void onRestoreSheet(file.id);
    else if (file.kind === "slide") void onRestoreDeck?.(file.id);
    else void onRestoreForm?.(file.id);
    showToast(`Restored "${file.title}"`);
  };

  const handleSoftTrashFile = async (file: UnifiedFile) => {
    if (file.kind === "doc") {
      await onTrashDoc(file.id);
      showToast(`Moved "${file.title}" to Trash`, () => void onRestoreDoc(file.id));
    } else if (file.kind === "sheet") {
      await onTrashSheet(file.id);
      showToast(`Moved "${file.title}" to Trash`, () => void onRestoreSheet(file.id));
    } else if (file.kind === "slide" && onTrashDeck) {
      await onTrashDeck(file.id);
      showToast(`Moved "${file.title}" to Trash`, () => void onRestoreDeck?.(file.id));
    } else if (file.kind === "form" && onTrashForm) {
      await onTrashForm(file.id);
      showToast(`Moved "${file.title}" to Trash`, () => void onRestoreForm?.(file.id));
    }
  };

  const handleDeleteFileForever = async (file: UnifiedFile) => {
    if (file.kind === "doc") await onDeleteDocForever(file.id);
    else if (file.kind === "sheet") await onDeleteSheetForever(file.id);
    else if (file.kind === "slide") await onDeleteDeckForever?.(file.id);
    else await onDeleteFormForever?.(file.id);
  };

  const handleSoftTrashFolder = async (folder: FolderRecord) => {
    await onTrashFolder(folder._id);
    if (currentFolderId === folder._id) setCurrentFolderId(folder.parentId);
    showToast(`Moved "${folder.name}" to Trash`, () => void onRestoreFolder(folder._id));
  };

  const targetFolderForCreate = scope === "drive" ? currentFolderId : null;

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] px-5 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Welcome & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Welcome back, {firstName}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Organize docs, sheets, slides, forms, folders, and shared team files in one workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (scope !== "drive") setScope("drive");
                setFolderModal({ open: true, mode: "create" });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5 text-blue-600" /> Folder
            </button>

            <button
              type="button"
              onClick={() => onCreateDoc(targetFolderForCreate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5" /> New Doc
            </button>

            <button
              type="button"
              onClick={() => onCreateSheet(targetFolderForCreate)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> Sheet
            </button>

            {onCreateDeck && (
              <button
                type="button"
                onClick={() => onCreateDeck(targetFolderForCreate)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:border-amber-300 hover:bg-amber-50/40 transition-colors cursor-pointer"
              >
                <Presentation className="h-3.5 w-3.5 text-amber-500" /> Slides
              </button>
            )}

            {onCreateForm && (
              <button
                type="button"
                onClick={() => onCreateForm(targetFolderForCreate)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:border-violet-300 hover:bg-violet-50/40 transition-colors cursor-pointer"
              >
                <ClipboardList className="h-3.5 w-3.5 text-violet-600" /> Form
              </button>
            )}
          </div>
        </div>

        {/* KPI Metric Cards */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => {
              setScope("drive");
              setCurrentFolderId(null);
            }}
            className={`rounded-2xl border bg-white p-4 text-left transition-all cursor-pointer ${
              scope === "drive"
                ? "border-blue-200/90 shadow-xs"
                : "border-slate-200/80 hover:border-slate-300"
            }`}
          >
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <HardDrive className="h-3.5 w-3.5 text-slate-500" /> My Drive
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {counts.drive}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setScope("shared")}
            className={`rounded-2xl border bg-white p-4 text-left transition-all cursor-pointer ${
              scope === "shared"
                ? "border-blue-200/90 shadow-xs"
                : "border-slate-200/80 hover:border-slate-300"
            }`}
          >
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <Users className="h-3.5 w-3.5 text-blue-600" /> Shared with me
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {counts.shared}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("calendar")}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left hover:border-slate-300 transition-all cursor-pointer"
          >
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-emerald-600" /> Scheduled Events
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {events.length}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("tasks")}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left hover:border-slate-300 transition-all cursor-pointer"
          >
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-amber-500" /> Pending Tasks
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {pendingTasksCount}
            </p>
          </button>
        </div>

        {/* Main Drive Explorer Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          {/* Explorer Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            {/* Scope Navigation Pills */}
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: "drive", label: "My Drive", count: counts.drive },
                  { id: "shared", label: "Shared with me", count: counts.shared },
                  { id: "starred", label: "Starred", count: counts.starred },
                  { id: "trash", label: "Trash", count: counts.trash },
                ] as { id: HubScope; label: string; count: number }[]
              ).map((tab) => {
                const active = scope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScope(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? tab.id === "trash"
                          ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/80"
                          : "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200/80"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    }`}
                  >
                    {tab.id === "trash" && <Trash2 className="h-3.5 w-3.5" />}
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                        active
                          ? tab.id === "trash"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-blue-100/90 text-blue-800"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Controls: Type Filter + Sort + View Layout + Search */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200/90 bg-slate-50/80 p-0.5 text-[11px]">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "doc", label: "Docs" },
                    { id: "sheet", label: "Sheets" },
                    { id: "slide", label: "Slides" },
                    { id: "form", label: "Forms" },
                  ] as const
                ).map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setKindFilter(k.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      kindFilter === k.id
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>

              <Tooltip label={sortBy === "updated" ? "Sorted by Last Modified" : "Sorted by Name"}>
                <button
                  type="button"
                  onClick={() => setSortBy((prev) => (prev === "updated" ? "name" : "updated"))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  <span>{sortBy === "updated" ? "Modified" : "Name"}</span>
                </button>
              </Tooltip>

              <div className="hidden md:inline-flex rounded-lg border border-slate-200/90 bg-slate-50/80 p-0.5">
                <Tooltip label="List view">
                  <button
                    type="button"
                    onClick={() => setLayout("list")}
                    className={`rounded-md p-1 transition-colors cursor-pointer ${
                      layout === "list"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
                <Tooltip label="Grid view">
                  <button
                    type="button"
                    onClick={() => setLayout("grid")}
                    className={`rounded-md p-1 transition-colors cursor-pointer ${
                      layout === "grid"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter Drive..."
                  className="w-36 sm:w-44 rounded-lg border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 transition-all"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Breadcrumb Trail (only appears inside a subfolder) */}
          {scope === "drive" && breadcrumbs.length > 0 && !query.trim() && (
            <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 bg-slate-50/60 px-5 py-2 text-xs">
              <button
                type="button"
                onClick={() => setCurrentFolderId(null)}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <HardDrive className="h-3.5 w-3.5 text-slate-500" />
                My Drive
              </button>

              {breadcrumbs.map((crumb) => {
                const isLast = crumb._id === currentFolderId;
                return (
                  <React.Fragment key={crumb._id}>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(crumb._id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors cursor-pointer ${
                        isLast
                          ? "bg-white font-semibold text-slate-900 shadow-2xs ring-1 ring-slate-200/70"
                          : "font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
                      }`}
                    >
                      <Folder
                        className="h-3.5 w-3.5"
                        style={{ color: crumb.color }}
                        fill={crumb.color}
                        fillOpacity={0.2}
                      />
                      {crumb.name}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {/* Trash 30-Day Banner */}
          {scope === "trash" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100 bg-rose-50/50 px-5 py-2.5 text-xs">
              <p className="text-slate-600">
                Items in Trash can be restored anytime and are deleted forever after 30 days.
              </p>
              {counts.trash > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete({
                      title: "Empty trash?",
                      description: `All ${counts.trash} item${
                        counts.trash === 1 ? "" : "s"
                      } in Trash will be permanently deleted and cannot be recovered.`,
                      confirmLabel: "Empty trash",
                      run: async () => {
                        await onEmptyTrash();
                        showToast("Trash emptied");
                      },
                    })
                  }
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
                >
                  Empty trash
                </button>
              )}
            </div>
          )}

          {/* Folders Grid Section */}
          {visibleFolders.length > 0 && (
            <div className="border-b border-slate-100 p-5">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Folders ({visibleFolders.length})
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {visibleFolders.map((folder) => {
                  const isTrashed = Boolean(folder.trashedAt);
                  const count = getFolderItemCount(folder._id);

                  return (
                    <div
                      key={folder._id}
                      onClick={() => {
                        if (!isTrashed) {
                          setScope("drive");
                          setQuery("");
                          setCurrentFolderId(folder._id);
                        }
                      }}
                      className={`group flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 transition-all ${
                        isTrashed
                          ? "opacity-85"
                          : "hover:border-blue-300 hover:bg-white hover:shadow-2xs cursor-pointer"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Folder
                          className="h-5 w-5 shrink-0"
                          style={{ color: folder.color }}
                          fill={folder.color}
                          fillOpacity={0.22}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="truncate text-xs font-semibold text-slate-800">
                              {folder.name}
                            </p>
                            {folder.starred && !isTrashed && (
                              <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400">
                            {isTrashed
                              ? `${getTrashDaysLeft(folder.trashedAt)}d left`
                              : `${count} item${count === 1 ? "" : "s"}`}
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isTrashed ? (
                          <>
                            <Tooltip label="Restore folder">
                              <button
                                type="button"
                                onClick={() => {
                                  void onRestoreFolder(folder._id);
                                  showToast(`Restored "${folder.name}"`);
                                }}
                                className="rounded-md p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                            <Tooltip label="Delete forever">
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    title: `Delete "${folder.name}" forever?`,
                                    description:
                                      "This folder and every file inside it will be permanently deleted.",
                                    confirmLabel: "Delete forever",
                                    run: () => onDeleteFolderForever(folder._id),
                                  })
                                }
                                className="rounded-md p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                          </>
                        ) : (
                          <>
                            <Tooltip label={folder.starred ? "Remove star" : "Star folder"}>
                              <button
                                type="button"
                                onClick={() =>
                                  void onUpdateFolder(folder._id, { starred: !folder.starred })
                                }
                                className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-amber-500 cursor-pointer"
                              >
                                <Star
                                  className={`h-3.5 w-3.5 ${
                                    folder.starred ? "fill-amber-400 text-amber-400" : ""
                                  }`}
                                />
                              </button>
                            </Tooltip>
                            <Tooltip label="Rename / color">
                              <button
                                type="button"
                                onClick={() =>
                                  setFolderModal({ open: true, mode: "edit", target: folder })
                                }
                                className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                            <Tooltip label="Move folder">
                              <button
                                type="button"
                                onClick={() =>
                                  setMoveTarget({
                                    kind: "folder",
                                    id: folder._id,
                                    title: folder.name,
                                    currentFolderId: folder.parentId,
                                  })
                                }
                                className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-blue-600 cursor-pointer"
                              >
                                <FolderInput className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                            <Tooltip label="Move to trash">
                              <button
                                type="button"
                                onClick={() => void handleSoftTrashFolder(folder)}
                                className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Empty State */}
          {visibleFiles.length === 0 && visibleFolders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-4">
              {scope === "trash" ? (
                <Trash2 className="mb-2.5 h-9 w-9 text-slate-200" />
              ) : (
                <FolderOpen className="mb-2.5 h-9 w-9 text-slate-200" />
              )}
              <p className="text-sm font-semibold text-slate-700">
                {scope === "trash"
                  ? "Trash is empty"
                  : scope === "shared"
                  ? "Nothing shared with you yet"
                  : scope === "starred"
                  ? "No starred items"
                  : currentFolderId
                  ? "This folder is empty"
                  : kindFilter !== "all"
                  ? `No ${kindFilter}s found`
                  : "No files yet"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {scope === "trash"
                  ? "Deleted Docs, Sheets, Slides, Forms, and folders stay here for 30 days."
                  : scope === "shared"
                  ? "Files shared with your email appear here automatically."
                  : "Create a new folder, Doc, Sheet, Slide deck, or Form using the buttons above."}
              </p>
            </div>
          ) : visibleFiles.length > 0 ? (
            <>
              {/* Desktop List View */}
              {layout === "list" ? (
                <div className="hidden md:block">
                  <table className="w-full table-fixed border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="w-[44%] px-5 py-3">Name</th>
                        <th className="w-[18%] px-4 py-3">Owner</th>
                        <th className="w-[13%] px-4 py-3">
                          {scope === "trash" ? "Expires" : "Access"}
                        </th>
                        <th className="w-[15%] px-4 py-3">Last Modified</th>
                        <th className="w-[10%] px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/90">
                      {visibleFiles.map((file) => {
                        const badge = ROLE_BADGE_STYLES[file.accessRole];
                        const visual = FILE_KIND_VISUALS[file.kind];
                        const FileIcon = visual.icon;
                        const isTrashed = Boolean(file.trashedAt);

                        return (
                          <tr
                            key={`${file.kind}-${file.id}`}
                            onClick={() => handleOpenFile(file)}
                            className={`group transition-colors ${
                              isTrashed
                                ? "hover:bg-slate-50/60"
                                : "hover:bg-slate-50/80 cursor-pointer"
                            }`}
                          >
                            <td className="px-5 py-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <div
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visual.wrapClass}`}
                                >
                                  <FileIcon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-[13px] font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                                      {file.title}
                                    </span>
                                    {file.starred && !isTrashed && (
                                      <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-400">
                                    {file.subtitle}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-3 text-slate-600">
                              {file.isSharedWithMe ? (
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-slate-700">
                                    {file.ownerName}
                                  </p>
                                  {file.ownerEmail && (
                                    <p className="truncate text-[10px] text-slate-400">
                                      {file.ownerEmail}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-500">Me</span>
                              )}
                            </td>

                            <td className="px-4 py-3">
                              {isTrashed ? (
                                <span className="inline-flex rounded-full border border-rose-200/70 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                                  {getTrashDaysLeft(file.trashedAt)}d left
                                </span>
                              ) : (
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-3 text-slate-500 tabular-nums">
                              {new Date(file.updatedAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </td>

                            <td
                              className="px-5 py-3 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isTrashed ? (
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Tooltip label="Restore file">
                                    <button
                                      type="button"
                                      onClick={() => handleRestoreFile(file)}
                                      className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 transition-colors cursor-pointer"
                                    >
                                      <RotateCcw className="h-4 w-4" />
                                    </button>
                                  </Tooltip>
                                  <Tooltip label="Delete forever">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDelete({
                                          title: `Delete "${file.title}" forever?`,
                                          description: "This action cannot be undone.",
                                          confirmLabel: "Delete forever",
                                          run: () => handleDeleteFileForever(file),
                                        })
                                      }
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </Tooltip>
                                </div>
                              ) : !file.isSharedWithMe ? (
                                <div className="inline-flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                  <Tooltip label="Move to folder">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMoveTarget({
                                          kind: file.kind,
                                          id: file.id,
                                          title: file.title,
                                          currentFolderId: file.folderId,
                                        })
                                      }
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                                    >
                                      <FolderInput className="h-4 w-4" />
                                    </button>
                                  </Tooltip>
                                  <Tooltip label="Move to trash">
                                    <button
                                      type="button"
                                      onClick={() => void handleSoftTrashFile(file)}
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </Tooltip>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">Shared</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* Desktop Grid View */
                <div className="hidden md:grid grid-cols-2 gap-3.5 p-5 lg:grid-cols-4">
                  {visibleFiles.map((file) => {
                    const badge = ROLE_BADGE_STYLES[file.accessRole];
                    const visual = FILE_KIND_VISUALS[file.kind];
                    const FileIcon = visual.icon;
                    const isTrashed = Boolean(file.trashedAt);

                    return (
                      <div
                        key={`${file.kind}-${file.id}`}
                        onClick={() => handleOpenFile(file)}
                        className={`group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 transition-all ${
                          isTrashed
                            ? "opacity-85"
                            : "hover:border-blue-300 hover:shadow-xs cursor-pointer"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`flex h-10 w-10 items-center justify-center rounded-xl ${visual.wrapClass}`}
                          >
                            <FileIcon className="h-5 w-5" />
                          </div>

                          <div
                            className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isTrashed ? (
                              <>
                                <Tooltip label="Restore">
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreFile(file)}
                                    className="rounded-md p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                </Tooltip>
                                <Tooltip label="Delete forever">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDelete({
                                        title: `Delete "${file.title}" forever?`,
                                        description: "This action cannot be undone.",
                                        confirmLabel: "Delete forever",
                                        run: () => handleDeleteFileForever(file),
                                      })
                                    }
                                    className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </Tooltip>
                              </>
                            ) : (
                              !file.isSharedWithMe && (
                                <>
                                  <Tooltip label="Move to folder">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMoveTarget({
                                          kind: file.kind,
                                          id: file.id,
                                          title: file.title,
                                          currentFolderId: file.folderId,
                                        })
                                      }
                                      className="rounded-md p-1 text-slate-400 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                                    >
                                      <FolderInput className="h-3.5 w-3.5" />
                                    </button>
                                  </Tooltip>
                                  <Tooltip label="Move to trash">
                                    <button
                                      type="button"
                                      onClick={() => void handleSoftTrashFile(file)}
                                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </Tooltip>
                                </>
                              )
                            )}
                          </div>
                        </div>

                        <div className="mt-3.5">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-[13px] font-semibold text-slate-900 group-hover:text-blue-600">
                              {file.title}
                            </p>
                            {file.starred && !isTrashed && (
                              <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[10px] text-slate-400">
                            {file.subtitle}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-400">
                              {new Date(file.updatedAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isTrashed ? "bg-rose-50 text-rose-700" : badge.className
                              }`}
                            >
                              {isTrashed
                                ? `${getTrashDaysLeft(file.trashedAt)}d left`
                                : badge.label}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Mobile Card Fallback */}
              <div className="divide-y divide-slate-100 md:hidden">
                {visibleFiles.map((file) => {
                  const badge = ROLE_BADGE_STYLES[file.accessRole];
                  const visual = FILE_KIND_VISUALS[file.kind];
                  const FileIcon = visual.icon;
                  const isTrashed = Boolean(file.trashedAt);
                  return (
                    <div
                      key={`${file.kind}-${file.id}`}
                      onClick={() => handleOpenFile(file)}
                      className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${visual.wrapClass}`}
                        >
                          <FileIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {file.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {isTrashed
                              ? `${getTrashDaysLeft(file.trashedAt)} days left`
                              : file.isSharedWithMe
                              ? `By ${file.ownerName}`
                              : file.subtitle}
                          </p>
                        </div>
                      </div>

                      {isTrashed ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestoreFile(file);
                          }}
                          className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700"
                        >
                          Restore
                        </button>
                      ) : (
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Undo Snackbar Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 flex items-center gap-4 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
          >
            <span>{toast.text}</span>
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.();
                  setToast(null);
                }}
                className="font-semibold text-blue-300 hover:text-blue-200 cursor-pointer"
              >
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <FolderModal
        open={folderModal.open}
        mode={folderModal.mode}
        initialName={folderModal.target?.name || ""}
        initialColor={folderModal.target?.color || "#64748B"}
        onSubmit={async (name, color) => {
          if (folderModal.mode === "create") {
            await onCreateFolder(name, currentFolderId, color);
          } else if (folderModal.target) {
            await onUpdateFolder(folderModal.target._id, { name, color });
          }
        }}
        onClose={() => setFolderModal({ open: false, mode: "create" })}
      />

      <MoveToModal
        open={Boolean(moveTarget)}
        itemTitle={moveTarget?.title || ""}
        itemKind={moveTarget?.kind || "doc"}
        itemId={moveTarget?.id || ""}
        currentFolderId={moveTarget?.currentFolderId ?? null}
        folders={folders}
        onMove={async (targetFolderId) => {
          if (!moveTarget) return;
          if (moveTarget.kind === "doc") await onMoveDoc(moveTarget.id, targetFolderId);
          else if (moveTarget.kind === "sheet") await onMoveSheet(moveTarget.id, targetFolderId);
          else if (moveTarget.kind === "slide") await onMoveDeck?.(moveTarget.id, targetFolderId);
          else if (moveTarget.kind === "form") await onMoveForm?.(moveTarget.id, targetFolderId);
          else await onMoveFolder(moveTarget.id, targetFolderId);
          showToast(`Moved "${moveTarget.title}"`);
        }}
        onClose={() => setMoveTarget(null)}
      />

      <ConfirmDeleteModal
        open={Boolean(confirmDelete)}
        title={confirmDelete?.title || ""}
        description={confirmDelete?.description || ""}
        confirmLabel={confirmDelete?.confirmLabel}
        onConfirm={async () => {
          if (confirmDelete) await confirmDelete.run();
        }}
        onClose={() => setConfirmDelete(null)}
      />
    </div>
  );
}
