"use client";

import React, { useRef, useState } from "react";
import { Check, Image as ImageIcon, Palette, Plus, Trash2, Upload, X } from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import { FormThemeConfig } from "@/types/workspace";

export const DEFAULT_FORM_THEME: FormThemeConfig = {
  headerFont: "'Plus Jakarta Sans', sans-serif",
  headerSize: 26,
  questionFont: "'Plus Jakarta Sans', sans-serif",
  questionSize: 14,
  textFont: "Inter, sans-serif",
  textSize: 13,
  headerImage: "",
  color: "#2563EB",
  backgroundColor: "#F8FAFC",
};

const FONT_OPTIONS = [
  { label: "Plus Jakarta Sans", value: "'Plus Jakarta Sans', sans-serif" },
  { label: "Inter", value: "Inter, sans-serif" },
  { label: "Roboto", value: "Roboto, Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Merriweather", value: "'Times New Roman', serif" },
  { label: "JetBrains Mono", value: "'Courier New', monospace" },
];

const HEADER_SIZES = [18, 20, 22, 24, 26, 28, 32].map((n) => ({
  label: String(n),
  value: String(n),
}));
const QUESTION_SIZES = [12, 13, 14, 15, 16, 18].map((n) => ({
  label: String(n),
  value: String(n),
}));
const TEXT_SIZES = [11, 12, 13, 14, 15].map((n) => ({
  label: String(n),
  value: String(n),
}));

const PRESET_COLORS = [
  "#2563EB", // Worksuite Blue
  "#0284C7", // Sky
  "#0EA5E9", // Cyan
  "#059669", // Emerald
  "#16A34A", // Green
  "#4F46E5", // Indigo
  "#7C3AED", // Violet
  "#DC2626", // Red
  "#EA580C", // Orange
  "#D97706", // Amber
  "#475569", // Slate
  "#0F172A", // Ink
];

const BANNER_PRESETS = [
  {
    label: "Worksuite Blue Grid",
    url: "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="280" viewBox="0 0 1200 280"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="55%" stop-color="#2563EB"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient></defs><rect width="1200" height="280" fill="url(#g)"/><circle cx="1040" cy="40" r="180" fill="#ffffff" fill-opacity="0.08"/><circle cx="160" cy="250" r="140" fill="#ffffff" fill-opacity="0.07"/></svg>`
      ),
  },
  {
    label: "Slate Minimal",
    url: "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="280" viewBox="0 0 1200 280"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs><rect width="1200" height="280" fill="url(#g)"/><rect x="860" y="-40" width="380" height="380" rx="48" transform="rotate(14 860 -40)" fill="#ffffff" fill-opacity="0.06"/></svg>`
      ),
  },
  {
    label: "Emerald Horizon",
    url: "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="280" viewBox="0 0 1200 280"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#065F46"/><stop offset="100%" stop-color="#10B981"/></linearGradient></defs><rect width="1200" height="280" fill="url(#g)"/><circle cx="960" cy="210" r="190" fill="#ffffff" fill-opacity="0.09"/></svg>`
      ),
  },
  {
    label: "Soft Paper Wave",
    url: "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="280" viewBox="0 0 1200 280"><rect width="1200" height="280" fill="#EFF6FF"/><path d="M0 190 Q 320 110 640 190 T 1200 170 L 1200 280 L 0 280 Z" fill="#BFDBFE" fill-opacity="0.65"/><path d="M0 230 Q 400 160 800 230 T 1200 210 L 1200 280 L 0 280 Z" fill="#93C5FD" fill-opacity="0.45"/></svg>`
      ),
  },
];

function mixHexWithWhite(hex: string, whiteRatio: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#F8FAFC";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const nr = Math.round(r + (255 - r) * whiteRatio);
  const ng = Math.round(g + (255 - g) * whiteRatio);
  const nb = Math.round(b + (255 - b) * whiteRatio);
  return `#${[nr, ng, nb].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function getBackgroundSwatches(accentHex: string): string[] {
  return [
    "#F8FAFC", // Worksuite Neutral Slate
    mixHexWithWhite(accentHex, 0.94),
    mixHexWithWhite(accentHex, 0.88),
    mixHexWithWhite(accentHex, 0.8),
  ];
}

interface FormThemeDrawerProps {
  theme: FormThemeConfig;
  onChange: (patch: Partial<FormThemeConfig>) => void;
  onClose: () => void;
}

export function FormThemeDrawer({
  theme,
  onChange,
  onClose,
}: FormThemeDrawerProps) {
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const bgSwatches = getBackgroundSwatches(theme.color);

  const handleUploadBanner = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange({ headerImage: reader.result });
        setShowImagePicker(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <aside className="flex w-[308px] shrink-0 flex-col border-l border-slate-200/80 bg-white overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadBanner}
        className="hidden"
      />

      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Palette className="h-4 w-4 text-blue-600" /> Theme
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {/* Section 1: Text Style */}
        <div className="p-4 space-y-3.5">
          <p className="text-xs font-semibold text-slate-900">Text style</p>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-500">Header</label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <CustomDropdown
                  value={theme.headerFont}
                  onChange={(headerFont) => onChange({ headerFont })}
                  widthClass="w-full"
                  options={FONT_OPTIONS}
                />
              </div>
              <CustomDropdown
                value={String(theme.headerSize)}
                onChange={(v) => onChange({ headerSize: Number(v) })}
                widthClass="w-[66px]"
                options={HEADER_SIZES}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-500">Question</label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <CustomDropdown
                  value={theme.questionFont}
                  onChange={(questionFont) => onChange({ questionFont })}
                  widthClass="w-full"
                  options={FONT_OPTIONS}
                />
              </div>
              <CustomDropdown
                value={String(theme.questionSize)}
                onChange={(v) => onChange({ questionSize: Number(v) })}
                widthClass="w-[66px]"
                options={QUESTION_SIZES}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-500">Text</label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <CustomDropdown
                  value={theme.textFont}
                  onChange={(textFont) => onChange({ textFont })}
                  widthClass="w-full"
                  options={FONT_OPTIONS}
                />
              </div>
              <CustomDropdown
                value={String(theme.textSize)}
                onChange={(v) => onChange({ textSize: Number(v) })}
                widthClass="w-[66px]"
                options={TEXT_SIZES}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Header Banner Image */}
        <div className="p-4 space-y-3">
          <p className="text-xs font-semibold text-slate-900">Header</p>

          {theme.headerImage ? (
            <div className="space-y-2">
              <div className="relative h-20 overflow-hidden rounded-xl border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={theme.headerImage}
                  alt="Form header banner"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => onChange({ headerImage: "" })}
                  title="Remove header image"
                  className="absolute right-2 top-2 rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowImagePicker((s) => !s)}
                className="w-full rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Change image
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowImagePicker((s) => !s)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
            >
              <ImageIcon className="h-4 w-4" /> Choose Image
            </button>
          )}

          {showImagePicker && (
            <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
              <div className="grid grid-cols-2 gap-1.5">
                {BANNER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      onChange({ headerImage: preset.url });
                      setShowImagePicker(false);
                    }}
                    className="group relative h-11 overflow-hidden rounded-lg border border-slate-200 hover:border-blue-500 cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white py-2 text-[11px] font-semibold text-slate-700 hover:border-blue-400 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-blue-600" /> Upload image
              </button>

              <div className="flex gap-1.5">
                <input
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="Or paste image URL..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!imageUrlInput.trim()) return;
                    onChange({ headerImage: imageUrlInput.trim() });
                    setImageUrlInput("");
                    setShowImagePicker(false);
                  }}
                  className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Section 3: Accent Color & Background Swatches */}
        <div className="p-4 space-y-4">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-900">Color</p>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_COLORS.map((hex) => {
                const selected = theme.color.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onChange({
                        color: hex,
                        backgroundColor:
                          theme.backgroundColor === "#F8FAFC"
                            ? "#F8FAFC"
                            : mixHexWithWhite(hex, 0.94),
                      })
                    }
                    style={{ backgroundColor: hex }}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-white transition-transform hover:scale-110 cursor-pointer shadow-2xs"
                  >
                    {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>
                );
              })}

              {/* Custom Color Picker Button (+) */}
              <label
                title="Custom accent color"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <input
                  type="color"
                  value={theme.color}
                  onChange={(e) => onChange({ color: e.target.value })}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <p className="text-xs font-medium text-slate-600">Background</p>
            <div className="flex items-center gap-2">
              {bgSwatches.map((bgHex) => {
                const selected =
                  theme.backgroundColor.toLowerCase() === bgHex.toLowerCase();
                return (
                  <button
                    key={bgHex}
                    type="button"
                    onClick={() => onChange({ backgroundColor: bgHex })}
                    style={{ backgroundColor: bgHex }}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border transition-transform hover:scale-110 cursor-pointer ${
                      selected ? "border-slate-900 ring-2 ring-slate-900/15" : "border-slate-300"
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5 text-slate-800 stroke-[2.5]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
