import { TaskRecord } from "@/types/workspace";

export type TaskSortMode = "order" | "date" | "deadline" | "starred";

export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function normalizeDateISO(raw?: string): string {
  if (!raw) return "";
  const clean = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;

  const today = new Date();
  if (clean.toLowerCase() === "today") return toLocalISO(today);
  if (clean.toLowerCase() === "tomorrow") {
    const t = new Date(today);
    t.setDate(t.getDate() + 1);
    return toLocalISO(t);
  }
  return "";
}

export function formatRelativeDateChip(
  rawDate?: string,
  prefix = ""
): { label: string; isOverdue: boolean; isToday: boolean } | null {
  const iso = normalizeDateISO(rawDate);
  if (!iso) {
    if (rawDate?.trim()) {
      return {
        label: prefix ? `${prefix} ${rawDate.trim()}` : rawDate.trim(),
        isOverdue: false,
        isToday: false,
      };
    }
    return null;
  }

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = iso.split("-").map(Number);
  const targetMidnight = new Date(y, m - 1, d);
  const diffDays = Math.round(
    (targetMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24)
  );

  let text = "";
  if (diffDays === 0) text = "Today";
  else if (diffDays === 1) text = "Tomorrow";
  else if (diffDays === -1) text = "Yesterday";
  else if (diffDays < -1) {
    const abs = Math.abs(diffDays);
    if (abs < 7) text = `${abs} days ago`;
    else {
      const wks = Math.floor(abs / 7);
      text = `${wks} week${wks > 1 ? "s" : ""} ago`;
    }
  } else {
    text = targetMidnight.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      ...(y !== now.getFullYear() ? { year: "numeric" } : {}),
    });
  }

  return {
    label: prefix ? `${prefix} ${text}` : text,
    isOverdue: diffDays < 0,
    isToday: diffDays === 0,
  };
}

export function getNextRecurrenceDate(
  isoDate: string,
  recurrence: "daily" | "weekly" | "monthly"
): string {
  const baseISO = normalizeDateISO(isoDate) || toLocalISO(new Date());
  const [y, m, d] = baseISO.split("-").map(Number);
  const next = new Date(y, m - 1, d);
  if (recurrence === "daily") next.setDate(next.getDate() + 1);
  else if (recurrence === "weekly") next.setDate(next.getDate() + 7);
  else if (recurrence === "monthly") next.setMonth(next.getMonth() + 1);
  return toLocalISO(next);
}

export function sortTasks(tasks: TaskRecord[], mode: TaskSortMode): TaskRecord[] {
  return [...tasks].sort((a, b) => {
    if (mode === "starred") {
      return Number(Boolean(b.starred)) - Number(Boolean(a.starred));
    }
    if (mode === "date") {
      const da = normalizeDateISO(a.dueDate) || "9999-12-31";
      const db = normalizeDateISO(b.dueDate) || "9999-12-31";
      return da.localeCompare(db);
    }
    if (mode === "deadline") {
      const da = normalizeDateISO(a.deadline) || "9999-12-31";
      const db = normalizeDateISO(b.deadline) || "9999-12-31";
      return da.localeCompare(db);
    }
    return (a.order ?? 0) - (b.order ?? 0);
  });
}
