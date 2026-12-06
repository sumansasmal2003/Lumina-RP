import { SlideLayoutKind, SlidePage } from "@/types/workspace";

export const STAGE_W = 960;
export const STAGE_H = 540;

export type ThemeDecorKind =
  | "none"
  | "left_ribbon"
  | "bottom_bar"
  | "top_stripe"
  | "swiss_slash"
  | "material_header"
  | "corner_geo"
  | "split_right"
  | "beach_wave"
  | "pop_dots"
  | "frame_border"
  | "spearmint_band"
  | "lux_gold"
  | "paper_rule";

export interface SlideTheme {
  id: string;
  name: string;
  bg: string; // Hex color (safe for <input type="color">)
  bgGradient?: string; // Optional CSS linear-gradient overlay
  titleColor: string;
  bodyColor: string;
  mutedColor: string;
  accent: string;
  secondaryAccent: string;
  surfaceBg: string;
  fontFamily: string;
  decor: ThemeDecorKind;
}

export const SLIDE_THEMES: SlideTheme[] = [
  {
    id: "simple-light",
    name: "Simple Light",
    bg: "#FFFFFF",
    titleColor: "#0F172A",
    bodyColor: "#334155",
    mutedColor: "#64748B",
    accent: "#2563EB",
    secondaryAccent: "#DBEAFE",
    surfaceBg: "#F1F5F9",
    fontFamily: "Arial, sans-serif",
    decor: "none",
  },
  {
    id: "simple-dark",
    name: "Simple Dark",
    bg: "#121212",
    titleColor: "#FFFFFF",
    bodyColor: "#E2E8F0",
    mutedColor: "#94A3B8",
    accent: "#60A5FA",
    secondaryAccent: "#1E293B",
    surfaceBg: "#1F2937",
    fontFamily: "Arial, sans-serif",
    decor: "none",
  },
  {
    id: "streamline",
    name: "Streamline",
    bg: "#FFFFFF",
    titleColor: "#1E293B",
    bodyColor: "#334155",
    mutedColor: "#64748B",
    accent: "#0D9488",
    secondaryAccent: "#99F6E4",
    surfaceBg: "#F0FDFA",
    fontFamily: "'Plus Jakarta Sans', Inter, sans-serif",
    decor: "bottom_bar",
  },
  {
    id: "focus",
    name: "Focus",
    bg: "#F8FAFC",
    titleColor: "#0F172A",
    bodyColor: "#334155",
    mutedColor: "#64748B",
    accent: "#84CC16",
    secondaryAccent: "#1E293B",
    surfaceBg: "#ECFCCB",
    fontFamily: "Inter, sans-serif",
    decor: "left_ribbon",
  },
  {
    id: "shift",
    name: "Shift",
    bg: "#FAF9F6",
    titleColor: "#18181B",
    bodyColor: "#3F3F46",
    mutedColor: "#71717A",
    accent: "#E11D48",
    secondaryAccent: "#FFE4E6",
    surfaceBg: "#F4F4F5",
    fontFamily: "Inter, sans-serif",
    decor: "split_right",
  },
  {
    id: "momentum",
    name: "Momentum",
    bg: "#FFFFFF",
    titleColor: "#0C4A6E",
    bodyColor: "#1E293B",
    mutedColor: "#64748B",
    accent: "#0284C7",
    secondaryAccent: "#F59E0B",
    surfaceBg: "#E0F2FE",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    decor: "top_stripe",
  },
  {
    id: "paradigm",
    name: "Paradigm",
    bg: "#F8FAFC",
    titleColor: "#1E293B",
    bodyColor: "#334155",
    mutedColor: "#64748B",
    accent: "#475569",
    secondaryAccent: "#CBD5E1",
    surfaceBg: "#E2E8F0",
    fontFamily: "Georgia, serif",
    decor: "frame_border",
  },
  {
    id: "material",
    name: "Material",
    bg: "#FAFAFA",
    titleColor: "#212121",
    bodyColor: "#424242",
    mutedColor: "#757575",
    accent: "#009688",
    secondaryAccent: "#FF5252",
    surfaceBg: "#E0F2F1",
    fontFamily: "Inter, sans-serif",
    decor: "material_header",
  },
  {
    id: "swiss",
    name: "Swiss",
    bg: "#FFFFFF",
    titleColor: "#111111",
    bodyColor: "#262626",
    mutedColor: "#525252",
    accent: "#DC2626",
    secondaryAccent: "#171717",
    surfaceBg: "#F5F5F5",
    fontFamily: "Helvetica, Arial, sans-serif",
    decor: "swiss_slash",
  },
  {
    id: "modern-writer",
    name: "Modern Writer",
    bg: "#FDFCF7",
    titleColor: "#1C1917",
    bodyColor: "#44403C",
    mutedColor: "#78716C",
    accent: "#D97706",
    secondaryAccent: "#FDE68A",
    surfaceBg: "#F5F5F4",
    fontFamily: "'Courier New', monospace",
    decor: "paper_rule",
  },
  {
    id: "beach-day",
    name: "Beach Day",
    bg: "#FFFBEB",
    titleColor: "#0E7490",
    bodyColor: "#334155",
    mutedColor: "#64748B",
    accent: "#06B6D4",
    secondaryAccent: "#FBBF24",
    surfaceBg: "#ECFEFF",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    decor: "beach_wave",
  },
  {
    id: "coral",
    name: "Coral",
    bg: "#FFF5F5",
    titleColor: "#7F1D1D",
    bodyColor: "#374151",
    mutedColor: "#9CA3AF",
    accent: "#F43F5E",
    secondaryAccent: "#FDA4AF",
    surfaceBg: "#FFE4E6",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    decor: "left_ribbon",
  },
  {
    id: "tropic",
    name: "Tropic",
    bg: "#F0FDF4",
    titleColor: "#14532D",
    bodyColor: "#1F2937",
    mutedColor: "#4B5563",
    accent: "#16A34A",
    secondaryAccent: "#FACC15",
    surfaceBg: "#DCFCE7",
    fontFamily: "Inter, sans-serif",
    decor: "corner_geo",
  },
  {
    id: "paperbacks",
    name: "Paperbacks",
    bg: "#FAF5EE",
    titleColor: "#3E2723",
    bodyColor: "#5D4037",
    mutedColor: "#8D6E63",
    accent: "#BF360C",
    secondaryAccent: "#D7CCC8",
    surfaceBg: "#EFEBE9",
    fontFamily: "Georgia, serif",
    decor: "paper_rule",
  },
  {
    id: "marina",
    name: "Marina",
    bg: "#0F2942",
    titleColor: "#F8FAFC",
    bodyColor: "#CBD5E1",
    mutedColor: "#94A3B8",
    accent: "#38BDF8",
    secondaryAccent: "#1D4ED8",
    surfaceBg: "#1E3A5F",
    fontFamily: "Inter, sans-serif",
    decor: "bottom_bar",
  },
  {
    id: "plum",
    name: "Plum",
    bg: "#2E1065",
    titleColor: "#FAF5FF",
    bodyColor: "#E9D5FF",
    mutedColor: "#C084FC",
    accent: "#E879F9",
    secondaryAccent: "#581C87",
    surfaceBg: "#3B0764",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    decor: "corner_geo",
  },
  {
    id: "luxe",
    name: "Luxe",
    bg: "#111827",
    titleColor: "#FEF3C7",
    bodyColor: "#E5E7EB",
    mutedColor: "#9CA3AF",
    accent: "#D97706",
    secondaryAccent: "#F59E0B",
    surfaceBg: "#1F2937",
    fontFamily: "Georgia, serif",
    decor: "lux_gold",
  },
  {
    id: "slate",
    name: "Slate",
    bg: "#1E293B",
    titleColor: "#F8FAFC",
    bodyColor: "#CBD5E1",
    mutedColor: "#94A3B8",
    accent: "#38BDF8",
    secondaryAccent: "#334155",
    surfaceBg: "#334155",
    fontFamily: "Inter, sans-serif",
    decor: "top_stripe",
  },
  {
    id: "geometric",
    name: "Geometric",
    bg: "#FFFFFF",
    titleColor: "#1E1B4B",
    bodyColor: "#312E81",
    mutedColor: "#6366F1",
    accent: "#4F46E5",
    secondaryAccent: "#F97316",
    surfaceBg: "#EEF2FF",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    decor: "corner_geo",
  },
  {
    id: "pop",
    name: "Pop",
    bg: "#FFFDF5",
    titleColor: "#18181B",
    bodyColor: "#27272A",
    mutedColor: "#71717A",
    accent: "#EC4899",
    secondaryAccent: "#FACC15",
    surfaceBg: "#FCE7F3",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    decor: "pop_dots",
  },
  {
    id: "daylight",
    name: "Daylight",
    bg: "#F8FAFC",
    titleColor: "#0F172A",
    bodyColor: "#334155",
    mutedColor: "#64748B",
    accent: "#F59E0B",
    secondaryAccent: "#38BDF8",
    surfaceBg: "#FEF3C7",
    fontFamily: "Inter, sans-serif",
    decor: "top_stripe",
  },
  {
    id: "spearmint",
    name: "Spearmint",
    bg: "#F2FBF7",
    titleColor: "#064E3B",
    bodyColor: "#1F2937",
    mutedColor: "#4B5563",
    accent: "#10B981",
    secondaryAccent: "#A7F3D0",
    surfaceBg: "#D1FAE5",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    decor: "spearmint_band",
  },
  {
    id: "light-gradient",
    name: "Light Gradient",
    bg: "#EFF6FF",
    bgGradient: "linear-gradient(135deg, #FFFFFF 0%, #EFF6FF 55%, #E0E7FF 100%)",
    titleColor: "#0F172A",
    bodyColor: "#334155",
    mutedColor: "#64748B",
    accent: "#2563EB",
    secondaryAccent: "#93C5FD",
    surfaceBg: "#DBEAFE",
    fontFamily: "'Plus Jakarta Sans', Inter, sans-serif",
    decor: "none",
  },
];

export const SLIDE_LAYOUT_OPTIONS: {
  id: SlideLayoutKind;
  label: string;
  desc: string;
}[] = [
  { id: "title", label: "Title slide", desc: "Opening hero title & subtitle" },
  { id: "section", label: "Section header", desc: "Centered chapter divider" },
  { id: "title_body", label: "Title and body", desc: "Heading with main body text" },
  { id: "two_column", label: "Title and two columns", desc: "Side-by-side columns" },
  { id: "title_only", label: "Title only", desc: "Top heading with open canvas" },
  { id: "one_column_text", label: "One column text", desc: "Left column + open media space" },
  { id: "main_point", label: "Main point", desc: "Bold statement focus" },
  { id: "section_desc", label: "Section title & description", desc: "Split title and summary" },
  { id: "caption", label: "Caption", desc: "Bottom caption for full visuals" },
  { id: "big_number", label: "Big number", desc: "Spotlight KPI metric" },
  { id: "blank", label: "Blank", desc: "Empty canvas" },
];

export function getSlideTheme(themeId?: string): SlideTheme {
  if (themeId === "clean-light") return SLIDE_THEMES[0];
  if (themeId === "lux") return SLIDE_THEMES.find((t) => t.id === "luxe")!;
  if (themeId === "midnight-keynote") return SLIDE_THEMES.find((t) => t.id === "slate")!;
  return SLIDE_THEMES.find((t) => t.id === themeId) ?? SLIDE_THEMES[0];
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createSlideFromLayout(
  layout: SlideLayoutKind,
  themeId = "simple-light"
): SlidePage {
  const theme = getSlideTheme(themeId);
  const base: SlidePage = {
    id: uid("slide"),
    layout,
    transition: "none",
    transitionDuration: 0.7,
    animations: [],
    notes: "",
    elements: [],
  };

  switch (layout) {
    case "title":
      base.elements = [
        {
          id: uid("el"),
          type: "text",
          x: 96,
          y: 168,
          width: 768,
          height: 98,
          content: "Click to add title",
          style: {
            fontSize: 52,
            bold: true,
            color: theme.titleColor,
            fontFamily: theme.fontFamily,
            align: "center",
            zIndex: 2,
          },
        },
        {
          id: uid("el"),
          type: "text",
          x: 150,
          y: 280,
          width: 660,
          height: 64,
          content: "Click to add subtitle",
          style: {
            fontSize: 22,
            color: theme.mutedColor,
            fontFamily: theme.fontFamily,
            align: "center",
            zIndex: 2,
          },
        },
      ];
      break;

    case "section":
      base.elements = [
        {
          id: uid("el"),
          type: "text",
          x: 80,
          y: 205,
          width: 800,
          height: 82,
          content: "Section Header",
          style: {
            fontSize: 46,
            bold: true,
            color: theme.titleColor,
            fontFamily: theme.fontFamily,
            align: "center",
            zIndex: 2,
          },
        },
      ];
      break;

    case "title_body":
      base.elements = [
        {
          id: uid("el"),
          type: "text",
          x: 64,
          y: 44,
          width: 832,
          height: 62,
          content: "Click to add title",
          style: {
            fontSize: 34,
            bold: true,
            color: theme.titleColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
        {
          id: uid("el"),
          type: "text",
          x: 64,
          y: 128,
          width: 832,
          height: 344,
          content:
            "• Key takeaway or insight goes here\n\n• Supporting evidence or metric\n\n• Recommended next step for the team",
          style: {
            fontSize: 20,
            color: theme.bodyColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
      ];
      break;

    case "two_column":
      base.elements = [
        {
          id: uid("el"),
          type: "text",
          x: 64,
          y: 44,
          width: 832,
          height: 58,
          content: "Click to add title",
          style: {
            fontSize: 34,
            bold: true,
            color: theme.titleColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
        {
          id: uid("el"),
          type: "shape",
          shapeKind: "rounded",
          x: 64,
          y: 124,
          width: 400,
          height: 348,
          content: "",
          style: { bgColor: theme.surfaceBg, borderRadius: 14, zIndex: 1 },
        },
        {
          id: uid("el"),
          type: "text",
          x: 86,
          y: 146,
          width: 356,
          height: 304,
          content: "Column One\n\nAdd structured points, milestones, or metrics.",
          style: {
            fontSize: 18,
            color: theme.bodyColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
        {
          id: uid("el"),
          type: "shape",
          shapeKind: "rounded",
          x: 496,
          y: 124,
          width: 400,
          height: 348,
          content: "",
          style: { bgColor: theme.surfaceBg, borderRadius: 14, zIndex: 1 },
        },
        {
          id: uid("el"),
          type: "text",
          x: 518,
          y: 146,
          width: 356,
          height: 304,
          content: "Column Two\n\nContrast outcomes, deliverables, or next steps.",
          style: {
            fontSize: 18,
            color: theme.bodyColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
      ];
      break;

    case "title_only":
      base.elements = [
        {
          id: uid("el"),
          type: "text",
          x: 64,
          y: 44,
          width: 832,
          height: 62,
          content: "Click to add title",
          style: {
            fontSize: 34,
            bold: true,
            color: theme.titleColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
      ];
      break;

    case "one_column_text":
      base.elements = [
        {
          id: uid("el"),
          type: "text",
          x: 64,
          y: 52,
          width: 360,
          height: 64,
          content: "Topic Headline",
          style: {
            fontSize: 30,
            bold: true,
            color: theme.titleColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
        {
          id: uid("el"),
          type: "text",
          x: 64,
          y: 132,
          width: 360,
          height: 330,
          content:
            "Place your narrative on the left and insert an image, diagram, or chart in the open right area.",
          style: {
            fontSize: 18,
            color: theme.bodyColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
      ];
      break;

    case "main_point":
      base.elements = [
        {
          id: uid("el"),
          type: "shape",
          shapeKind: "rect",
          x: 80,
          y: 162,
          width: 72,
          height: 6,
          content: "",
          style: { bgColor: theme.accent, borderRadius: 4, zIndex: 1 },
        },
        {
          id: uid("el"),
          type: "text",
          x: 80,
          y: 186,
          width: 800,
          height: 170,
          content: "State your single most compelling takeaway here.",
          style: {
            fontSize: 42,
            bold: true,
            color: theme.titleColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
      ];
      break;

    case "section_desc":
      base.elements = [
        {
          id: uid("el"),
          type: "shape",
          shapeKind: "rect",
          x: 0,
          y: 0,
          width: 410,
          height: 540,
          content: "",
          style: { bgColor: theme.surfaceBg, zIndex: 0 },
        },
        {
          id: uid("el"),
          type: "text",
          x: 52,
          y: 178,
          width: 310,
          height: 110,
          content: "Section Title",
          style: {
            fontSize: 38,
            bold: true,
            color: theme.titleColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
        {
          id: uid("el"),
          type: "text",
          x: 52,
          y: 294,
          width: 310,
          height: 64,
          content: "Subtitle or chapter number",
          style: {
            fontSize: 17,
            color: theme.mutedColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
        {
          id: uid("el"),
          type: "text",
          x: 462,
          y: 188,
          width: 440,
          height: 200,
          content:
            "Provide a clear overview of the section goals, key deliverables, and context for your audience.",
          style: {
            fontSize: 20,
            color: theme.bodyColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
      ];
      break;

    case "caption":
      base.elements = [
        {
          id: uid("el"),
          type: "text",
          x: 64,
          y: 446,
          width: 832,
          height: 54,
          content: "Add a short caption describing the visual above",
          style: {
            fontSize: 18,
            color: theme.mutedColor,
            fontFamily: theme.fontFamily,
            align: "left",
            zIndex: 2,
          },
        },
      ];
      break;

    case "big_number":
      base.elements = [
        {
          id: uid("el"),
          type: "text",
          x: 120,
          y: 132,
          width: 720,
          height: 140,
          content: "94.8%",
          style: {
            fontSize: 100,
            bold: true,
            color: theme.accent,
            fontFamily: theme.fontFamily,
            align: "center",
            zIndex: 2,
          },
        },
        {
          id: uid("el"),
          type: "text",
          x: 150,
          y: 288,
          width: 660,
          height: 70,
          content: "Customer retention rate achieved across Q4 enterprise accounts",
          style: {
            fontSize: 21,
            color: theme.mutedColor,
            fontFamily: theme.fontFamily,
            align: "center",
            zIndex: 2,
          },
        },
      ];
      break;

    case "blank":
    default:
      break;
  }

  return base;
}
