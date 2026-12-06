import { CalendarCategory, EventRecord } from "@/types/workspace";

export const CATEGORY_STYLES: Record<
  CalendarCategory,
  {
    dot: string;
    pillBg: string;
    pillText: string;
    pillBorder: string;
    blockBg: string;
    blockAccent: string;
  }
> = {
  Work: {
    dot: "bg-blue-600",
    pillBg: "bg-blue-50",
    pillText: "text-blue-800",
    pillBorder: "border-blue-200/80",
    blockBg: "bg-blue-50/95 hover:bg-blue-100/80",
    blockAccent: "border-l-blue-600",
  },
  Meeting: {
    dot: "bg-emerald-600",
    pillBg: "bg-emerald-50",
    pillText: "text-emerald-800",
    pillBorder: "border-emerald-200/80",
    blockBg: "bg-emerald-50/95 hover:bg-emerald-100/80",
    blockAccent: "border-l-emerald-600",
  },
  Personal: {
    dot: "bg-amber-500",
    pillBg: "bg-amber-50",
    pillText: "text-amber-800",
    pillBorder: "border-amber-200/80",
    blockBg: "bg-amber-50/95 hover:bg-amber-100/80",
    blockAccent: "border-l-amber-500",
  },
  Holiday: {
    dot: "bg-indigo-600",
    pillBg: "bg-indigo-50",
    pillText: "text-indigo-800",
    pillBorder: "border-indigo-200/80",
    blockBg: "bg-indigo-50/95 hover:bg-indigo-100/80",
    blockAccent: "border-l-indigo-600",
  },
};

export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function fromLocalISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, delta: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + delta);
  return next;
}

export function startOfWeek(date: Date, weekStartsOn: 0 | 1 = 0): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (d.getDay() - weekStartsOn + 7) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

export function parseTimeToMinutes(timeStr?: string, fallbackTime?: string): number {
  const raw = (timeStr || fallbackTime || "09:00").trim();

  // Handle 24h "HH:MM"
  const m24 = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return Math.min(23, Number(m24[1])) * 60 + Math.min(59, Number(m24[2]));
  }

  // Handle 12h "10:30 AM" / "2:00 PM"
  const m12 = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const min = Number(m12[2] || 0);
    const mer = m12[3].toUpperCase();
    if (mer === "PM" && h < 12) h += 12;
    if (mer === "AM" && h === 12) h = 0;
    return h * 60 + min;
  }

  return 9 * 60;
}

export function minutesToHHMM(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatHourLabel(hour: number, use24h: boolean): string {
  if (use24h) return `${String(hour).padStart(2, "0")}:00`;
  if (hour === 0) return "12 AM";
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return "12 PM";
  return `${hour - 12} PM`;
}

export function formatDisplayTime(hhmm: string, use24h: boolean): string {
  const mins = parseTimeToMinutes(hhmm);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (use24h) return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export interface ExpandedEvent extends EventRecord {
  occurrenceDate: string;
  startMins: number;
  endMins: number;
}

/** Expands single & recurring events across a visible [rangeStart, rangeEnd] date window. */
export function expandEventsForRange(
  events: EventRecord[],
  rangeStartISO: string,
  rangeEndISO: string
): ExpandedEvent[] {
  const result: ExpandedEvent[] = [];
  const startDate = fromLocalISO(rangeStartISO);
  const endDate = fromLocalISO(rangeEndISO);

  for (const ev of events) {
    if (!ev.date) continue;
    const baseDate = fromLocalISO(ev.date);
    const startMins = parseTimeToMinutes(ev.startTime, ev.time);
    const rawEndMins = ev.endTime ? parseTimeToMinutes(ev.endTime) : startMins + 60;
    const endMins = Math.max(startMins + 30, rawEndMins);
    const rec = ev.recurrence ?? "none";

    if (rec === "none") {
      if (ev.date >= rangeStartISO && ev.date <= rangeEndISO) {
        result.push({ ...ev, occurrenceDate: ev.date, startMins, endMins });
      }
      continue;
    }

    // Walk dates inside the visible range and match recurrence rule
    for (
      let cursor = new Date(Math.max(startDate.getTime(), baseDate.getTime()));
      cursor <= endDate;
      cursor = addDays(cursor, 1)
    ) {
      let matches = false;
      if (rec === "daily") {
        matches = true;
      } else if (rec === "weekly") {
        matches = cursor.getDay() === baseDate.getDay();
      } else if (rec === "monthly") {
        matches = cursor.getDate() === baseDate.getDate();
      }

      if (matches) {
        result.push({
          ...ev,
          occurrenceDate: toLocalISO(cursor),
          startMins,
          endMins,
        });
      }
    }
  }

  return result;
}

export interface PositionedEvent extends ExpandedEvent {
  colIndex: number;
  colCount: number;
}

/** Places overlapping timed events side-by-side cleanly in Week / Day views. */
export function layoutOverlappingEvents(dayEvents: ExpandedEvent[]): PositionedEvent[] {
  const sorted = [...dayEvents].sort(
    (a, b) => a.startMins - b.startMins || b.endMins - a.endMins
  );

  const positioned: PositionedEvent[] = [];
  let cluster: ExpandedEvent[] = [];
  let clusterMaxEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const cols: ExpandedEvent[][] = [];

    for (const ev of cluster) {
      let placed = false;
      for (const col of cols) {
        if (col[col.length - 1].endMins <= ev.startMins) {
          col.push(ev);
          placed = true;
          break;
        }
      }
      if (!placed) cols.push([ev]);
    }

    const totalCols = cols.length;
    cols.forEach((col, cIdx) => {
      col.forEach((ev) => {
        positioned.push({ ...ev, colIndex: cIdx, colCount: totalCols });
      });
    });

    cluster = [];
    clusterMaxEnd = -1;
  };

  for (const ev of sorted) {
    if (cluster.length > 0 && ev.startMins >= clusterMaxEnd) {
      flushCluster();
    }
    cluster.push(ev);
    clusterMaxEnd = Math.max(clusterMaxEnd, ev.endMins);
  }
  flushCluster();

  return positioned;
}

/** Downloads a universal .ics calendar file for Apple/Google/Outlook Calendar. */
export function downloadEventIcs(ev: EventRecord) {
  const datePart = ev.date.replace(/-/g, "");
  const startM = parseTimeToMinutes(ev.startTime, ev.time);
  const endM = ev.endTime ? parseTimeToMinutes(ev.endTime) : startM + 60;
  const fmt = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Worksuite//Calendar//EN",
    "BEGIN:VEVENT",
    `UID:${ev._id}@worksuite`,
    `SUMMARY:${ev.title}`,
    ev.allDay
      ? `DTSTART;VALUE=DATE:${datePart}`
      : `DTSTART:${datePart}T${fmt(startM)}`,
    ev.allDay
      ? `DTEND;VALUE=DATE:${datePart}`
      : `DTEND:${datePart}T${fmt(endM)}`,
    ev.location ? `LOCATION:${ev.location}` : "",
    ev.notes ? `DESCRIPTION:${ev.notes.replace(/\n/g, "\\n")}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");

  const blob = new Blob([lines], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ev.title.replace(/[^a-zA-Z0-9-_ ]/g, "").trim() || "event"}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
