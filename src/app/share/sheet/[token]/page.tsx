"use client";

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Download,
  ExternalLink,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  Sheet as SheetIcon,
} from "lucide-react";
import {
  colIndexToLetter,
  evaluateCellById,
  formatCellValue,
  makeCellId,
  parseCellId,
} from "@/components/workspace/sheets/formulaEngine";
import { getSheetTheme } from "@/components/workspace/sheets/sheetDesigns";
import {
  MergedRegion,
  ShareRole,
  SheetRecord,
  SheetTab,
} from "@/types/workspace";

function normalizeTabs(sheet: SheetRecord): SheetTab[] {
  if (sheet.tabs && sheet.tabs.length > 0) {
    return sheet.tabs.map((t, idx) => ({
      id: t.id || `sheet-${idx + 1}`,
      name: t.name || `Sheet${idx + 1}`,
      cells: t.cells ?? {},
      styles: t.styles ?? {},
      colWidths: t.colWidths ?? {},
      merges: Array.isArray(t.merges) ? t.merges : [],
      charts: Array.isArray(t.charts) ? t.charts : [],
      filterEnabled: Boolean(t.filterEnabled),
      columnFilters: t.columnFilters ?? {},
      rowCount: t.rowCount ?? 40,
      colCount: t.colCount ?? 16,
      freezeHeader: t.freezeHeader ?? true,
      themeId: t.themeId ?? "classic",
      bandedRows: t.bandedRows ?? false,
      showGridlines: t.showGridlines ?? true,
      highlightTotalRow: t.highlightTotalRow ?? false,
    }));
  }

  return [
    {
      id: "sheet-1",
      name: "Sheet1",
      cells: sheet.cells ?? {},
      styles: {},
      colWidths: {},
      merges: [],
      charts: [],
      filterEnabled: false,
      columnFilters: {},
      rowCount: 40,
      colCount: 16,
      freezeHeader: true,
      themeId: "classic",
      bandedRows: false,
      showGridlines: true,
      highlightTotalRow: false,
    },
  ];
}

export default function SharedSheetPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [sheet, setSheet] = useState<SheetRecord | null>(null);
  const [tabs, setTabs] = useState<SheetTab[]>([]);
  const [activeTabId, setActiveTabId] = useState("");
  const [role, setRole] = useState<ShareRole>("viewer");

  const [restricted, setRestricted] = useState(false);
  const [restrictedTitle, setRestrictedTitle] = useState("");
  const [emailCheck, setEmailCheck] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<"Saved" | "Saving...">("Saved");

  const [selectedCell, setSelectedCell] = useState({ col: 0, row: 1 });
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [commentText, setCommentText] = useState("");
  const [showComments, setShowComments] = useState(false);

  const cellInputRef = useRef<HTMLInputElement>(null);

  const fetchShared = useCallback(
    async (email?: string) => {
      setLoading(true);
      setError("");
      try {
        const qs = email ? `?email=${encodeURIComponent(email)}` : "";
        const res = await fetch(`/api/share/sheet/${token}${qs}`);
        const data = await res.json();
        if (res.status === 403 && data.restricted) {
          setRestricted(true);
          setRestrictedTitle(data.title || "Private Spreadsheet");
          setSheet(null);
        } else if (!res.ok) {
          setError(data.error || "Spreadsheet link not found");
        } else {
          setRestricted(false);
          setSheet(data.sheet);
          const nextTabs = normalizeTabs(data.sheet);
          setTabs(nextTabs);
          setActiveTabId(nextTabs[0].id);
          setRole(data.role);
          if (email) setVerifiedEmail(email);
        }
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    void fetchShared();
  }, [fetchShared]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null,
    [tabs, activeTabId]
  );

  const activeTheme = useMemo(
    () => getSheetTheme(activeTab?.themeId),
    [activeTab?.themeId]
  );

  const activeCellId = makeCellId(selectedCell.col, selectedCell.row);

  const persistTabs = useCallback(
    async (nextTabs: SheetTab[]) => {
      if (role !== "editor") return;
      setSaving("Saving...");
      try {
        await fetch(`/api/share/sheet/${token}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: verifiedEmail || undefined,
            tabs: nextTabs,
            cells: nextTabs[0]?.cells ?? {},
          }),
        });
      } finally {
        setSaving("Saved");
      }
    },
    [role, token, verifiedEmail]
  );

  const commitCellEdit = useCallback(
    (cellId: string, value: string) => {
      if (role !== "editor" || !activeTab) {
        setEditingCell(null);
        return;
      }
      const nextTabs = tabs.map((tab) => {
        if (tab.id !== activeTab.id) return tab;
        const nextCells = { ...(tab.cells ?? {}) };
        if (value === "") delete nextCells[cellId];
        else nextCells[cellId] = value;
        return { ...tab, cells: nextCells };
      });
      setTabs(nextTabs);
      setEditingCell(null);
      void persistTabs(nextTabs);
    },
    [role, activeTab, tabs, persistTabs]
  );

  const startEdit = (cellId: string) => {
    if (role !== "editor" || !activeTab) return;
    setEditingCell(cellId);
    setEditDraft(activeTab.cells?.[cellId] ?? "");
    setTimeout(() => cellInputRef.current?.focus(), 0);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !sheet) return;
    const newComment = {
      id: crypto.randomUUID(),
      cellId: activeCellId,
      author: verifiedEmail || "Shared Guest",
      text: commentText.trim(),
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    const res = await fetch(`/api/share/sheet/${token}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: verifiedEmail || undefined, newComment }),
    });
    if (res.ok) {
      const data = await res.json();
      setSheet(data.sheet);
      setCommentText("");
    }
  };

  const handleExportXlsx = () => {
    if (!sheet) return;
    const wb = XLSX.utils.book_new();
    tabs.forEach((tab) => {
      const cells = tab.cells ?? {};
      const matrix: (string | number)[][] = [];
      let lastR = 1;
      let lastC = 1;
      Object.keys(cells).forEach((id) => {
        const p = parseCellId(id);
        if (p) {
          if (p.row > lastR) lastR = p.row;
          if (p.col + 1 > lastC) lastC = p.col + 1;
        }
      });
      for (let r = 1; r <= lastR; r++) {
        const row: (string | number)[] = [];
        for (let c = 0; c < lastC; c++) {
          const val = evaluateCellById(makeCellId(c, r), cells);
          const num = Number(val);
          row.push(val !== "" && !Number.isNaN(num) ? num : val);
        }
        matrix.push(row);
      }
      const ws = XLSX.utils.aoa_to_sheet(matrix);
      XLSX.utils.book_append_sheet(wb, ws, tab.name.slice(0, 31));
    });
    XLSX.writeFile(wb, `${sheet.title || "workbook"}.xlsx`);
  };

  const lastPopulatedRow = useMemo(() => {
    let maxR = 0;
    Object.entries(activeTab?.cells ?? {}).forEach(([id, val]) => {
      if (!val) return;
      const p = parseCellId(id);
      if (p && p.row > maxR) maxR = p.row;
    });
    return maxR >= 3 ? maxR : -1;
  }, [activeTab?.cells]);

  const merges = activeTab?.merges ?? [];
  const getMergeForCell = (
    col: number,
    row: number
  ): { origin: MergedRegion; isOrigin: boolean } | null => {
    for (const m of merges) {
      if (col >= m.startCol && col <= m.endCol && row >= m.startRow && row <= m.endRow) {
        return { origin: m, isOrigin: col === m.startCol && row === m.startRow };
      }
    }
    return null;
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center gap-2 bg-[#F8FAFC] text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" /> Opening shared spreadsheet...
      </div>
    );
  }

  if (restricted) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC] p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-900">Access Restricted</h1>
            <p className="mt-1 text-xs text-slate-500">
              &ldquo;{restrictedTitle}&rdquo; is private. Enter your invited email address to open.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchShared(emailCheck);
            }}
            className="space-y-2.5"
          >
            <input
              type="email"
              required
              value={emailCheck}
              onChange={(e) => setEmailCheck(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              Verify Email & Open
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (error || !sheet || !activeTab) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        {error || "Spreadsheet unavailable."}
      </div>
    );
  }

  const gridBorderColor =
    activeTab.showGridlines === false ? "transparent" : activeTheme.gridColor;
  const formulaBarVal =
    editingCell === activeCellId ? editDraft : activeTab.cells?.[activeCellId] ?? "";

  return (
    <div className="flex h-screen flex-col bg-white overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <SheetIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-900">{sheet.title}</h1>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span className="capitalize rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                {role} access
              </span>
              {role === "editor" && <span>• {saving}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(role === "commenter" || role === "editor") && (
            <button
              type="button"
              onClick={() => setShowComments((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                showComments
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Comments ({sheet.comments?.length ?? 0})
            </button>
          )}
          <button
            type="button"
            onClick={handleExportXlsx}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Download .xlsx
          </button>
        </div>
      </header>

      {/* Formula Bar */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 bg-[#F8FAFC] px-4 py-1.5">
        <div className="flex h-7 min-w-[60px] items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700">
          {activeCellId}
        </div>
        <div className="flex flex-1 items-center rounded-md border border-slate-200 bg-white px-2.5">
          <span className="mr-2 select-none font-serif text-xs font-semibold italic text-slate-400">
            fx
          </span>
          <input
            readOnly={role !== "editor"}
            value={formulaBarVal}
            onFocus={() => {
              if (role === "editor" && editingCell !== activeCellId) {
                setEditingCell(activeCellId);
                setEditDraft(activeTab.cells?.[activeCellId] ?? "");
              }
            }}
            onChange={(e) => setEditDraft(e.target.value)}
            onBlur={() => {
              if (editingCell === activeCellId) commitCellEdit(activeCellId, editDraft);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitCellEdit(activeCellId, editDraft);
              if (e.key === "Escape") setEditingCell(null);
            }}
            className="h-7 w-full text-xs text-slate-800 focus:outline-none read-only:text-slate-600"
          />
        </div>
      </div>

      {/* Main Grid + Optional Comments Drawer */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 overflow-auto bg-white select-none">
          <table className="border-collapse table-fixed">
            <thead className="sticky top-0 z-20">
              <tr>
                <th className="sticky left-0 z-30 h-8 w-12 border-b border-r border-slate-200 bg-slate-100 text-[11px] font-medium text-slate-400" />
                {Array.from({ length: activeTab.colCount }, (_, cIdx) => {
                  const colLetter = colIndexToLetter(cIdx);
                  const width = activeTab.colWidths?.[colLetter] ?? 120;
                  return (
                    <th
                      key={colLetter}
                      style={{ width, minWidth: width }}
                      className={`h-8 border-b border-r border-slate-200 text-xs font-semibold ${
                        selectedCell.col === cIdx
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-50 text-slate-600"
                      }`}
                    >
                      {colLetter}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: activeTab.rowCount }, (_, rIdx) => {
                const rowNum = rIdx + 1;
                const isHeaderRow = rowNum === 1;
                const isFrozenRow = activeTab.freezeHeader && isHeaderRow;
                const isTotalRow =
                  Boolean(activeTab.highlightTotalRow) && rowNum === lastPopulatedRow;

                return (
                  <tr key={rowNum} className={isFrozenRow ? "sticky top-8 z-10" : ""}>
                    <td
                      className={`sticky left-0 z-10 h-8 w-12 border-b border-r border-slate-200 text-center text-[11px] font-medium ${
                        selectedCell.row === rowNum
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-50 text-slate-400"
                      }`}
                    >
                      {rowNum}
                    </td>

                    {Array.from({ length: activeTab.colCount }, (_, cIdx) => {
                      const mergeInfo = getMergeForCell(cIdx, rowNum);
                      if (mergeInfo && !mergeInfo.isOrigin) return null;

                      const colSpan = mergeInfo
                        ? mergeInfo.origin.endCol - mergeInfo.origin.startCol + 1
                        : 1;
                      const rowSpan = mergeInfo
                        ? mergeInfo.origin.endRow - mergeInfo.origin.startRow + 1
                        : 1;

                      const cellId = makeCellId(cIdx, rowNum);
                      const isPrimary =
                        selectedCell.col === cIdx && selectedCell.row === rowNum;
                      const isEditing = editingCell === cellId;
                      const style = activeTab.styles?.[cellId] ?? {};
                      const evaluated = evaluateCellById(cellId, activeTab.cells ?? {});
                      const displayVal = formatCellValue(evaluated, style.format, style.decimals);
                      const isNumeric = evaluated !== "" && !Number.isNaN(Number(evaluated));
                      const textAlign = style.align ?? (isNumeric ? "right" : "left");

                      const themeBg = isHeaderRow
                        ? activeTheme.headerBg
                        : isTotalRow
                        ? activeTheme.totalBg
                        : activeTab.bandedRows && rowNum % 2 === 1
                        ? activeTheme.bandOddBg
                        : activeTheme.bandEvenBg;

                      const cellBg = style.bgColor || themeBg;
                      const cellColor = evaluated.startsWith("#")
                        ? "#DC2626"
                        : style.link
                        ? "#2563EB"
                        : style.color ||
                          (isHeaderRow
                            ? activeTheme.headerText
                            : isTotalRow
                            ? activeTheme.totalText
                            : "#1E293B");

                      return (
                        <td
                          key={cellId}
                          colSpan={colSpan}
                          rowSpan={rowSpan}
                          onClick={() => {
                            if (editingCell && editingCell !== cellId) {
                              commitCellEdit(editingCell, editDraft);
                            }
                            setSelectedCell({ col: cIdx, row: rowNum });
                          }}
                          onDoubleClick={() => startEdit(cellId)}
                          style={{
                            backgroundColor: cellBg,
                            verticalAlign: style.vAlign ?? "middle",
                            borderTop: style.borderTop || `1px solid ${gridBorderColor}`,
                            borderBottom:
                              style.borderBottom ||
                              (isHeaderRow
                                ? `2px solid ${activeTheme.headerBorder}`
                                : `1px solid ${gridBorderColor}`),
                            borderLeft: style.borderLeft || `1px solid ${gridBorderColor}`,
                            borderRight: style.borderRight || `1px solid ${gridBorderColor}`,
                          }}
                          className={`relative h-8 p-0 ${
                            isPrimary ? "ring-2 ring-inset ring-emerald-600 z-[5]" : ""
                          }`}
                        >
                          {isEditing ? (
                            <input
                              ref={cellInputRef}
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              onBlur={() => commitCellEdit(cellId, editDraft)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  commitCellEdit(cellId, editDraft);
                                  setSelectedCell({
                                    col: cIdx,
                                    row: Math.min(activeTab.rowCount, rowNum + 1),
                                  });
                                } else if (e.key === "Escape") {
                                  setEditingCell(null);
                                }
                              }}
                              className="h-full w-full bg-white px-2 text-xs text-slate-900 focus:outline-none"
                            />
                          ) : (
                            <div
                              style={{
                                color: cellColor,
                                fontFamily: style.fontFamily,
                                fontWeight: style.bold || isHeaderRow || isTotalRow ? 600 : 400,
                                fontStyle: style.italic ? "italic" : "normal",
                                textDecoration: [
                                  style.underline || style.link ? "underline" : "",
                                  style.strike ? "line-through" : "",
                                ]
                                  .filter(Boolean)
                                  .join(" "),
                                fontSize: `${style.fontSize ?? 13}px`,
                                textAlign,
                                transform: style.rotation
                                  ? `rotate(${style.rotation}deg)`
                                  : undefined,
                              }}
                              className={`px-2 py-1 leading-5 ${
                                style.wrapMode === "wrap" || style.wrap
                                  ? "whitespace-normal break-words"
                                  : "truncate whitespace-nowrap"
                              }`}
                            >
                              {style.link ? (
                                <a
                                  href={style.link}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 hover:opacity-80"
                                >
                                  <span>{displayVal || style.link}</span>
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                </a>
                              ) : (
                                displayVal
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Comments Drawer */}
        {showComments && (role === "commenter" || role === "editor") && (
          <aside className="flex w-80 shrink-0 flex-col border-l border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-800">
              Cell Comments
            </div>
            <form onSubmit={handleAddComment} className="border-b border-slate-100 p-3 space-y-2">
              <span className="inline-block rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                Cell {activeCellId}
              </span>
              <div className="flex gap-1.5">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={`Comment on ${activeCellId}...`}
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {(sheet.comments ?? []).map((c) => (
                <div key={c.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-700">{c.author}</span>
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                      {c.cellId}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{c.text}</p>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Tab Bar */}
      <footer className="flex items-center gap-1.5 border-t border-slate-200 bg-[#F8FAFC] px-3 py-1.5 overflow-x-auto">
        {tabs.map((tab) => {
          const isCurrent = tab.id === activeTab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTabId(tab.id)}
              className={`rounded-lg border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                isCurrent
                  ? "border-slate-200 bg-white text-emerald-700 shadow-2xs"
                  : "border-transparent text-slate-600 hover:bg-slate-200/60"
              }`}
            >
              {tab.name}
            </button>
          );
        })}
      </footer>
    </div>
  );
}
