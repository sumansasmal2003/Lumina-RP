"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  CirclePlus,
  Clock,
  CornerDownRight,
  Edit3,
  ExternalLink,
  FileText,
  ListPlus,
  MoreVertical,
  Paperclip,
  Plus,
  Repeat,
  Search,
  Sheet as SheetIcon,
  Star,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/Primitives";
import {
  AttachmentModal,
  CreateTaskModal,
  DeadlineModal,
  ListNameModal,
} from "@/components/workspace/tasks/TaskModals";
import {
  TaskSortMode,
  formatRelativeDateChip,
  getNextRecurrenceDate,
  sortTasks,
  toLocalISO,
} from "@/components/workspace/tasks/taskUtils";
import {
  DocRecord,
  SheetRecord,
  TaskAttachment,
  TaskListRecord,
  TaskRecord,
} from "@/types/workspace";

interface FloatingMenuState {
  kind: "task" | "list";
  id: string;
  top: number;
  left: number;
  openUp: boolean;
}

interface TasksViewProps {
  tasks: TaskRecord[];
  onTasksChange: React.Dispatch<React.SetStateAction<TaskRecord[]>>;
  docs?: DocRecord[];
  sheets?: SheetRecord[];
  onOpenDoc?: (doc: DocRecord) => void;
  onOpenSheet?: (sheet: SheetRecord) => void;
}

export function TasksView({
  tasks,
  onTasksChange,
  docs = [],
  sheets = [],
  onOpenDoc,
  onOpenSheet,
}: TasksViewProps) {
  const [lists, setLists] = useState<TaskListRecord[]>([]);
  const [visibleListIds, setVisibleListIds] = useState<Record<string, boolean>>({});
  const [navView, setNavView] = useState<"all" | "starred">("all");
  const [listsExpanded, setListsExpanded] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Per-list states
  const [sortByList, setSortByList] = useState<Record<string, TaskSortMode>>({});
  const [completedOpenByList, setCompletedOpenByList] = useState<Record<string, boolean>>({});
  const [inlineAddListId, setInlineAddListId] = useState<string | null>(null);
  const [inlineTitle, setInlineTitle] = useState("");
  const [inlineDetails, setInlineDetails] = useState("");
  const [inlineDate, setInlineDate] = useState("");

  // Per-task interaction states
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [addingSubtaskForId, setAddingSubtaskForId] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState("");

  // Portal-backed floating menu (never clipped by scroll containers)
  const [floatingMenu, setFloatingMenu] = useState<FloatingMenuState | null>(null);
  const menuPortalRef = useRef<HTMLDivElement>(null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showNewListModal, setShowNewListModal] = useState(false);
  const [renamingList, setRenamingList] = useState<TaskListRecord | null>(null);
  const [deadlineTask, setDeadlineTask] = useState<TaskRecord | null>(null);
  const [attachTask, setAttachTask] = useState<TaskRecord | null>(null);
  const [moveTaskToNewList, setMoveTaskToNewList] = useState<TaskRecord | null>(null);

  // Undo Toast
  const [toast, setToast] = useState<{ text: string; onUndo?: () => void } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (text: string, onUndo?: () => void) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ text, onUndo });
    toastTimerRef.current = setTimeout(() => setToast(null), 4500);
  };

  // Load persisted Task Lists from MongoDB
  useEffect(() => {
    fetch("/api/task-lists")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.lists) && data.lists.length > 0) {
          setLists(data.lists);
          setVisibleListIds((prev) => {
            const next = { ...prev };
            data.lists.forEach((l: TaskListRecord) => {
              if (next[l._id] === undefined) next[l._id] = true;
            });
            return next;
          });
        }
      })
      .catch(() => {});
  }, []);

  // Close floating portal menu on outside mousedown, Escape, or window resize
  useEffect(() => {
    if (!floatingMenu) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (menuPortalRef.current && menuPortalRef.current.contains(e.target as Node)) {
        return;
      }
      setFloatingMenu(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFloatingMenu(null);
    };
    const handleResize = () => setFloatingMenu(null);

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleResize);
    };
  }, [floatingMenu]);

  const openFloatingMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    kind: "task" | "list",
    id: string
  ) => {
    e.stopPropagation();
    if (floatingMenu?.kind === kind && floatingMenu.id === id) {
      setFloatingMenu(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 212;
    const estHeight = kind === "task" ? 280 : 260;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estHeight && rect.top > estHeight;

    const rawLeft = rect.right - menuWidth;
    const left = Math.max(12, Math.min(rawLeft, window.innerWidth - menuWidth - 12));
    const top = openUp ? rect.top - 6 : rect.bottom + 6;

    setFloatingMenu({ kind, id, top, left, openUp });
  };

  const defaultList = useMemo(
    () => lists.find((l) => l.isDefault) ?? lists[0] ?? null,
    [lists]
  );

  const getTaskListId = (t: TaskRecord) => t.listId || defaultList?._id || "";

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.details || "").toLowerCase().includes(q) ||
        (t.subtasks || []).some((s) => s.title.toLowerCase().includes(q))
    );
  }, [tasks, searchQuery]);

  /* ---------------- API Mutation Helpers ---------------- */

  const patchTask = async (id: string, updates: Partial<TaskRecord>) => {
    onTasksChange((prev) => prev.map((t) => (t._id === id ? { ...t, ...updates } : t)));
    const res = await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...updates }),
    });
    if (res.ok) {
      const { task } = await res.json();
      if (task) onTasksChange((prev) => prev.map((t) => (t._id === task._id ? task : t)));
    }
  };

  const createTask = async (payload: Partial<TaskRecord> & { title: string }) => {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const { task } = await res.json();
      if (task) onTasksChange((prev) => [task, ...prev]);
    }
  };

  const deleteTask = async (task: TaskRecord) => {
    onTasksChange((prev) => prev.filter((t) => t._id !== task._id));
    await fetch(`/api/tasks?id=${task._id}`, { method: "DELETE" });
    showToast("Task deleted", () => {
      void createTask({
        listId: task.listId,
        title: task.title,
        details: task.details,
        priority: task.priority,
        dueDate: task.dueDate,
        deadline: task.deadline,
        starred: task.starred,
        subtasks: task.subtasks,
        attachments: task.attachments,
      });
    });
  };

  const handleToggleComplete = async (task: TaskRecord) => {
    const nextCompleted = !task.completed;
    await patchTask(task._id, { completed: nextCompleted });

    if (nextCompleted) {
      showToast("Task completed", () => {
        void patchTask(task._id, { completed: false });
      });

      if (task.recurrence && task.recurrence !== "none") {
        const nextDue = getNextRecurrenceDate(task.dueDate, task.recurrence);
        await createTask({
          listId: getTaskListId(task),
          title: task.title,
          details: task.details,
          priority: task.priority,
          dueDate: nextDue,
          dueTime: task.dueTime,
          recurrence: task.recurrence,
          starred: task.starred,
          subtasks: (task.subtasks ?? []).map((s) => ({
            id: crypto.randomUUID(),
            title: s.title,
            completed: false,
          })),
        });
      }
    }
  };

  const handleInlineAddSubmit = async (listId: string) => {
    if (!inlineTitle.trim()) {
      setInlineAddListId(null);
      return;
    }
    await createTask({
      listId,
      title: inlineTitle.trim(),
      details: inlineDetails.trim(),
      dueDate: inlineDate,
      priority: "Medium",
    });
    setInlineTitle("");
    setInlineDetails("");
    setInlineDate("");
    setInlineAddListId(null);
  };

  const handleAddSubtask = async (task: TaskRecord) => {
    if (!subtaskDraft.trim()) {
      setAddingSubtaskForId(null);
      return;
    }
    const nextSubtasks = [
      ...(task.subtasks ?? []),
      { id: crypto.randomUUID(), title: subtaskDraft.trim(), completed: false },
    ];
    await patchTask(task._id, { subtasks: nextSubtasks });
    setSubtaskDraft("");
    setAddingSubtaskForId(null);
  };

  const handleCreateList = async (name: string) => {
    const res = await fetch("/api/task-lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      const { list } = await res.json();
      setLists((prev) => [...prev, list]);
      setVisibleListIds((prev) => ({ ...prev, [list._id]: true }));
      if (moveTaskToNewList) {
        await patchTask(moveTaskToNewList._id, { listId: list._id });
        setMoveTaskToNewList(null);
      }
    }
  };

  const handleRenameList = async (listId: string, name: string) => {
    const res = await fetch("/api/task-lists", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: listId, name }),
    });
    if (res.ok) {
      const { list } = await res.json();
      setLists((prev) => prev.map((l) => (l._id === list._id ? list : l)));
    }
  };

  const handleDeleteList = async (list: TaskListRecord) => {
    if (list.isDefault) return;
    setLists((prev) => prev.filter((l) => l._id !== list._id));
    onTasksChange((prev) => prev.filter((t) => getTaskListId(t) !== list._id));
    await fetch(`/api/task-lists?id=${list._id}`, { method: "DELETE" });
    showToast(`Deleted list "${list.name}"`);
  };

  const handleClearCompleted = async (list: TaskListRecord) => {
    const targetIds = new Set(
      tasks
        .filter((t) => t.completed && getTaskListId(t) === list._id)
        .map((t) => t._id)
    );
    onTasksChange((prev) => prev.filter((t) => !targetIds.has(t._id)));
    const qList = list.isDefault ? "default" : list._id;
    await fetch(`/api/tasks?listId=${qList}&completedOnly=true`, { method: "DELETE" });
    showToast("Cleared completed tasks");
  };

  const handleOpenAttachment = (att: TaskAttachment) => {
    if (att.type === "doc" && att.targetId && onOpenDoc) {
      const found = docs.find((d) => d._id === att.targetId);
      if (found) onOpenDoc(found);
    } else if (att.type === "sheet" && att.targetId && onOpenSheet) {
      const found = sheets.find((s) => s._id === att.targetId);
      if (found) onOpenSheet(found);
    } else if (att.url) {
      window.open(att.url, "_blank", "noopener,noreferrer");
    }
  };

  /* ---------------- Reusable Task Row Renderer ---------------- */

  const renderTaskRow = (task: TaskRecord) => {
    const isExpanded = expandedTaskId === task._id;
    const isMenuOpen = floatingMenu?.kind === "task" && floatingMenu.id === task._id;
    const dateChip = formatRelativeDateChip(task.dueDate);
    const deadlineChip = formatRelativeDateChip(task.deadline, "Due");
    const subtasks = task.subtasks ?? [];
    const attachments = task.attachments ?? [];

    return (
      <div
        key={task._id}
        className={`group relative rounded-xl px-2.5 py-2.5 transition-colors ${
          isExpanded || isMenuOpen ? "bg-slate-50" : "hover:bg-slate-50/80"
        }`}
      >
        <div className="flex items-start gap-2.5">
          {/* Complete Circle Checkbox */}
          <button
            type="button"
            onClick={() => void handleToggleComplete(task)}
            className="mt-0.5 shrink-0 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
            title={task.completed ? "Mark incomplete" : "Mark completed"}
          >
            {task.completed ? (
              <CheckCircle2 className="h-[18px] w-[18px] text-blue-600" />
            ) : (
              <Circle className="h-[18px] w-[18px] text-slate-400 group-hover:text-blue-600" />
            )}
          </button>

          {/* Main Task Content */}
          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => setExpandedTaskId(isExpanded ? null : task._id)}
          >
            <p
              className={`text-[13.5px] leading-5 ${
                task.completed
                  ? "line-through text-slate-400"
                  : "font-medium text-slate-800"
              }`}
            >
              {task.title}
            </p>

            {task.details && !isExpanded && (
              <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{task.details}</p>
            )}

            {/* Status Chips Row */}
            {(dateChip ||
              deadlineChip ||
              attachments.length > 0 ||
              (task.recurrence && task.recurrence !== "none")) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {dateChip && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      dateChip.isOverdue && !task.completed
                        ? "border-rose-200 bg-white text-rose-600"
                        : dateChip.isToday
                        ? "border-blue-200 bg-blue-50/70 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    {dateChip.label}
                    {task.dueTime ? `, ${task.dueTime}` : ""}
                  </span>
                )}

                {deadlineChip && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      deadlineChip.isOverdue && !task.completed
                        ? "border-rose-200 bg-white text-rose-600"
                        : "border-amber-200 bg-amber-50/70 text-amber-800"
                    }`}
                  >
                    <Target className="h-3 w-3" />
                    {deadlineChip.label}
                  </span>
                )}

                {task.recurrence && task.recurrence !== "none" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 capitalize">
                    <Repeat className="h-2.5 w-2.5" /> {task.recurrence}
                  </span>
                )}

                {attachments.map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenAttachment(att);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    {att.type === "doc" ? (
                      <FileText className="h-3 w-3 text-blue-600" />
                    ) : att.type === "sheet" ? (
                      <SheetIcon className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <ExternalLink className="h-3 w-3 text-slate-500" />
                    )}
                    <span className="max-w-[120px] truncate">{att.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Task Actions: ⋮ Menu Trigger & Star */}
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={(e) => openFloatingMenu(e, "task", task._id)}
              className={`rounded-full p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition-opacity cursor-pointer ${
                isMenuOpen
                  ? "opacity-100 bg-slate-200/70 text-slate-800"
                  : "opacity-0 group-hover:opacity-100"
              }`}
              title="Task options"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => void patchTask(task._id, { starred: !task.starred })}
              title={task.starred ? "Remove star" : "Add to Starred"}
              className={`rounded-full p-1.5 transition-all cursor-pointer ${
                task.starred
                  ? "text-amber-500 opacity-100"
                  : "text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-200/70 hover:text-slate-700"
              }`}
            >
              <Star className={`h-4 w-4 ${task.starred ? "fill-amber-400 text-amber-400" : ""}`} />
            </button>
          </div>
        </div>

        {/* Inline Expanded Editor */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-2.5 space-y-2.5 pl-7 pr-1 overflow-hidden"
            >
              <input
                defaultValue={task.title}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  if (val && val !== task.title) void patchTask(task._id, { title: val });
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
              />
              <textarea
                rows={2}
                defaultValue={task.details || ""}
                placeholder="Add details..."
                onBlur={(e) => {
                  if (e.target.value !== (task.details || "")) {
                    void patchTask(task._id, { details: e.target.value });
                  }
                }}
                className="w-full resize-none rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => void patchTask(task._id, { dueDate: toLocalISO(new Date()) })}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = new Date();
                    t.setDate(t.getDate() + 1);
                    void patchTask(task._id, { dueDate: toLocalISO(t) });
                  }}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                >
                  Tomorrow
                </button>
                <input
                  type="date"
                  value={/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate) ? task.dueDate : ""}
                  onChange={(e) => void patchTask(task._id, { dueDate: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
                />
                <input
                  type="time"
                  value={task.dueTime || ""}
                  onChange={(e) => void patchTask(task._id, { dueTime: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
                />
              </div>

              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {att.label}
                      <button
                        type="button"
                        onClick={() =>
                          void patchTask(task._id, {
                            attachments: attachments.filter((a) => a.id !== att.id),
                          })
                        }
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Nested Subtasks List */}
        {(subtasks.length > 0 || addingSubtaskForId === task._id) && (
          <div className="mt-2 space-y-1.5 pl-7">
            {subtasks.map((sub) => (
              <div key={sub.id} className="group/sub flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void patchTask(task._id, {
                      subtasks: subtasks.map((s) =>
                        s.id === sub.id ? { ...s, completed: !s.completed } : s
                      ),
                    })
                  }
                  className="flex flex-1 items-center gap-2 text-left cursor-pointer"
                >
                  {sub.completed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                  <span
                    className={`text-xs ${
                      sub.completed ? "line-through text-slate-400" : "text-slate-700"
                    }`}
                  >
                    {sub.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void patchTask(task._id, {
                      subtasks: subtasks.filter((s) => s.id !== sub.id),
                    })
                  }
                  className="opacity-0 group-hover/sub:opacity-100 rounded p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}

            {addingSubtaskForId === task._id && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAddSubtask(task);
                }}
                className="flex items-center gap-2 pt-0.5"
              >
                <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                <input
                  value={subtaskDraft}
                  onChange={(e) => setSubtaskDraft(e.target.value)}
                  onBlur={() => {
                    if (!subtaskDraft.trim()) setAddingSubtaskForId(null);
                  }}
                  placeholder="Subtask title..."
                  autoFocus
                  className="flex-1 border-b border-blue-400 bg-transparent py-0.5 text-xs text-slate-800 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white cursor-pointer"
                >
                  Add
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    );
  };

  /* ---------------- Portal-Rendered Floating Context Menu ---------------- */

  const activeMenuTask =
    floatingMenu?.kind === "task"
      ? tasks.find((t) => t._id === floatingMenu.id) ?? null
      : null;

  const activeMenuList =
    floatingMenu?.kind === "list"
      ? lists.find((l) => l._id === floatingMenu.id) ?? null
      : null;

  const renderFloatingMenuPortal = () => {
    if (!floatingMenu || typeof document === "undefined") return null;

    return createPortal(
      <div
        ref={menuPortalRef}
        style={{
          position: "fixed",
          top: floatingMenu.top,
          left: floatingMenu.left,
          transform: floatingMenu.openUp ? "translateY(-100%)" : undefined,
        }}
        className="z-[9999] w-[212px] rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-xl shadow-slate-900/12 text-xs"
      >
        {activeMenuTask && (
          <>
            <button
              type="button"
              onClick={() => {
                setDeadlineTask(activeMenuTask);
                setFloatingMenu(null);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Target className="h-3.5 w-3.5 text-slate-500" /> Edit deadline
            </button>

            <button
              type="button"
              onClick={() => {
                setAddingSubtaskForId(activeMenuTask._id);
                setSubtaskDraft("");
                setFloatingMenu(null);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <CornerDownRight className="h-3.5 w-3.5 text-slate-500" /> Add a subtask
            </button>

            <button
              type="button"
              onClick={() => {
                setAttachTask(activeMenuTask);
                setFloatingMenu(null);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Paperclip className="h-3.5 w-3.5 text-slate-500" /> Add attachment
            </button>

            <button
              type="button"
              onClick={() => {
                setFloatingMenu(null);
                void deleteTask(activeMenuTask);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>

            <div className="my-1.5 h-px bg-slate-100" />

            <div className="max-h-36 overflow-y-auto">
              {lists.map((l) => {
                const inThisList = getTaskListId(activeMenuTask) === l._id;
                return (
                  <button
                    key={l._id}
                    type="button"
                    onClick={() => {
                      void patchTask(activeMenuTask._id, { listId: l._id });
                      setFloatingMenu(null);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <span className="w-3.5 inline-flex justify-center">
                      {inThisList && <Check className="h-3.5 w-3.5 text-blue-600" />}
                    </span>
                    <span className="truncate">{l.name}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setMoveTaskToNewList(activeMenuTask);
                setShowNewListModal(true);
                setFloatingMenu(null);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <ListPlus className="h-3.5 w-3.5 text-slate-500" /> New list
            </button>
          </>
        )}

        {activeMenuList && (() => {
          const sortMode = sortByList[activeMenuList._id] ?? "order";
          const completedCount = tasks.filter(
            (t) => t.completed && getTaskListId(t) === activeMenuList._id
          ).length;

          return (
            <>
              <p className="flex items-center gap-1.5 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <ArrowUpDown className="h-3 w-3" /> Sort by
              </p>
              {(
                [
                  { id: "order", label: "My order" },
                  { id: "date", label: "Date" },
                  { id: "deadline", label: "Deadline" },
                  { id: "starred", label: "Starred first" },
                ] as { id: TaskSortMode; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSortByList((prev) => ({ ...prev, [activeMenuList._id]: s.id }));
                    setFloatingMenu(null);
                  }}
                  className="flex w-full items-center justify-between px-3.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <span>{s.label}</span>
                  {sortMode === s.id && <Check className="h-3.5 w-3.5 text-blue-600" />}
                </button>
              ))}

              <div className="my-1.5 h-px bg-slate-100" />

              <button
                type="button"
                onClick={() => {
                  setRenamingList(activeMenuList);
                  setFloatingMenu(null);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5 text-slate-400" /> Rename list
              </button>

              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    void handleClearCompleted(activeMenuList);
                    setFloatingMenu(null);
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 text-slate-400" /> Delete completed tasks
                </button>
              )}

              {!activeMenuList.isDefault && (
                <button
                  type="button"
                  onClick={() => {
                    void handleDeleteList(activeMenuList);
                    setFloatingMenu(null);
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete list
                </button>
              )}
            </>
          );
        })()}
      </div>,
      document.body
    );
  };

  /* ---------------- Main Layout ---------------- */

  const visibleBoardLists = lists.filter((l) => visibleListIds[l._id] !== false);
  const starredActiveTasks = filteredTasks.filter((t) => t.starred && !t.completed);

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC] overflow-hidden">
      {/* Top Tasks Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-5 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white shadow-2xs">
            <Check className="h-4 w-4 stroke-[2.8]" />
          </div>
          <h1 className="text-base font-semibold text-slate-900">Tasks</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex md:hidden items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Create
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks & subtasks..."
              className="w-44 sm:w-64 rounded-full border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none transition-all"
            />
          </div>
        </div>
      </div>

      {/* Body: Left Rail + Single Full-Height Board Scroll Container */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Navigation Rail */}
        <aside className="hidden md:flex w-56 shrink-0 flex-col gap-4 overflow-y-auto border-r border-slate-200/70 bg-[#F8FAFC] p-4">
          <div>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-semibold text-slate-900 shadow-sm hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4 text-blue-600" />
              <span>Create</span>
            </button>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setNavView("all")}
              className={`flex w-full items-center gap-3 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                navView === "all"
                  ? "bg-[#C2E7FF] text-[#001D35]"
                  : "text-slate-700 hover:bg-slate-200/60"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>All tasks</span>
              <span className="ml-auto text-[11px] opacity-75">
                {tasks.filter((t) => !t.completed).length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setNavView("starred")}
              className={`flex w-full items-center gap-3 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                navView === "starred"
                  ? "bg-[#C2E7FF] text-[#001D35]"
                  : "text-slate-700 hover:bg-slate-200/60"
              }`}
            >
              <Star className="h-4 w-4" />
              <span>Starred</span>
              <span className="ml-auto text-[11px] opacity-75">
                {tasks.filter((t) => t.starred && !t.completed).length}
              </span>
            </button>
          </div>

          <div className="pt-2 space-y-1.5">
            <button
              type="button"
              onClick={() => setListsExpanded((e) => !e)}
              className="flex w-full items-center justify-between px-2 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <span>Lists</span>
              {listsExpanded ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>

            {listsExpanded && (
              <div className="space-y-1">
                {lists.map((list) => {
                  const pendingCount = tasks.filter(
                    (t) => !t.completed && getTaskListId(t) === list._id
                  ).length;
                  const checked = visibleListIds[list._id] !== false;
                  return (
                    <label
                      key={list._id}
                      className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-200/50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setNavView("all");
                            setVisibleListIds((prev) => ({ ...prev, [list._id]: !checked }));
                          }}
                          className="h-3.5 w-3.5 rounded accent-slate-800"
                        />
                        <span className="truncate font-medium">{list.name}</span>
                      </span>
                      {pendingCount > 0 && (
                        <span className="text-[11px] font-medium text-slate-400">
                          {pendingCount}
                        </span>
                      )}
                    </label>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setMoveTaskToNewList(null);
                    setShowNewListModal(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-slate-500" />
                  <span>Create new list</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Single Clean Scroll Canvas (No nested overflow boxes) */}
        <div
          onScroll={() => {
            if (floatingMenu) setFloatingMenu(null);
          }}
          className="flex-1 overflow-auto p-5 sm:p-6"
        >
          {navView === "starred" ? (
            <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
              <div className="mb-3 flex items-center justify-between px-2">
                <h2 className="text-base font-semibold text-slate-900">Starred tasks</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add task
                </button>
              </div>

              {starredActiveTasks.length === 0 ? (
                <div className="py-12 text-center">
                  <Star className="mx-auto mb-2 h-8 w-8 text-slate-200" />
                  <p className="text-sm font-medium text-slate-600">No starred tasks</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Mark important tasks with a star to keep them pinned here.
                  </p>
                </div>
              ) : (
                <div className="space-y-0.5">{starredActiveTasks.map(renderTaskRow)}</div>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-4 w-max min-w-full pb-12">
              {visibleBoardLists.map((list) => {
                const listTasks = filteredTasks.filter((t) => getTaskListId(t) === list._id);
                const sortMode = sortByList[list._id] ?? "order";
                const activeListTasks = sortTasks(
                  listTasks.filter((t) => !t.completed),
                  sortMode
                );
                const completedListTasks = listTasks.filter((t) => t.completed);
                const showCompleted = Boolean(completedOpenByList[list._id]);
                const isMenuOpen = floatingMenu?.kind === "list" && floatingMenu.id === list._id;

                return (
                  <div
                    key={list._id}
                    className="w-[330px] sm:w-[350px] shrink-0 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
                  >
                    {/* List Card Header */}
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <h2 className="truncate text-[15px] font-semibold text-slate-900">
                        {list.name}
                      </h2>

                      <Tooltip label="List options">
                        <button
                          type="button"
                          onClick={(e) => openFloatingMenu(e, "list", list._id)}
                          className={`rounded-full p-1.5 transition-colors cursor-pointer ${
                            isMenuOpen
                              ? "bg-slate-100 text-slate-900"
                              : "text-slate-500 hover:bg-slate-100"
                          }`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </Tooltip>
                    </div>

                    {/* Inline + Add a task */}
                    {inlineAddListId === list._id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleInlineAddSubmit(list._id);
                        }}
                        className="mb-2 rounded-xl border border-blue-200 bg-blue-50/30 p-3 space-y-2"
                      >
                        <input
                          value={inlineTitle}
                          onChange={(e) => setInlineTitle(e.target.value)}
                          placeholder="Title"
                          autoFocus
                          className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                        />
                        <input
                          value={inlineDetails}
                          onChange={(e) => setInlineDetails(e.target.value)}
                          placeholder="Details"
                          className="w-full bg-transparent text-xs text-slate-600 placeholder:text-slate-400 focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInlineDate(toLocalISO(new Date()))}
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium cursor-pointer ${
                                inlineDate === toLocalISO(new Date())
                                  ? "border-blue-500 bg-blue-100 text-blue-700"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              Today
                            </button>
                            <input
                              type="date"
                              value={inlineDate}
                              onChange={(e) => setInlineDate(e.target.value)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
                            />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInlineAddListId(null)}
                              className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/60 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setInlineAddListId(list._id);
                          setInlineTitle("");
                          setInlineDetails("");
                          setInlineDate("");
                        }}
                        className="mb-1.5 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-blue-600 hover:bg-blue-50/70 transition-colors cursor-pointer"
                      >
                        <CirclePlus className="h-4 w-4" />
                        <span>Add a task</span>
                      </button>
                    )}

                    {/* Active Tasks */}
                    <div className="space-y-0.5">{activeListTasks.map(renderTaskRow)}</div>

                    {activeListTasks.length === 0 && completedListTasks.length === 0 && (
                      <p className="py-8 text-center text-xs text-slate-400">
                        No tasks in {list.name} yet.
                      </p>
                    )}

                    {/* Collapsible Completed Accordion */}
                    {completedListTasks.length > 0 && (
                      <div className="mt-3 border-t border-slate-100 pt-2">
                        <button
                          type="button"
                          onClick={() =>
                            setCompletedOpenByList((prev) => ({
                              ...prev,
                              [list._id]: !showCompleted,
                            }))
                          }
                          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-50 cursor-pointer"
                        >
                          <span>Completed ({completedListTasks.length})</span>
                          {showCompleted ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>

                        {showCompleted && (
                          <div className="mt-1 space-y-0.5">
                            {completedListTasks.map(renderTaskRow)}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Quick Add New List Column Card */}
              <button
                type="button"
                onClick={() => {
                  setMoveTaskToNewList(null);
                  setShowNewListModal(true);
                }}
                className="flex h-12 w-[220px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/70 text-xs font-semibold text-slate-500 hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-700 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Create new list
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Portal Menu (rendered on document.body so it never clips) */}
      {renderFloatingMenuPortal()}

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
      <CreateTaskModal
        open={showCreateModal}
        lists={lists}
        defaultListId={defaultList?._id || ""}
        onCreate={async (payload) => {
          await createTask(payload);
        }}
        onClose={() => setShowCreateModal(false)}
      />

      <ListNameModal
        open={showNewListModal}
        title="Create new list"
        submitLabel="Create"
        onSubmit={handleCreateList}
        onClose={() => {
          setShowNewListModal(false);
          setMoveTaskToNewList(null);
        }}
      />

      <ListNameModal
        open={Boolean(renamingList)}
        title="Rename list"
        initialValue={renamingList?.name || ""}
        submitLabel="Save"
        onSubmit={async (name) => {
          if (renamingList) await handleRenameList(renamingList._id, name);
        }}
        onClose={() => setRenamingList(null)}
      />

      <DeadlineModal
        task={deadlineTask}
        onSave={async (taskId, deadline) => {
          await patchTask(taskId, { deadline });
        }}
        onClose={() => setDeadlineTask(null)}
      />

      <AttachmentModal
        task={attachTask}
        docs={docs}
        sheets={sheets}
        onAttach={async (task, attachment) => {
          await patchTask(task._id, {
            attachments: [...(task.attachments ?? []), attachment],
          });
        }}
        onClose={() => setAttachTask(null)}
      />
    </div>
  );
}
