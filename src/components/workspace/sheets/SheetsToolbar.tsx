"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  BarChart3,
  Baseline,
  Bold,
  Check,
  ChevronDown,
  DollarSign,
  Filter,
  Grid2x2,
  Italic,
  LayoutTemplate,
  Link2,
  MessageSquarePlus,
  Minus,
  PaintBucket,
  PaintRoller,
  Palette,
  Percent,
  Pipette,
  Plus,
  Printer,
  Redo2,
  RotateCw,
  Search,
  Sigma,
  Sparkles,
  Strikethrough,
  Table2,
  TableCellsMerge,
  Undo2,
  WrapText,
} from "lucide-react";
import { CustomDropdown, Tooltip } from "@/components/ui/Primitives";
import { CellStyle, NumberFormat } from "@/types/workspace";
import {
  BorderPreset,
  SHEET_THEMES,
  SheetTheme,
} from "@/components/workspace/sheets/sheetDesigns";

const SHEET_PALETTE: string[][] = [
  ["#000000", "#1E293B", "#475569", "#64748B", "#94A3B8", "#CBD5E1", "#E2E8F0", "#F1F5F9", "#F8FAFC", "#FFFFFF"],
  ["#DC2626", "#EA580C", "#D97706", "#CA8A04", "#16A34A", "#0D9488", "#0284C7", "#2563EB", "#7C3AED", "#DB2777"],
  ["#FEE2E2", "#FFEDD5", "#FEF3C7", "#FEF9C3", "#DCFCE7", "#CCFBF1", "#E0F2FE", "#DBEAFE", "#EDE9FE", "#FCE7F3"],
  ["#FECACA", "#FED7AA", "#FDE68A", "#FEF08A", "#BBF7D0", "#99F6E4", "#BAE6FD", "#BFDBFE", "#DDD6FE", "#FBCFE8"],
  ["#F87171", "#FB923C", "#FBBF24", "#FACC15", "#4ADE80", "#2DD4BF", "#38BDF8", "#60A5FA", "#A78BFA", "#F472B6"],
  ["#991B1B", "#9A3412", "#92400E", "#854D0E", "#166534", "#115E59", "#075985", "#1E40AF", "#5B21B6", "#9D174D"],
];

const SHEET_FONTS = [
  { label: "Default", value: "'Plus Jakarta Sans', sans-serif" },
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Inter", value: "Inter, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Times New Roman", value: "'Times New Roman', serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Verdana", value: "Verdana, sans-serif" },
];

const QUICK_FORMULAS = [
  { name: "SUM", syntax: "=SUM(A1:A5)", desc: "Sum of values" },
  { name: "AVERAGE", syntax: "=AVERAGE(A1:A5)", desc: "Arithmetic mean" },
  { name: "COUNT", syntax: "=COUNT(A1:A5)", desc: "Count numbers" },
  { name: "MAX", syntax: "=MAX(A1:A5)", desc: "Largest value" },
  { name: "MIN", syntax: "=MIN(A1:A5)", desc: "Smallest value" },
  { name: "MEDIAN", syntax: "=MEDIAN(A1:A5)", desc: "Middle value" },
  { name: "PRODUCT", syntax: "=PRODUCT(A1:A5)", desc: "Multiply values" },
  { name: "IF", syntax: '=IF(A1>100,"High","Low")', desc: "Conditional logic" },
  { name: "ROUND", syntax: "=ROUND(A1,2)", desc: "Round decimals" },
  { name: "CONCAT", syntax: '=CONCAT(A1," ",B1)', desc: "Join text values" },
  { name: "TODAY", syntax: "=TODAY()", desc: "Current date" },
];

type PopoverKey =
  | null
  | "formats"
  | "textColor"
  | "fillColor"
  | "borders"
  | "merge"
  | "hAlign"
  | "vAlign"
  | "wrap"
  | "rotate"
  | "link"
  | "designs"
  | "formulas";

function SmartPopover({
  open,
  onClose,
  trigger,
  children,
}: {
  open: boolean;
  onClose: () => void;
  trigger: React.ReactNode;
  children: React.ReactNode;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [shiftX, setShiftX] = useState(0);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  useLayoutEffect(() => {
    if (!open || !panelRef.current) {
      setShiftX(0);
      return;
    }
    const pad = 16;
    const rect = panelRef.current.getBoundingClientRect();
    let delta = 0;
    if (rect.right > window.innerWidth - pad) delta = window.innerWidth - pad - rect.right;
    if (rect.left + delta < pad) delta += pad - (rect.left + delta);
    setShiftX(delta);
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      {trigger}
      <AnimatePresence>
        {open && (
          <div
            ref={panelRef}
            style={{ transform: `translateX(${shiftX}px)` }}
            className="absolute left-0 top-full mt-2 z-50 w-max"
          >
            <motion.div
              initial={{ opacity: 0, y: 4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.12 }}
              className="rounded-xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/10"
            >
              {children}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ColorPickerContent({
  title,
  activeColor,
  onSelect,
  onReset,
}: {
  title: string;
  activeColor?: string;
  onSelect: (hex: string) => void;
  onReset: () => void;
}) {
  const [hex, setHex] = useState(activeColor || "#2563EB");

  return (
    <div className="w-[260px] p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800">{title}</span>
        <button
          type="button"
          onClick={onReset}
          className="rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          Reset
        </button>
      </div>
      <div className="space-y-1.5">
        {SHEET_PALETTE.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-10 gap-1">
            {row.map((c) => {
              const selected = activeColor?.toUpperCase() === c.toUpperCase();
              const light =
                rIdx === 2 || rIdx === 3 || c === "#FFFFFF" || c === "#F8FAFC" || c === "#F1F5F9";
              return (
                <button
                  key={c}
                  type="button"
                  title={c}
                  onClick={() => onSelect(c)}
                  style={{ backgroundColor: c }}
                  className={`flex h-5 w-5 items-center justify-center rounded-full border transition-transform hover:scale-115 cursor-pointer ${
                    selected
                      ? "ring-2 ring-blue-500 ring-offset-1 border-slate-300"
                      : "border-slate-300/70"
                  }`}
                >
                  {selected && (
                    <Check
                      className={`h-3 w-3 stroke-[3] ${light ? "text-slate-900" : "text-white"}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
        <span className="text-[11px] font-medium text-slate-500">Custom Color</span>
        <label className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer">
          <Pipette className="h-3 w-3 text-blue-600" /> Pick Any
          <input
            type="color"
            value={/^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : "#2563EB"}
            onChange={(e) => {
              setHex(e.target.value);
              onSelect(e.target.value.toUpperCase());
            }}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
}

function ThemeSwatchCard({
  theme,
  active,
  onClick,
}: {
  theme: SheetTheme;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-all cursor-pointer ${
        active
          ? "border-blue-600 ring-2 ring-blue-500/20"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <div className="w-full p-1.5 bg-white">
        <div
          className="h-2.5 w-full rounded-t-[2px] border-b"
          style={{ backgroundColor: theme.headerBg, borderColor: theme.headerBorder }}
        />
        <div className="h-2 w-full" style={{ backgroundColor: theme.bandEvenBg }} />
        <div className="h-2 w-full" style={{ backgroundColor: theme.bandOddBg }} />
        <div
          className="h-2 w-full rounded-b-[2px] border-t"
          style={{ backgroundColor: theme.totalBg, borderColor: theme.gridColor }}
        />
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-2 py-1">
        <span className="truncate text-[10px] font-semibold text-slate-700">{theme.name}</span>
        {active && <Check className="h-3 w-3 shrink-0 text-blue-600" />}
      </div>
    </button>
  );
}

export interface SheetsToolbarProps {
  activeStyle: CellStyle;
  activeThemeId: string;
  zoom: string;
  paintFormatActive: boolean;
  bandedRows: boolean;
  showGridlines: boolean;
  highlightTotalRow: boolean;
  filterEnabled: boolean;
  hasMergeSelected: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onZoomChange: (val: string) => void;
  onOpenSearchMenus: () => void;
  onPrint: () => void;
  onTogglePaintFormat: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onApplyStyle: (patch: Partial<CellStyle>) => void;
  onAdjustDecimals: (delta: 1 | -1) => void;
  onApplyBorder: (preset: BorderPreset) => void;
  onMergeCells: (mode: "all" | "horizontal" | "vertical" | "unmerge") => void;
  onAddComment: () => void;
  onCreateChart: () => void;
  onToggleFilter: () => void;
  onSelectTheme: (themeId: string) => void;
  onFormatSelectionAsTable: (theme: SheetTheme) => void;
  onToggleBandedRows: () => void;
  onToggleGridlines: () => void;
  onToggleHighlightTotal: () => void;
  onOpenTemplates: () => void;
  onInsertFormula: (formula: string) => void;
}

export function SheetsToolbar({
  activeStyle,
  activeThemeId,
  zoom,
  paintFormatActive,
  bandedRows,
  showGridlines,
  highlightTotalRow,
  filterEnabled,
  hasMergeSelected,
  canUndo,
  canRedo,
  onZoomChange,
  onOpenSearchMenus,
  onPrint,
  onTogglePaintFormat,
  onUndo,
  onRedo,
  onApplyStyle,
  onAdjustDecimals,
  onApplyBorder,
  onMergeCells,
  onAddComment,
  onCreateChart,
  onToggleFilter,
  onSelectTheme,
  onFormatSelectionAsTable,
  onToggleBandedRows,
  onToggleGridlines,
  onToggleHighlightTotal,
  onOpenTemplates,
  onInsertFormula,
}: SheetsToolbarProps) {
  const [openPopover, setOpenPopover] = useState<PopoverKey>(null);
  const [linkInput, setLinkInput] = useState("");
  const currentFontSize = activeStyle.fontSize ?? 13;
  const currentFont = activeStyle.fontFamily ?? SHEET_FONTS[0].value;
  const currentTheme = SHEET_THEMES.find((t) => t.id === activeThemeId) ?? SHEET_THEMES[0];

  const btn = (active?: boolean) =>
    `rounded-md p-1.5 transition-colors cursor-pointer ${
      active
        ? "bg-[#D3E3FD] text-[#041E49]"
        : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900"
    }`;

  const toggleFormat = (fmt: NumberFormat) => {
    onApplyStyle({ format: activeStyle.format === fmt ? "auto" : fmt });
  };

  const HAlignIcon =
    activeStyle.align === "center"
      ? AlignCenter
      : activeStyle.align === "right"
      ? AlignRight
      : AlignLeft;

  const VAlignIcon =
    activeStyle.vAlign === "top"
      ? AlignVerticalJustifyStart
      : activeStyle.vAlign === "bottom"
      ? AlignVerticalJustifyEnd
      : AlignVerticalJustifyCenter;

  const applyCellLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = linkInput.trim();
    if (!cleaned) {
      onApplyStyle({ link: undefined });
    } else {
      const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      onApplyStyle({ link: normalized });
    }
    setOpenPopover(null);
  };

  return (
    <div className="print:hidden bg-white px-3 pb-2">
      {/* Google Sheets Pill Formatting Ribbon (#EDF2FA) */}
      <div className="mx-auto flex flex-wrap items-center gap-0.5 rounded-full bg-[#EDF2FA] px-3 py-1">
        {/* Search Menus */}
        <Tooltip label="Search menus (Alt+/)">
          <button type="button" onClick={onOpenSearchMenus} className={btn()}>
            <Search className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Undo / Redo / Print / Paint Format */}
        <Tooltip label="Undo (Ctrl+Z)">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            className="rounded-md p-1.5 text-slate-700 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Redo (Ctrl+Y)">
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            className="rounded-md p-1.5 text-slate-700 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Print (Ctrl+P)">
          <button type="button" onClick={onPrint} className={btn()}>
            <Printer className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label={paintFormatActive ? "Click target cells to paste style" : "Paint format"}>
          <button
            type="button"
            onClick={onTogglePaintFormat}
            className={btn(paintFormatActive)}
          >
            <PaintRoller className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Zoom */}
        <div className="mx-0.5">
          <CustomDropdown
            value={zoom}
            onChange={onZoomChange}
            widthClass="w-[70px]"
            options={[
              { label: "75%", value: "0.75" },
              { label: "90%", value: "0.9" },
              { label: "100%", value: "1" },
              { label: "125%", value: "1.25" },
              { label: "150%", value: "1.5" },
            ]}
          />
        </div>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Number Formatting: $, %, .0<-, .00->, 123 */}
        <Tooltip label="Format as currency">
          <button
            type="button"
            onClick={() => toggleFormat("currency_inr")}
            className={btn(
              activeStyle.format === "currency_inr" || activeStyle.format === "currency_usd"
            )}
          >
            <DollarSign className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Format as percent">
          <button
            type="button"
            onClick={() => toggleFormat("percent")}
            className={btn(activeStyle.format === "percent")}
          >
            <Percent className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Decrease decimal places">
          <button
            type="button"
            onClick={() => onAdjustDecimals(-1)}
            className="rounded-md px-1.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200/70 cursor-pointer"
          >
            .0←
          </button>
        </Tooltip>
        <Tooltip label="Increase decimal places">
          <button
            type="button"
            onClick={() => onAdjustDecimals(1)}
            className="rounded-md px-1.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200/70 cursor-pointer"
          >
            .00→
          </button>
        </Tooltip>

        {/* More Formats (123) */}
        <SmartPopover
          open={openPopover === "formats"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="More formats">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "formats" ? null : "formats")}
                className={`rounded-md px-1.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  openPopover === "formats"
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                123
              </button>
            </Tooltip>
          }
        >
          <div className="w-56 p-1.5 text-xs">
            {(
              [
                { id: "auto", label: "Automatic", sample: "" },
                { id: "plain", label: "Plain text", sample: "Abc" },
                { id: "number", label: "Number", sample: "1,000.12" },
                { id: "percent", label: "Percent", sample: "10.1%" },
                { id: "scientific", label: "Scientific", sample: "1.01E+03" },
                { id: "accounting", label: "Accounting", sample: "(₹1,000.12)" },
                { id: "currency_inr", label: "Indian Rupee (₹)", sample: "₹1,000.00" },
                { id: "currency_usd", label: "US Dollar ($)", sample: "$1,000.00" },
                { id: "date", label: "Date", sample: "03 Dec 2026" },
              ] as { id: NumberFormat; label: string; sample: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  onApplyStyle({ format: f.id });
                  setOpenPopover(null);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <span className="w-3">
                    {(activeStyle.format ?? "auto") === f.id && (
                      <Check className="h-3 w-3 text-blue-600" />
                    )}
                  </span>
                  {f.label}
                </span>
                <span className="text-[10px] text-slate-400">{f.sample}</span>
              </button>
            ))}
          </div>
        </SmartPopover>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Font Family */}
        <CustomDropdown
          value={currentFont}
          onChange={(fontFamily) => onApplyStyle({ fontFamily })}
          widthClass="w-26"
          options={SHEET_FONTS}
        />

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Font Size Stepper (- [13] +) */}
        <div className="flex h-7 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onApplyStyle({ fontSize: Math.max(8, currentFontSize - 1) })}
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-700 hover:bg-slate-200/70 cursor-pointer"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="flex h-6 w-8 items-center justify-center rounded-md border border-slate-400/60 bg-white text-xs font-medium text-slate-800">
            {currentFontSize}
          </span>
          <button
            type="button"
            onClick={() => onApplyStyle({ fontSize: Math.min(36, currentFontSize + 1) })}
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-700 hover:bg-slate-200/70 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* B / I / S / Text Color / Fill / Borders / Merge */}
        <Tooltip label="Bold (Ctrl+B)">
          <button
            type="button"
            onClick={() => onApplyStyle({ bold: !activeStyle.bold })}
            className={btn(activeStyle.bold)}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Italic (Ctrl+I)">
          <button
            type="button"
            onClick={() => onApplyStyle({ italic: !activeStyle.italic })}
            className={btn(activeStyle.italic)}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Strikethrough">
          <button
            type="button"
            onClick={() => onApplyStyle({ strike: !activeStyle.strike })}
            className={btn(activeStyle.strike)}
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Text Color */}
        <SmartPopover
          open={openPopover === "textColor"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Text color">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "textColor" ? null : "textColor")}
                className="flex flex-col items-center justify-center rounded-md px-1.5 py-1 text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <Baseline className="h-3.5 w-3.5" />
                <span
                  className="mt-0.5 h-[2.5px] w-3.5 rounded-full"
                  style={{ backgroundColor: activeStyle.color || "#0F172A" }}
                />
              </button>
            </Tooltip>
          }
        >
          <ColorPickerContent
            title="Text Color"
            activeColor={activeStyle.color}
            onSelect={(hex) => {
              onApplyStyle({ color: hex });
              setOpenPopover(null);
            }}
            onReset={() => {
              onApplyStyle({ color: undefined });
              setOpenPopover(null);
            }}
          />
        </SmartPopover>

        {/* Fill Color */}
        <SmartPopover
          open={openPopover === "fillColor"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Fill color">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "fillColor" ? null : "fillColor")}
                className="flex flex-col items-center justify-center rounded-md px-1.5 py-1 text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <PaintBucket className="h-3.5 w-3.5" />
                <span
                  className="mt-0.5 h-[2.5px] w-3.5 rounded-full border border-slate-400/50"
                  style={{ backgroundColor: activeStyle.bgColor || "transparent" }}
                />
              </button>
            </Tooltip>
          }
        >
          <ColorPickerContent
            title="Cell Fill Color"
            activeColor={activeStyle.bgColor}
            onSelect={(hex) => {
              onApplyStyle({ bgColor: hex });
              setOpenPopover(null);
            }}
            onReset={() => {
              onApplyStyle({ bgColor: undefined });
              setOpenPopover(null);
            }}
          />
        </SmartPopover>

        {/* Borders */}
        <SmartPopover
          open={openPopover === "borders"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Borders">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "borders" ? null : "borders")}
                className={btn(openPopover === "borders")}
              >
                <Grid2x2 className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          }
        >
          <div className="w-52 p-2 space-y-1">
            {(
              [
                { id: "all", label: "All Borders" },
                { id: "outer", label: "Outer Box Border" },
                { id: "bottom", label: "Bottom Border" },
                { id: "top-bottom", label: "Top & Bottom" },
                { id: "thick-bottom", label: "Accounting Double Bottom" },
                { id: "none", label: "Clear Borders" },
              ] as { id: BorderPreset; label: string }[]
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  onApplyBorder(b.id);
                  setOpenPopover(null);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <span>{b.label}</span>
                {b.id === "thick-bottom" && <Sparkles className="h-3 w-3 text-blue-600" />}
              </button>
            ))}
          </div>
        </SmartPopover>

        {/* Merge Cells */}
        <SmartPopover
          open={openPopover === "merge"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Merge cells">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "merge" ? null : "merge")}
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-1.5 cursor-pointer ${
                  hasMergeSelected || openPopover === "merge"
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <TableCellsMerge className="h-3.5 w-3.5" />
                <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
              </button>
            </Tooltip>
          }
        >
          <div className="w-44 p-1.5 text-xs">
            {(
              [
                { id: "all", label: "Merge all" },
                { id: "horizontal", label: "Merge horizontally" },
                { id: "vertical", label: "Merge vertically" },
                { id: "unmerge", label: "Unmerge" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onMergeCells(m.id);
                  setOpenPopover(null);
                }}
                className="flex w-full rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {m.label}
              </button>
            ))}
          </div>
        </SmartPopover>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Horizontal Align, Vertical Align, Text Wrapping, Text Rotation */}
        <SmartPopover
          open={openPopover === "hAlign"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Horizontal align">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "hAlign" ? null : "hAlign")}
                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-1.5 text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <HAlignIcon className="h-3.5 w-3.5" />
                <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
              </button>
            </Tooltip>
          }
        >
          <div className="flex items-center gap-1 p-1.5">
            {(
              [
                { id: "left", icon: AlignLeft, label: "Left" },
                { id: "center", icon: AlignCenter, label: "Center" },
                { id: "right", icon: AlignRight, label: "Right" },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                title={label}
                onClick={() => {
                  onApplyStyle({ align: id });
                  setOpenPopover(null);
                }}
                className={`rounded-lg p-2 cursor-pointer ${
                  activeStyle.align === id
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </SmartPopover>

        <SmartPopover
          open={openPopover === "vAlign"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Vertical align">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "vAlign" ? null : "vAlign")}
                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-1.5 text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <VAlignIcon className="h-3.5 w-3.5" />
                <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
              </button>
            </Tooltip>
          }
        >
          <div className="flex items-center gap-1 p-1.5">
            {(
              [
                { id: "top", icon: AlignVerticalJustifyStart, label: "Top" },
                { id: "middle", icon: AlignVerticalJustifyCenter, label: "Middle" },
                { id: "bottom", icon: AlignVerticalJustifyEnd, label: "Bottom" },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                title={label}
                onClick={() => {
                  onApplyStyle({ vAlign: id });
                  setOpenPopover(null);
                }}
                className={`rounded-lg p-2 cursor-pointer ${
                  (activeStyle.vAlign ?? "middle") === id
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </SmartPopover>

        <SmartPopover
          open={openPopover === "wrap"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Text wrapping">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "wrap" ? null : "wrap")}
                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-1.5 text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <WrapText className="h-3.5 w-3.5" />
                <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
              </button>
            </Tooltip>
          }
        >
          <div className="w-36 p-1.5 text-xs">
            {(
              [
                { id: "overflow", label: "Overflow" },
                { id: "wrap", label: "Wrap" },
                { id: "clip", label: "Clip" },
              ] as const
            ).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  onApplyStyle({ wrapMode: w.id, wrap: w.id === "wrap" });
                  setOpenPopover(null);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <span>{w.label}</span>
                {(activeStyle.wrapMode ?? (activeStyle.wrap ? "wrap" : "clip")) === w.id && (
                  <Check className="h-3.5 w-3.5 text-blue-600" />
                )}
              </button>
            ))}
          </div>
        </SmartPopover>

        <SmartPopover
          open={openPopover === "rotate"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Text rotation">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "rotate" ? null : "rotate")}
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-1.5 cursor-pointer ${
                  activeStyle.rotation
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" />
                <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
              </button>
            </Tooltip>
          }
        >
          <div className="w-40 p-1.5 text-xs">
            {[
              { deg: 0, label: "None (0°)" },
              { deg: -45, label: "Tilt up (-45°)" },
              { deg: 45, label: "Tilt down (45°)" },
              { deg: -90, label: "Rotate up (-90°)" },
              { deg: 90, label: "Rotate down (90°)" },
            ].map((rot) => (
              <button
                key={rot.deg}
                type="button"
                onClick={() => {
                  onApplyStyle({ rotation: rot.deg });
                  setOpenPopover(null);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <span>{rot.label}</span>
                {(activeStyle.rotation ?? 0) === rot.deg && (
                  <Check className="h-3.5 w-3.5 text-blue-600" />
                )}
              </button>
            ))}
          </div>
        </SmartPopover>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Insert Link, Comment, Chart, Filter, Table Designs, Functions */}
        <SmartPopover
          open={openPopover === "link"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Insert link">
              <button
                type="button"
                onClick={() => {
                  setLinkInput(activeStyle.link || "");
                  setOpenPopover(openPopover === "link" ? null : "link");
                }}
                className={btn(Boolean(activeStyle.link) || openPopover === "link")}
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          }
        >
          <form onSubmit={applyCellLink} className="w-68 space-y-2.5 p-3">
            <p className="text-xs font-semibold text-slate-800">Insert Cell Link</p>
            <input
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="https://example.com"
              autoFocus
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onApplyStyle({ link: undefined });
                  setOpenPopover(null);
                }}
                className="rounded-md px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Remove
              </button>
              <button
                type="submit"
                className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Apply
              </button>
            </div>
          </form>
        </SmartPopover>

        <Tooltip label="Insert comment">
          <button type="button" onClick={onAddComment} className={btn()}>
            <MessageSquarePlus className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        <Tooltip label="Insert chart">
          <button type="button" onClick={onCreateChart} className={btn()}>
            <BarChart3 className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        <Tooltip label={filterEnabled ? "Remove column filter" : "Create a filter"}>
          <button type="button" onClick={onToggleFilter} className={btn(filterEnabled)}>
            <Filter className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Sheet / Table Designs & Templates */}
        <SmartPopover
          open={openPopover === "designs"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Table designs & templates">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "designs" ? null : "designs")}
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-1.5 cursor-pointer ${
                  openPopover === "designs" || activeThemeId !== "classic"
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
              </button>
            </Tooltip>
          }
        >
          <div className="w-[340px] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-900">Sheet & Table Designs</p>
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  onOpenTemplates();
                }}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <LayoutTemplate className="h-3 w-3" /> Templates
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-0.5">
              {SHEET_THEMES.map((theme) => (
                <ThemeSwatchCard
                  key={theme.id}
                  theme={theme}
                  active={activeThemeId === theme.id}
                  onClick={() => onSelectTheme(theme.id)}
                />
              ))}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-2.5">
              {[
                { label: "Alternating Banded Rows", checked: bandedRows, onToggle: onToggleBandedRows },
                { label: "Highlight Total Row", checked: highlightTotalRow, onToggle: onToggleHighlightTotal },
                { label: "Show Gridlines", checked: showGridlines, onToggle: onToggleGridlines },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="flex items-center justify-between text-xs text-slate-700 cursor-pointer"
                >
                  <span>{opt.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={opt.checked}
                    onClick={opt.onToggle}
                    className={`relative h-4.5 w-8 rounded-full transition-colors cursor-pointer ${
                      opt.checked ? "bg-blue-600" : "bg-slate-200"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                        opt.checked ? "translate-x-3.5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </label>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                onFormatSelectionAsTable(currentTheme);
                setOpenPopover(null);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              <Table2 className="h-3.5 w-3.5" /> Format Selected Range as Table
            </button>
          </div>
        </SmartPopover>

        {/* Functions (Σ) */}
        <SmartPopover
          open={openPopover === "formulas"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Functions">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "formulas" ? null : "formulas")}
                className={btn(openPopover === "formulas")}
              >
                <Sigma className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          }
        >
          <div className="max-h-72 w-64 overflow-y-auto p-1.5">
            <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Functions
            </p>
            {QUICK_FORMULAS.map((fn) => (
              <button
                key={fn.name}
                type="button"
                onClick={() => {
                  onInsertFormula(fn.syntax);
                  setOpenPopover(null);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-50 cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-800">{fn.name}</p>
                  <p className="text-[11px] text-slate-400">{fn.desc}</p>
                </div>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                  {fn.name}()
                </code>
              </button>
            ))}
          </div>
        </SmartPopover>
      </div>
    </div>
  );
}
