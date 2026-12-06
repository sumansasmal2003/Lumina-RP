"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Check,
  LineChart,
  MessageSquare,
  PieChart,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  evaluateCellById,
  makeCellId,
  parseCellId,
} from "@/components/workspace/sheets/formulaEngine";
import { SheetChart, SheetComment } from "@/types/workspace";

const CHART_COLORS = [
  "#2563EB",
  "#059669",
  "#7C3AED",
  "#EA580C",
  "#0284C7",
  "#DB2777",
  "#D97706",
  "#0D9488",
];

function extractSeriesFromRange(range: string, cells: Record<string, string>) {
  const m = range.toUpperCase().match(/^([A-Z]+\d+):([A-Z]+\d+)$/);
  if (!m) return [];
  const s = parseCellId(m[1]);
  const e = parseCellId(m[2]);
  if (!s || !e) return [];

  const minC = Math.min(s.col, e.col);
  const maxC = Math.max(s.col, e.col);
  const minR = Math.min(s.row, e.row);
  const maxR = Math.max(s.row, e.row);

  const items: { label: string; value: number }[] = [];
  for (let r = minR; r <= maxR; r++) {
    if (maxC > minC) {
      const label = evaluateCellById(makeCellId(minC, r), cells) || `Row ${r}`;
      const rawVal = evaluateCellById(makeCellId(minC + 1, r), cells);
      const val = Number(rawVal);
      if (rawVal !== "" && !Number.isNaN(val)) {
        items.push({ label, value: val });
      }
    } else {
      const rawVal = evaluateCellById(makeCellId(minC, r), cells);
      const val = Number(rawVal);
      if (rawVal !== "" && !Number.isNaN(val)) {
        items.push({ label: makeCellId(minC, r), value: val });
      }
    }
  }
  return items;
}

function SvgChartCard({
  chart,
  cells,
  onUpdate,
  onDelete,
}: {
  chart: SheetChart;
  cells: Record<string, string>;
  onUpdate: (patch: Partial<SheetChart>) => void;
  onDelete: () => void;
}) {
  const data = extractSeriesFromRange(chart.range, cells);
  const maxVal = Math.max(...data.map((d) => Math.abs(d.value)), 1);

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-3 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <input
          value={chart.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          className="min-w-0 flex-1 rounded px-1 py-0.5 text-xs font-semibold text-slate-900 hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
        />
        <button
          type="button"
          onClick={onDelete}
          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Type Switcher + Range */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {(
            [
              { id: "bar", icon: BarChart3, label: "Bar" },
              { id: "line", icon: LineChart, label: "Line" },
              { id: "pie", icon: PieChart, label: "Pie" },
            ] as const
          ).map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              title={label}
              onClick={() => onUpdate({ type: id })}
              className={`rounded-md p-1 transition-colors cursor-pointer ${
                chart.type === id
                  ? "bg-white text-blue-600 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>

        <input
          value={chart.range}
          onChange={(e) => onUpdate({ range: e.target.value.toUpperCase() })}
          placeholder="A1:B6"
          className="w-24 rounded-md border border-slate-200 px-2 py-1 text-center font-mono text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Chart Canvas */}
      {data.length === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-lg bg-slate-50 px-4 text-center text-[11px] text-slate-400">
          Select a range with labels in column 1 and numbers in column 2 (e.g. A1:B6).
        </div>
      ) : chart.type === "bar" ? (
        <svg viewBox="0 0 280 150" className="w-full h-40">
          {data.map((d, idx) => {
            const slotW = 256 / data.length;
            const barW = Math.max(12, slotW - 10);
            const h = Math.max(4, (Math.abs(d.value) / maxVal) * 102);
            const x = 14 + idx * slotW + (slotW - barW) / 2;
            const y = 120 - h;
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={4}
                  fill={CHART_COLORS[idx % CHART_COLORS.length]}
                />
                <text
                  x={x + barW / 2}
                  y={y - 4}
                  textAnchor="middle"
                  fontSize="8"
                  fill="#475569"
                >
                  {d.value}
                </text>
                <text
                  x={x + barW / 2}
                  y={136}
                  textAnchor="middle"
                  fontSize="8"
                  fill="#64748B"
                >
                  {d.label.slice(0, 8)}
                </text>
              </g>
            );
          })}
        </svg>
      ) : chart.type === "line" ? (
        <svg viewBox="0 0 280 150" className="w-full h-40">
          <line x1="16" y1="120" x2="268" y2="120" stroke="#E2E8F0" strokeWidth="1" />
          <polyline
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinejoin="round"
            points={data
              .map((d, idx) => {
                const x =
                  data.length === 1 ? 140 : 24 + (idx / (data.length - 1)) * 232;
                const y = 116 - (Math.abs(d.value) / maxVal) * 94;
                return `${x},${y}`;
              })
              .join(" ")}
          />
          {data.map((d, idx) => {
            const x =
              data.length === 1 ? 140 : 24 + (idx / (data.length - 1)) * 232;
            const y = 116 - (Math.abs(d.value) / maxVal) * 94;
            return (
              <g key={idx}>
                <circle cx={x} cy={y} r={3.5} fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.5" />
                <text x={x} y={136} textAnchor="middle" fontSize="8" fill="#64748B">
                  {d.label.slice(0, 8)}
                </text>
              </g>
            );
          })}
        </svg>
      ) : (
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 120 120" className="h-32 w-32 shrink-0">
            {(() => {
              const total = data.reduce((s, d) => s + Math.abs(d.value), 0) || 1;
              let accAngle = -Math.PI / 2;
              return data.map((d, idx) => {
                const slice = (Math.abs(d.value) / total) * Math.PI * 2;
                const x1 = 60 + 50 * Math.cos(accAngle);
                const y1 = 60 + 50 * Math.sin(accAngle);
                accAngle += slice;
                const x2 = 60 + 50 * Math.cos(accAngle);
                const y2 = 60 + 50 * Math.sin(accAngle);
                const largeArc = slice > Math.PI ? 1 : 0;
                const path =
                  data.length === 1
                    ? "M 60 10 A 50 50 0 1 1 59.9 10 Z"
                    : `M 60 60 L ${x1} ${y1} A 50 50 0 ${largeArc} 1 ${x2} ${y2} Z`;
                return (
                  <path
                    key={idx}
                    d={path}
                    fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    stroke="#FFFFFF"
                    strokeWidth="1"
                  />
                );
              });
            })()}
          </svg>
          <div className="flex-1 space-y-1 overflow-hidden">
            {data.slice(0, 6).map((d, idx) => (
              <div key={idx} className="flex items-center gap-1.5 text-[11px] text-slate-600">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-xs"
                  style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                />
                <span className="truncate flex-1">{d.label}</span>
                <span className="font-semibold text-slate-800">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Charts Side Drawer ---------------- */

export function SheetsChartsDrawer({
  charts,
  cells,
  selectedRange,
  onAddChart,
  onUpdateChart,
  onDeleteChart,
  onClose,
}: {
  charts: SheetChart[];
  cells: Record<string, string>;
  selectedRange: string;
  onAddChart: (range: string) => void;
  onUpdateChart: (id: string, patch: Partial<SheetChart>) => void;
  onDeleteChart: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <aside className="print:hidden flex w-84 shrink-0 flex-col border-l border-slate-200/80 bg-[#F8FAFC]">
      <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-4 py-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <BarChart3 className="h-4 w-4 text-emerald-600" /> Charts ({charts.length})
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-slate-200/70 bg-white p-3">
        <button
          type="button"
          onClick={() => onAddChart(selectedRange)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Add Chart from {selectedRange}
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {charts.length === 0 ? (
          <p className="pt-8 text-center text-xs text-slate-400">
            Highlight a 2-column data range (e.g. A1:B6) and click Add Chart above.
          </p>
        ) : (
          charts.map((chart) => (
            <SvgChartCard
              key={chart.id}
              chart={chart}
              cells={cells}
              onUpdate={(patch) => onUpdateChart(chart.id, patch)}
              onDelete={() => onDeleteChart(chart.id)}
            />
          ))
        )}
      </div>
    </aside>
  );
}

/* ---------------- Cell Comments Side Drawer ---------------- */

export function SheetsCommentsDrawer({
  comments,
  activeCellId,
  onAddComment,
  onToggleResolve,
  onDeleteComment,
  onJumpCell,
  onClose,
}: {
  comments: SheetComment[];
  activeCellId: string;
  onAddComment: (cellId: string, text: string) => void;
  onToggleResolve: (id: string) => void;
  onDeleteComment: (id: string) => void;
  onJumpCell: (cellId: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAddComment(activeCellId, draft.trim());
    setDraft("");
  };

  return (
    <aside className="print:hidden flex w-80 shrink-0 flex-col border-l border-slate-200/80 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <MessageSquare className="h-4 w-4 text-emerald-600" /> Comments ({comments.length})
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="border-b border-slate-100 p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
            Cell {activeCellId}
          </span>
        </div>
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Add a comment to ${activeCellId}...`}
          className="w-full resize-none rounded-lg border border-slate-200 p-2 text-xs focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          className="w-full rounded-lg bg-slate-900 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
        >
          Comment
        </button>
      </form>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {comments.length === 0 ? (
          <p className="pt-8 text-center text-xs text-slate-400">No cell comments yet.</p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className={`rounded-xl border p-3 space-y-1.5 ${
                c.resolved
                  ? "border-slate-100 bg-slate-50/70 opacity-65"
                  : "border-slate-200/80 bg-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onJumpCell(c.cellId)}
                  className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  {c.cellId}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleResolve(c.id)}
                    title={c.resolved ? "Reopen" : "Resolve"}
                    className="rounded p-1 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteComment(c.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-700">{c.text}</p>
              <p className="text-[10px] text-slate-400">
                {c.author} • {new Date(c.createdAt).toLocaleDateString()}
              </p>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
