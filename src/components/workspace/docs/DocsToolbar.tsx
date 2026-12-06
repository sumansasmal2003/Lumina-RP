"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Editor } from "@tiptap/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowUpDown,
  Baseline,
  Bold,
  CaseSensitive,
  Check,
  ChevronDown,
  Columns3,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Merge,
  MessageSquarePlus,
  Minus,
  PaintRoller,
  Pipette,
  Plus,
  Printer,
  Redo2,
  RemoveFormatting,
  Rows3,
  Search,
  Sparkles,
  SpellCheck,
  Split,
  Table as TableIcon,
  Trash2,
  Underline,
  Undo2,
  Upload,
} from "lucide-react";
import { CustomDropdown, Tooltip } from "@/components/ui/Primitives";
import {
  FONT_CATALOG,
  FontOption,
  loadCustomGoogleFont,
} from "@/components/workspace/docs/TypographyExtension";
import {
  adjustIndent,
  applyBulletListStyle,
  applyOrderedListStyle,
  setParagraphSpacing,
} from "@/components/workspace/docs/DocStructureExtension";

const FULL_COLOR_PALETTE: string[][] = [
  ["#000000", "#1E293B", "#334155", "#475569", "#64748B", "#94A3B8", "#CBD5E1", "#E2E8F0", "#F1F5F9", "#FFFFFF"],
  ["#DC2626", "#EA580C", "#D97706", "#EAB308", "#16A34A", "#0D9488", "#0284C7", "#2563EB", "#7C3AED", "#DB2777"],
  ["#FEE2E2", "#FFEDD5", "#FEF3C7", "#FEF9C3", "#DCFCE7", "#CCFBF1", "#E0F2FE", "#DBEAFE", "#EDE9FE", "#FCE7F3"],
  ["#FECACA", "#FED7AA", "#FDE68A", "#FEF08A", "#BBF7D0", "#99F6E4", "#BAE6FD", "#BFDBFE", "#DDD6FE", "#FBCFE8"],
  ["#F87171", "#FB923C", "#FBBF24", "#FACC15", "#4ADE80", "#2DD4BF", "#38BDF8", "#60A5FA", "#A78BFA", "#F472B6"],
  ["#B91C1C", "#C2410C", "#B45309", "#A16207", "#15803D", "#0F766E", "#0369A1", "#1D4ED8", "#6D28D9", "#BE185D"],
  ["#7F1D1D", "#7C2D12", "#78350F", "#713F12", "#14532D", "#134E4A", "#0C4A6E", "#1E3A8A", "#4C1D95", "#831843"],
];

const FONT_SIZE_PRESETS = [
  8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72, 96,
];

const FONT_WEIGHTS = [
  { label: "Thin", value: "100" },
  { label: "Light", value: "300" },
  { label: "Regular", value: "400" },
  { label: "Medium", value: "500" },
  { label: "SemiBold", value: "600" },
  { label: "Bold", value: "700" },
  { label: "ExtraBold", value: "800" },
  { label: "Black", value: "900" },
];

const LETTER_SPACINGS = [
  { label: "Tighter", value: "-0.04em" },
  { label: "Tight", value: "-0.02em" },
  { label: "Normal", value: "0em" },
  { label: "Wide", value: "0.04em" },
  { label: "Wider", value: "0.08em" },
  { label: "Widest", value: "0.14em" },
];

const TEXT_CASES = [
  { label: "Normal", preview: "Aa", value: "none" },
  { label: "UPPERCASE", preview: "AA", value: "uppercase" },
  { label: "lowercase", preview: "aa", value: "lowercase" },
  { label: "Title Case", preview: "Ab", value: "capitalize" },
];

type PopoverKey =
  | null
  | "style"
  | "font"
  | "size"
  | "typography"
  | "color"
  | "highlight"
  | "link"
  | "image"
  | "table"
  | "align"
  | "spacing"
  | "bullets"
  | "numbers";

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

function ColorPalettePanel({
  title,
  activeColor,
  resetLabel,
  customColors,
  onSelect,
  onReset,
  onAddCustom,
}: {
  title: string;
  activeColor?: string;
  resetLabel: string;
  customColors: string[];
  onSelect: (hex: string) => void;
  onReset: () => void;
  onAddCustom: (hex: string) => void;
}) {
  const [hexInput, setHexInput] = useState(activeColor || "#2563EB");

  const handleApplyHex = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = hexInput.trim().startsWith("#") ? hexInput.trim() : `#${hexInput.trim()}`;
    if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(cleaned)) {
      onAddCustom(cleaned.toUpperCase());
      onSelect(cleaned.toUpperCase());
    }
  };

  const handleNativeColor = (hex: string) => {
    const upper = hex.toUpperCase();
    setHexInput(upper);
    onAddCustom(upper);
    onSelect(upper);
  };

  return (
    <div className="w-[264px] p-3">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800">{title}</span>
        <button
          type="button"
          onClick={onReset}
          className="rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
        >
          {resetLabel}
        </button>
      </div>

      <div className="space-y-1.5">
        {FULL_COLOR_PALETTE.map((row, rowIdx) => (
          <div key={rowIdx} className="grid grid-cols-10 gap-1">
            {row.map((hex) => {
              const isSelected = activeColor?.toUpperCase() === hex.toUpperCase();
              const isLight =
                rowIdx === 2 || rowIdx === 3 || hex === "#FFFFFF" || hex === "#F1F5F9" || hex === "#E2E8F0";

              return (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onClick={() => onSelect(hex)}
                  style={{ backgroundColor: hex }}
                  className={`relative flex h-5 w-5 items-center justify-center rounded-full border transition-transform hover:scale-115 cursor-pointer ${
                    isSelected
                      ? "ring-2 ring-blue-500 ring-offset-1 border-slate-300"
                      : "border-slate-300/70"
                  }`}
                >
                  {isSelected && (
                    <Check
                      className={`h-3 w-3 stroke-[3] ${isLight ? "text-slate-900" : "text-white"}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-3 border-t border-slate-100 pt-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Custom Color
          </span>
          <label className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer">
            <Pipette className="h-3 w-3 text-blue-600" />
            <span>Pick Any</span>
            <input
              type="color"
              value={/^#[0-9A-Fa-f]{6}$/.test(hexInput) ? hexInput : "#2563EB"}
              onChange={(e) => handleNativeColor(e.target.value)}
              className="sr-only"
            />
          </label>
        </div>

        {customColors.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {customColors.map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex}
                onClick={() => onSelect(hex)}
                style={{ backgroundColor: hex }}
                className="h-5 w-5 rounded-full border border-slate-300 hover:scale-110 transition-transform cursor-pointer"
              />
            ))}
          </div>
        )}

        <form onSubmit={handleApplyHex} className="flex items-center gap-1.5">
          <span
            className="h-6 w-6 shrink-0 rounded-md border border-slate-200"
            style={{
              backgroundColor: /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(hexInput)
                ? hexInput
                : "#FFFFFF",
            }}
          />
          <input
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            placeholder="#2563EB"
            maxLength={7}
            className="h-7 flex-1 rounded-md border border-slate-200 px-2 text-xs font-mono text-slate-700 uppercase focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            className="h-7 rounded-md bg-slate-900 px-2.5 text-[11px] font-medium text-white hover:bg-slate-800 cursor-pointer"
          >
            Apply
          </button>
        </form>
      </div>
    </div>
  );
}

interface DocsToolbarProps {
  editor: Editor;
  zoom: string;
  paintFormatActive: boolean;
  spellcheckActive: boolean;
  onZoomChange: (val: string) => void;
  onPrint: () => void;
  onOpenSearchMenus: () => void;
  onToggleSpellcheck: () => void;
  onTogglePaintFormat: () => void;
  onAddComment: () => void;
}

export function DocsToolbar({
  editor,
  zoom,
  paintFormatActive,
  spellcheckActive,
  onZoomChange,
  onPrint,
  onOpenSearchMenus,
  onToggleSpellcheck,
  onTogglePaintFormat,
  onAddComment,
}: DocsToolbarProps) {
  const [openPopover, setOpenPopover] = useState<PopoverKey>(null);

  const [fontSearch, setFontSearch] = useState("");
  const [fontCategory, setFontCategory] = useState<"All" | FontOption["category"]>("All");
  const [customFonts, setCustomFonts] = useState<FontOption[]>([]);
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [tableHover, setTableHover] = useState({ r: 3, c: 3 });
  const [customRows, setCustomRows] = useState("4");
  const [customCols, setCustomCols] = useState("4");
  const [customTextColors, setCustomTextColors] = useState<string[]>([]);
  const [customHighlightColors, setCustomHighlightColors] = useState<string[]>([]);

  const textAttrs = editor.getAttributes("textStyle");
  const activeTextColor = (textAttrs.color as string) || "#0F172A";
  const activeHighlight = (editor.getAttributes("highlight").color as string) || "";
  const activeFontValue = (textAttrs.fontFamily as string) || "'Plus Jakarta Sans', sans-serif";
  const activeFontWeight = (textAttrs.fontWeight as string) || "400";
  const activeLetterSpacing = (textAttrs.letterSpacing as string) || "0em";
  const activeTextTransform = (textAttrs.textTransform as string) || "none";
  const activeLineHeight = (textAttrs.lineHeight as string) || "1.5";

  const rawFontSize = (textAttrs.fontSize as string) || "14px";
  const parsedFontSize = Math.round(parseFloat(rawFontSize) || 14);
  const [sizeInput, setSizeInput] = useState(String(parsedFontSize));

  useEffect(() => {
    setSizeInput(String(parsedFontSize));
  }, [parsedFontSize]);

  const allFonts = useMemo(() => [...customFonts, ...FONT_CATALOG], [customFonts]);

  const activeFontLabel = useMemo(() => {
    const match = allFonts.find(
      (f) =>
        f.value.toLowerCase() === activeFontValue.toLowerCase() ||
        activeFontValue.toLowerCase().includes(f.name.toLowerCase())
    );
    if (match) return match.name;
    return activeFontValue.split(",")[0].replace(/['"]/g, "") || "Plus Jakarta Sans";
  }, [allFonts, activeFontValue]);

  const filteredFonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase();
    return allFonts.filter((f) => {
      if (fontCategory !== "All" && f.category !== fontCategory) return false;
      if (q && !f.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allFonts, fontSearch, fontCategory]);

  const currentStyleLabel = editor.isActive("heading", { level: 1 })
    ? parsedFontSize >= 32
      ? "Title"
      : "Heading 1"
    : editor.isActive("heading", { level: 2 })
    ? "Heading 2"
    : editor.isActive("heading", { level: 3 })
    ? "Heading 3"
    : editor.isActive("heading", { level: 4 })
    ? "Heading 4"
    : editor.isActive("blockquote")
    ? "Quote"
    : editor.isActive("codeBlock")
    ? "Code Block"
    : "Normal text";

  const applyBlockStyle = (styleId: string) => {
    const chain = editor.chain().focus();
    switch (styleId) {
      case "normal":
        chain
          .setParagraph()
          .unsetFontSize()
          .unsetColor()
          .setMark("textStyle", { fontWeight: null })
          .removeEmptyTextStyle()
          .run();
        break;
      case "title":
        chain
          .setHeading({ level: 1 })
          .setFontSize("34px")
          .setMark("textStyle", { fontWeight: "700" })
          .run();
        break;
      case "subtitle":
        chain
          .setParagraph()
          .setFontSize("18px")
          .setColor("#64748B")
          .setMark("textStyle", { fontWeight: "400" })
          .run();
        break;
      case "h1":
      case "h2":
      case "h3":
      case "h4":
        chain
          .setHeading({ level: Number(styleId[1]) as 1 | 2 | 3 | 4 })
          .unsetFontSize()
          .setMark("textStyle", { fontWeight: null })
          .removeEmptyTextStyle()
          .run();
        break;
      case "quote":
        chain.toggleBlockquote().run();
        break;
      case "code":
        chain.toggleCodeBlock().run();
        break;
    }
    setOpenPopover(null);
  };

  const applyFontSize = (px: number) => {
    const clamped = Math.min(144, Math.max(6, Math.round(px)));
    setSizeInput(String(clamped));
    editor.chain().focus().setFontSize(`${clamped}px`).run();
  };

  const handleApplyCustomGoogleFont = () => {
    const clean = fontSearch.trim();
    if (!clean) return;
    loadCustomGoogleFont(clean);
    const fontValue = `'${clean}', sans-serif`;
    const newEntry: FontOption = {
      name: clean,
      value: fontValue,
      category: "Sans",
      google: true,
    };
    setCustomFonts((prev) =>
      prev.some((f) => f.name.toLowerCase() === clean.toLowerCase()) ? prev : [newEntry, ...prev]
    );
    editor.chain().focus().setFontFamily(fontValue).run();
    setFontSearch("");
    setOpenPopover(null);
  };

  const applyLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) {
      editor.chain().focus().unsetLink().run();
    } else {
      const normalized = /^https?:\/\//i.test(linkUrl) ? linkUrl : `https://${linkUrl}`;
      editor.chain().focus().extendMarkRange("link").setLink({ href: normalized }).run();
    }
    setLinkUrl("");
    setOpenPopover(null);
  };

  const applyImageUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (imageUrl.trim()) {
      editor.chain().focus().setImage({ src: imageUrl.trim() }).run();
    }
    setImageUrl("");
    setOpenPopover(null);
  };

  const handleLocalImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        editor.chain().focus().setImage({ src: reader.result }).run();
      }
      setOpenPopover(null);
    };
    reader.readAsDataURL(file);
  };

  const insertCustomTable = (e: React.FormEvent) => {
    e.preventDefault();
    const r = Math.min(20, Math.max(1, parseInt(customRows, 10) || 3));
    const c = Math.min(12, Math.max(1, parseInt(customCols, 10) || 3));
    editor.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run();
    setOpenPopover(null);
  };

  const addUnique = (list: string[], hex: string) =>
    [hex, ...list.filter((c) => c.toUpperCase() !== hex.toUpperCase())].slice(0, 8);

  const btnClass = (active?: boolean) =>
    `rounded-md p-1.5 transition-colors cursor-pointer ${
      active
        ? "bg-[#D3E3FD] text-[#041E49]"
        : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900"
    }`;

  const ActiveAlignIcon = editor.isActive({ textAlign: "center" })
    ? AlignCenter
    : editor.isActive({ textAlign: "right" })
    ? AlignRight
    : editor.isActive({ textAlign: "justify" })
    ? AlignJustify
    : AlignLeft;

  const inTable = editor.isActive("table");
  const hasAdvancedTypography =
    activeFontWeight !== "400" ||
    activeLetterSpacing !== "0em" ||
    activeTextTransform !== "none";

  return (
    <div className="print:hidden bg-white px-3 pb-2">
      {/* Google Docs Soft Pill Formatting Ribbon (#EDF2FA) */}
      <div className="mx-auto flex flex-wrap items-center gap-0.5 rounded-full bg-[#EDF2FA] px-3 py-1">
        {/* Search Menus (Alt+/) */}
        <Tooltip label="Search menus (Alt+/)">
          <button type="button" onClick={onOpenSearchMenus} className={btnClass()}>
            <Search className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Undo / Redo */}
        <Tooltip label="Undo (Ctrl+Z)">
          <button
            type="button"
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
            className="rounded-md p-1.5 text-slate-700 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Redo (Ctrl+Y)">
          <button
            type="button"
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
            className="rounded-md p-1.5 text-slate-700 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Print */}
        <Tooltip label="Print (Ctrl+P)">
          <button type="button" onClick={onPrint} className={btnClass()}>
            <Printer className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Spelling & Grammar Check */}
        <Tooltip label="Spelling & grammar check">
          <button
            type="button"
            onClick={onToggleSpellcheck}
            className={btnClass(spellcheckActive)}
          >
            <SpellCheck className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Paint Format */}
        <Tooltip
          label={
            paintFormatActive
              ? "Paint format active — select target text"
              : "Paint format (copy style)"
          }
        >
          <button
            type="button"
            onClick={onTogglePaintFormat}
            className={btnClass(paintFormatActive)}
          >
            <PaintRoller className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Zoom */}
        <div className="mx-0.5">
          <CustomDropdown
            value={zoom}
            onChange={onZoomChange}
            widthClass="w-[72px]"
            options={[
              { label: "50%", value: "0.5" },
              { label: "75%", value: "0.75" },
              { label: "90%", value: "0.9" },
              { label: "100%", value: "1" },
              { label: "125%", value: "1.25" },
              { label: "150%", value: "1.5" },
              { label: "200%", value: "2" },
            ]}
          />
        </div>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Styles Picker (Normal text) */}
        <SmartPopover
          open={openPopover === "style"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === "style" ? null : "style")}
              className="flex h-7 w-28 items-center justify-between gap-1 rounded-md px-2 text-xs font-medium text-slate-800 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <span className="truncate">{currentStyleLabel}</span>
              <ChevronDown className="h-3 w-3 shrink-0 text-slate-500" />
            </button>
          }
        >
          <div className="w-60 p-1.5">
            {[
              { id: "normal", label: "Normal text", previewClass: "text-xs font-normal text-slate-700" },
              { id: "title", label: "Title", previewClass: "text-xl font-bold tracking-tight text-slate-900" },
              { id: "subtitle", label: "Subtitle", previewClass: "text-sm font-normal text-slate-500" },
              { id: "h1", label: "Heading 1", previewClass: "text-lg font-bold text-slate-900" },
              { id: "h2", label: "Heading 2", previewClass: "text-base font-semibold text-slate-900" },
              { id: "h3", label: "Heading 3", previewClass: "text-sm font-semibold text-slate-800" },
              { id: "h4", label: "Heading 4", previewClass: "text-xs font-semibold uppercase tracking-wide text-slate-600" },
              { id: "quote", label: "Quote", previewClass: "border-l-2 border-slate-300 pl-2 text-xs italic text-slate-600" },
              { id: "code", label: "Code Block", previewClass: "rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800" },
            ].map((item) => {
              const active = currentStyleLabel.toLowerCase() === item.label.toLowerCase();
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyBlockStyle(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active ? "bg-blue-50" : "hover:bg-slate-50"
                  }`}
                >
                  <span className={item.previewClass}>{item.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />}
                </button>
              );
            })}
          </div>
        </SmartPopover>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Font Family Picker */}
        <SmartPopover
          open={openPopover === "font"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === "font" ? null : "font")}
              className="flex h-7 w-28 items-center justify-between gap-1 rounded-md px-2 text-xs font-medium text-slate-800 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <span className="truncate" style={{ fontFamily: activeFontValue }}>
                {activeFontLabel}
              </span>
              <ChevronDown className="h-3 w-3 shrink-0 text-slate-500" />
            </button>
          }
        >
          <div className="w-72 p-2.5">
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={fontSearch}
                onChange={(e) => setFontSearch(e.target.value)}
                placeholder="Search or type any Google Font..."
                autoFocus
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-2.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mb-2 flex items-center gap-1 rounded-lg bg-slate-100/80 p-0.5">
              {(["All", "Sans", "Serif", "Mono", "Display"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFontCategory(cat)}
                  className={`flex-1 rounded-md py-1 text-[11px] font-medium cursor-pointer ${
                    fontCategory === cat
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="max-h-64 space-y-0.5 overflow-y-auto pr-0.5">
              {filteredFonts.map((font) => {
                const isSelected = activeFontLabel.toLowerCase() === font.name.toLowerCase();
                return (
                  <button
                    key={font.name}
                    type="button"
                    onClick={() => {
                      editor.chain().focus().setFontFamily(font.value).run();
                      setOpenPopover(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left cursor-pointer ${
                      isSelected ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate text-sm" style={{ fontFamily: font.value }}>
                      {font.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">{font.category}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-blue-600" />}
                    </div>
                  </button>
                );
              })}

              {fontSearch.trim().length >= 2 &&
                !allFonts.some((f) => f.name.toLowerCase() === fontSearch.trim().toLowerCase()) && (
                  <button
                    type="button"
                    onClick={handleApplyCustomGoogleFont}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 px-2.5 py-2 text-left text-xs font-medium text-blue-700 hover:bg-blue-50 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Load &ldquo;{fontSearch.trim()}&rdquo; from Google Fonts
                    </span>
                  </button>
                )}
            </div>
          </div>
        </SmartPopover>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Font Size Stepper (- [14] +) */}
        <SmartPopover
          open={openPopover === "size"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <div className="flex h-7 items-center gap-0.5">
              <Tooltip label="Decrease font size">
                <button
                  type="button"
                  onClick={() => applyFontSize(parsedFontSize - 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                >
                  <Minus className="h-3 w-3" />
                </button>
              </Tooltip>

              <input
                value={sizeInput}
                onFocus={() => setOpenPopover("size")}
                onChange={(e) => setSizeInput(e.target.value.replace(/[^0-9]/g, ""))}
                onBlur={() => {
                  const n = parseInt(sizeInput, 10);
                  if (!Number.isNaN(n)) applyFontSize(n);
                  else setSizeInput(String(parsedFontSize));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const n = parseInt(sizeInput, 10);
                    if (!Number.isNaN(n)) applyFontSize(n);
                    setOpenPopover(null);
                  }
                }}
                aria-label="Font size"
                className="h-6 w-8 rounded-md border border-slate-400/60 bg-white text-center text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
              />

              <Tooltip label="Increase font size">
                <button
                  type="button"
                  onClick={() => applyFontSize(parsedFontSize + 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </Tooltip>
            </div>
          }
        >
          <div className="max-h-64 w-24 overflow-y-auto p-1">
            {FONT_SIZE_PRESETS.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  applyFontSize(sz);
                  setOpenPopover(null);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs cursor-pointer ${
                  parsedFontSize === sz
                    ? "bg-blue-50 font-semibold text-blue-700"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span>{sz}</span>
                {parsedFontSize === sz && <Check className="h-3 w-3 text-blue-600" />}
              </button>
            ))}
          </div>
        </SmartPopover>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* B / I / U / Text Color / Highlight / Advanced Typography */}
        <Tooltip label="Bold (Ctrl+B)">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={btnClass(editor.isActive("bold"))}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Italic (Ctrl+I)">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={btnClass(editor.isActive("italic"))}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Underline (Ctrl+U)">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={btnClass(editor.isActive("underline"))}
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Text Color */}
        <SmartPopover
          open={openPopover === "color"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Text color">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "color" ? null : "color")}
                className={`flex flex-col items-center justify-center rounded-md px-1.5 py-1 transition-colors cursor-pointer ${
                  openPopover === "color"
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <Baseline className="h-3.5 w-3.5" />
                <span
                  className="mt-0.5 h-[2.5px] w-3.5 rounded-full"
                  style={{ backgroundColor: activeTextColor }}
                />
              </button>
            </Tooltip>
          }
        >
          <ColorPalettePanel
            title="Text Color"
            activeColor={activeTextColor}
            resetLabel="Reset"
            customColors={customTextColors}
            onSelect={(hex) => {
              editor.chain().focus().setColor(hex).run();
              setOpenPopover(null);
            }}
            onReset={() => {
              editor.chain().focus().unsetColor().run();
              setOpenPopover(null);
            }}
            onAddCustom={(hex) => setCustomTextColors((prev) => addUnique(prev, hex))}
          />
        </SmartPopover>

        {/* Highlight Color */}
        <SmartPopover
          open={openPopover === "highlight"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Highlight color">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "highlight" ? null : "highlight")}
                className={`flex flex-col items-center justify-center rounded-md px-1.5 py-1 transition-colors cursor-pointer ${
                  editor.isActive("highlight") || openPopover === "highlight"
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <Highlighter className="h-3.5 w-3.5" />
                <span
                  className="mt-0.5 h-[2.5px] w-3.5 rounded-full border border-slate-400/50"
                  style={{ backgroundColor: activeHighlight || "transparent" }}
                />
              </button>
            </Tooltip>
          }
        >
          <ColorPalettePanel
            title="Highlight Color"
            activeColor={activeHighlight}
            resetLabel="None"
            customColors={customHighlightColors}
            onSelect={(hex) => {
              editor.chain().focus().setHighlight({ color: hex }).run();
              setOpenPopover(null);
            }}
            onReset={() => {
              editor.chain().focus().unsetHighlight().run();
              setOpenPopover(null);
            }}
            onAddCustom={(hex) => setCustomHighlightColors((prev) => addUnique(prev, hex))}
          />
        </SmartPopover>

        {/* Extra Typography (Weight, Case, Letter Spacing) */}
        <SmartPopover
          open={openPopover === "typography"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Weight, case & spacing">
              <button
                type="button"
                onClick={() =>
                  setOpenPopover(openPopover === "typography" ? null : "typography")
                }
                className={btnClass(openPopover === "typography" || hasAdvancedTypography)}
              >
                <CaseSensitive className="h-4 w-4" />
              </button>
            </Tooltip>
          }
        >
          <div className="w-72 space-y-3 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">Advanced Typography</span>
              <button
                type="button"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .setMark("textStyle", {
                      fontWeight: null,
                      letterSpacing: null,
                      textTransform: null,
                    })
                    .removeEmptyTextStyle()
                    .run();
                }}
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Font Weight
              </p>
              <div className="grid grid-cols-4 gap-1">
                {FONT_WEIGHTS.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    onClick={() =>
                      editor.chain().focus().setMark("textStyle", { fontWeight: w.value }).run()
                    }
                    style={{ fontWeight: Number(w.value) }}
                    className={`rounded-md border px-1.5 py-1 text-[11px] cursor-pointer ${
                      activeFontWeight === w.value
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Text Case
              </p>
              <div className="grid grid-cols-4 gap-1">
                {TEXT_CASES.map((tc) => (
                  <button
                    key={tc.value}
                    type="button"
                    title={tc.label}
                    onClick={() =>
                      editor
                        .chain()
                        .focus()
                        .setMark("textStyle", {
                          textTransform: tc.value === "none" ? null : tc.value,
                        })
                        .removeEmptyTextStyle()
                        .run()
                    }
                    className={`rounded-md border py-1 text-xs font-medium cursor-pointer ${
                      activeTextTransform === tc.value
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {tc.preview}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Letter Spacing
              </p>
              <div className="grid grid-cols-3 gap-1">
                {LETTER_SPACINGS.map((ls) => (
                  <button
                    key={ls.value}
                    type="button"
                    onClick={() =>
                      editor
                        .chain()
                        .focus()
                        .setMark("textStyle", {
                          letterSpacing: ls.value === "0em" ? null : ls.value,
                        })
                        .removeEmptyTextStyle()
                        .run()
                    }
                    className={`rounded-md border py-1 text-[11px] font-medium cursor-pointer ${
                      activeLetterSpacing === ls.value
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {ls.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </SmartPopover>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Insert Link / Add Comment / Insert Image / Insert Table */}
        <SmartPopover
          open={openPopover === "link"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Insert link (Ctrl+K)">
              <button
                type="button"
                onClick={() => {
                  setLinkUrl((editor.getAttributes("link").href as string) || "");
                  setOpenPopover(openPopover === "link" ? null : "link");
                }}
                className={btnClass(editor.isActive("link") || openPopover === "link")}
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          }
        >
          <form onSubmit={applyLink} className="w-72 space-y-2.5 p-3.5">
            <p className="text-xs font-semibold text-slate-800">Insert Link</p>
            <input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://example.com"
              autoFocus
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().unsetLink().run();
                  setOpenPopover(null);
                }}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Remove
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Apply
              </button>
            </div>
          </form>
        </SmartPopover>

        <Tooltip label="Add comment (Ctrl+Alt+M)">
          <button type="button" onClick={onAddComment} className={btnClass()}>
            <MessageSquarePlus className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        <SmartPopover
          open={openPopover === "image"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Insert image">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "image" ? null : "image")}
                className={btnClass(openPopover === "image")}
              >
                <ImageIcon className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          }
        >
          <div className="w-72 space-y-3 p-3.5">
            <p className="text-xs font-semibold text-slate-800">Insert Image</p>
            <label className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-4 text-center hover:border-blue-400 hover:bg-blue-50/40">
              <Upload className="h-4 w-4 text-blue-600" />
              <span className="text-xs font-medium text-slate-700">Upload from computer</span>
              <span className="text-[11px] text-slate-400">PNG, JPG, GIF, WebP</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleLocalImageUpload}
                className="hidden"
              />
            </label>
            <form onSubmit={applyImageUrl} className="space-y-2">
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Or paste image URL..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                Insert Image
              </button>
            </form>
          </div>
        </SmartPopover>

        <SmartPopover
          open={openPopover === "table"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Insert table">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "table" ? null : "table")}
                className={btnClass(inTable || openPopover === "table")}
              >
                <TableIcon className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          }
        >
          <div className="p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-4 whitespace-nowrap">
              <span className="text-xs font-semibold text-slate-800">Insert Table</span>
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                {tableHover.r} × {tableHover.c}
              </span>
            </div>
            <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(8, 20px)" }}>
              {Array.from({ length: 64 }, (_, idx) => {
                const r = Math.floor(idx / 8) + 1;
                const c = (idx % 8) + 1;
                const active = r <= tableHover.r && c <= tableHover.c;
                return (
                  <button
                    key={idx}
                    type="button"
                    onMouseEnter={() => setTableHover({ r, c })}
                    onClick={() => {
                      editor
                        .chain()
                        .focus()
                        .insertTable({ rows: r, cols: c, withHeaderRow: true })
                        .run();
                      setOpenPopover(null);
                    }}
                    className={`h-5 w-5 rounded-[4px] border cursor-pointer ${
                      active
                        ? "border-blue-500 bg-blue-100"
                        : "border-slate-200 bg-slate-50 hover:border-slate-300"
                    }`}
                  />
                );
              })}
            </div>
            <form
              onSubmit={insertCustomTable}
              className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5"
            >
              <input
                type="number"
                min={1}
                max={20}
                value={customRows}
                onChange={(e) => setCustomRows(e.target.value)}
                className="h-7 w-12 rounded-md border border-slate-200 text-center text-xs focus:border-blue-500 focus:outline-none"
              />
              <span className="text-xs text-slate-400">×</span>
              <input
                type="number"
                min={1}
                max={12}
                value={customCols}
                onChange={(e) => setCustomCols(e.target.value)}
                className="h-7 w-12 rounded-md border border-slate-200 text-center text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="ml-auto h-7 rounded-md bg-slate-900 px-2.5 text-[11px] font-medium text-white cursor-pointer"
              >
                Insert
              </button>
            </form>
          </div>
        </SmartPopover>

        <div className="mx-1 h-4 w-px bg-slate-300/80" />

        {/* Align Dropdown (Google Docs compact style) */}
        <SmartPopover
          open={openPopover === "align"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Align">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "align" ? null : "align")}
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-1.5 cursor-pointer ${
                  openPopover === "align"
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <ActiveAlignIcon className="h-3.5 w-3.5" />
                <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
              </button>
            </Tooltip>
          }
        >
          <div className="flex items-center gap-1 p-1.5">
            {[
              { align: "left", icon: AlignLeft, label: "Left" },
              { align: "center", icon: AlignCenter, label: "Center" },
              { align: "right", icon: AlignRight, label: "Right" },
              { align: "justify", icon: AlignJustify, label: "Justify" },
            ].map(({ align, icon: Icon, label }) => (
              <button
                key={align}
                type="button"
                title={label}
                onClick={() => {
                  editor.chain().focus().setTextAlign(align).run();
                  setOpenPopover(null);
                }}
                className={`rounded-lg p-2 cursor-pointer ${
                  editor.isActive({ textAlign: align })
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </SmartPopover>

        {/* Line & Paragraph Spacing Dropdown */}
        <SmartPopover
          open={openPopover === "spacing"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <Tooltip label="Line & paragraph spacing">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "spacing" ? null : "spacing")}
                className={btnClass(openPopover === "spacing")}
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          }
        >
          <div className="w-52 p-1.5 text-xs">
            <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Line Spacing
            </p>
            {[
              { label: "Single (1.0)", val: "1.0" },
              { label: "1.15", val: "1.15" },
              { label: "1.5", val: "1.5" },
              { label: "Double (2.0)", val: "2.0" },
            ].map((item) => (
              <button
                key={item.val}
                type="button"
                onClick={() => {
                  editor.chain().focus().setLineHeight(item.val).run();
                  setOpenPopover(null);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <span>{item.label}</span>
                {activeLineHeight === item.val && <Check className="h-3.5 w-3.5 text-blue-600" />}
              </button>
            ))}
            <div className="my-1.5 h-px bg-slate-100" />
            <button
              type="button"
              onClick={() => {
                setParagraphSpacing(editor, { spaceBefore: "16px" });
                setOpenPopover(null);
              }}
              className="flex w-full rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Add space before paragraph
            </button>
            <button
              type="button"
              onClick={() => {
                setParagraphSpacing(editor, { spaceAfter: "16px" });
                setOpenPopover(null);
              }}
              className="flex w-full rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Add space after paragraph
            </button>
            <button
              type="button"
              onClick={() => {
                setParagraphSpacing(editor, { spaceBefore: null, spaceAfter: null });
                setOpenPopover(null);
              }}
              className="flex w-full rounded-lg px-2.5 py-1.5 text-left text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              Reset paragraph spacing
            </button>
          </div>
        </SmartPopover>

        {/* Checklist */}
        <Tooltip label="Checklist (Ctrl+Shift+9)">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleTaskList().run()}
            className={btnClass(editor.isActive("taskList"))}
          >
            <ListChecks className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Bulleted List with Style Presets */}
        <SmartPopover
          open={openPopover === "bullets"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <div className="inline-flex items-center">
              <Tooltip label="Bulleted list">
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleBulletList().run()}
                  className={btnClass(editor.isActive("bulletList"))}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "bullets" ? null : "bullets")}
                className="rounded px-0.5 py-1.5 text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                <ChevronDown className="h-2.5 w-2.5" />
              </button>
            </div>
          }
        >
          <div className="w-40 p-1.5 text-xs">
            {[
              { label: "• Solid disc", val: "disc" },
              { label: "◦ Hollow circle", val: "circle" },
              { label: "▪ Solid square", val: "square" },
            ].map((b) => (
              <button
                key={b.val}
                type="button"
                onClick={() => {
                  applyBulletListStyle(editor, b.val);
                  setOpenPopover(null);
                }}
                className="flex w-full rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {b.label}
              </button>
            ))}
          </div>
        </SmartPopover>

        {/* Numbered List with Style Presets */}
        <SmartPopover
          open={openPopover === "numbers"}
          onClose={() => setOpenPopover(null)}
          trigger={
            <div className="inline-flex items-center">
              <Tooltip label="Numbered list">
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleOrderedList().run()}
                  className={btnClass(editor.isActive("orderedList"))}
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "numbers" ? null : "numbers")}
                className="rounded px-0.5 py-1.5 text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                <ChevronDown className="h-2.5 w-2.5" />
              </button>
            </div>
          }
        >
          <div className="w-44 p-1.5 text-xs">
            {[
              { label: "1. 2. 3. Decimal", val: "decimal" },
              { label: "a. b. c. Lower Alpha", val: "lower-alpha" },
              { label: "A. B. C. Upper Alpha", val: "upper-alpha" },
              { label: "i. ii. iii. Lower Roman", val: "lower-roman" },
              { label: "I. II. III. Upper Roman", val: "upper-roman" },
            ].map((n) => (
              <button
                key={n.val}
                type="button"
                onClick={() => {
                  applyOrderedListStyle(editor, n.val);
                  setOpenPopover(null);
                }}
                className="flex w-full rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {n.label}
              </button>
            ))}
          </div>
        </SmartPopover>

        {/* Decrease / Increase Indent */}
        <Tooltip label="Decrease indent (Ctrl+[)">
          <button
            type="button"
            onClick={() => adjustIndent(editor, -1)}
            className={btnClass()}
          >
            <IndentDecrease className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
        <Tooltip label="Increase indent (Ctrl+])">
          <button
            type="button"
            onClick={() => adjustIndent(editor, 1)}
            className={btnClass()}
          >
            <IndentIncrease className="h-3.5 w-3.5" />
          </button>
        </Tooltip>

        {/* Clear Formatting */}
        <Tooltip label="Clear formatting (Ctrl+\)">
          <button
            type="button"
            onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
            className={btnClass()}
          >
            <RemoveFormatting className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
      </div>

      {/* Contextual Table Controls Bar */}
      <AnimatePresence>
        {inTable && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mx-auto mt-1.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-blue-200/70 bg-blue-50/60 px-3 py-1.5 text-xs text-blue-900"
          >
            <span className="mr-1 font-semibold text-blue-700">Table:</span>
            <button
              type="button"
              onClick={() => editor.chain().focus().addRowAfter().run()}
              className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Rows3 className="h-3 w-3" /> +Row
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().addColumnAfter().run()}
              className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Columns3 className="h-3 w-3" /> +Column
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().mergeCells().run()}
              className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Merge className="h-3 w-3" /> Merge
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().splitCell().run()}
              className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Split className="h-3 w-3" /> Split
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteRow().run()}
              className="rounded-md bg-white px-2 py-1 font-medium text-slate-600 border border-slate-200 hover:text-rose-600 cursor-pointer"
            >
              Del Row
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteColumn().run()}
              className="rounded-md bg-white px-2 py-1 font-medium text-slate-600 border border-slate-200 hover:text-rose-600 cursor-pointer"
            >
              Del Col
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteTable().run()}
              className="ml-auto inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-1 font-medium text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Delete Table
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
