import { Extension } from "@tiptap/core";

export interface FontOption {
  name: string;
  value: string;
  category: "Sans" | "Serif" | "Mono" | "Display";
  google?: boolean;
}

export const FONT_CATALOG: FontOption[] = [
  // Sans-Serif
  { name: "Plus Jakarta Sans", value: "'Plus Jakarta Sans', sans-serif", category: "Sans", google: true },
  { name: "Inter", value: "'Inter', sans-serif", category: "Sans", google: true },
  { name: "Roboto", value: "'Roboto', sans-serif", category: "Sans", google: true },
  { name: "Open Sans", value: "'Open Sans', sans-serif", category: "Sans", google: true },
  { name: "Lato", value: "'Lato', sans-serif", category: "Sans", google: true },
  { name: "Montserrat", value: "'Montserrat', sans-serif", category: "Sans", google: true },
  { name: "Poppins", value: "'Poppins', sans-serif", category: "Sans", google: true },
  { name: "DM Sans", value: "'DM Sans', sans-serif", category: "Sans", google: true },
  { name: "Nunito", value: "'Nunito', sans-serif", category: "Sans", google: true },
  { name: "Work Sans", value: "'Work Sans', sans-serif", category: "Sans", google: true },
  { name: "Raleway", value: "'Raleway', sans-serif", category: "Sans", google: true },
  { name: "Arial", value: "Arial, Helvetica, sans-serif", category: "Sans" },
  { name: "Verdana", value: "Verdana, Geneva, sans-serif", category: "Sans" },

  // Serif
  { name: "Merriweather", value: "'Merriweather', serif", category: "Serif", google: true },
  { name: "Playfair Display", value: "'Playfair Display', serif", category: "Serif", google: true },
  { name: "Lora", value: "'Lora', serif", category: "Serif", google: true },
  { name: "PT Serif", value: "'PT Serif', serif", category: "Serif", google: true },
  { name: "EB Garamond", value: "'EB Garamond', serif", category: "Serif", google: true },
  { name: "Libre Baskerville", value: "'Libre Baskerville', serif", category: "Serif", google: true },
  { name: "Crimson Pro", value: "'Crimson Pro', serif", category: "Serif", google: true },
  { name: "Georgia", value: "Georgia, serif", category: "Serif" },
  { name: "Times New Roman", value: "'Times New Roman', Times, serif", category: "Serif" },

  // Monospace
  { name: "JetBrains Mono", value: "'JetBrains Mono', monospace", category: "Mono", google: true },
  { name: "Fira Code", value: "'Fira Code', monospace", category: "Mono", google: true },
  { name: "Source Code Pro", value: "'Source Code Pro', monospace", category: "Mono", google: true },
  { name: "IBM Plex Mono", value: "'IBM Plex Mono', monospace", category: "Mono", google: true },
  { name: "Courier New", value: "'Courier New', Courier, monospace", category: "Mono" },

  // Display & Handwriting
  { name: "Oswald", value: "'Oswald', sans-serif", category: "Display", google: true },
  { name: "Bebas Neue", value: "'Bebas Neue', sans-serif", category: "Display", google: true },
  { name: "Caveat", value: "'Caveat', cursive", category: "Display", google: true },
  { name: "Dancing Script", value: "'Dancing Script', cursive", category: "Display", google: true },
  { name: "Pacifico", value: "'Pacifico', cursive", category: "Display", google: true },
];

const loadedFonts = new Set<string>();

/** Injects the curated Google Fonts stylesheet once (browsers lazy-download woff2 only on render). */
export function ensureCatalogFontsLoaded() {
  if (typeof document === "undefined") return;
  const id = "worksuite-google-fonts-catalog";
  if (document.getElementById(id)) return;

  const families = FONT_CATALOG.filter((f) => f.google)
    .map((f) => `family=${encodeURIComponent(f.name)}:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400`)
    .join("&");

  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  document.head.appendChild(link);
}

/** Dynamically loads any arbitrary Google Font by name (e.g. "Space Grotesk", "Syne"). */
export function loadCustomGoogleFont(fontName: string) {
  if (typeof document === "undefined") return;
  const clean = fontName.trim();
  if (!clean || loadedFonts.has(clean.toLowerCase())) return;
  loadedFonts.add(clean.toLowerCase());

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
    clean
  )}:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&display=swap`;
  document.head.appendChild(link);
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    typographyExtras: {
      setFontWeight: (weight: string) => ReturnType;
      unsetFontWeight: () => ReturnType;
      setLetterSpacing: (spacing: string) => ReturnType;
      unsetLetterSpacing: () => ReturnType;
      setTextTransform: (transform: string) => ReturnType;
      unsetTextTransform: () => ReturnType;
    };
  }
}

export const TypographyExtras = Extension.create({
  name: "typographyExtras",

  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontWeight: {
            default: null,
            parseHTML: (el) => el.style.fontWeight || null,
            renderHTML: (attrs) =>
              attrs.fontWeight ? { style: `font-weight: ${attrs.fontWeight}` } : {},
          },
          letterSpacing: {
            default: null,
            parseHTML: (el) => el.style.letterSpacing || null,
            renderHTML: (attrs) =>
              attrs.letterSpacing ? { style: `letter-spacing: ${attrs.letterSpacing}` } : {},
          },
          textTransform: {
            default: null,
            parseHTML: (el) => el.style.textTransform || null,
            renderHTML: (attrs) =>
              attrs.textTransform ? { style: `text-transform: ${attrs.textTransform}` } : {},
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setFontWeight:
        (weight) =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontWeight: weight }).run(),
      unsetFontWeight:
        () =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontWeight: null }).removeEmptyTextStyle().run(),

      setLetterSpacing:
        (spacing) =>
        ({ chain }) =>
          chain().setMark("textStyle", { letterSpacing: spacing }).run(),
      unsetLetterSpacing:
        () =>
        ({ chain }) =>
          chain().setMark("textStyle", { letterSpacing: null }).removeEmptyTextStyle().run(),

      setTextTransform:
        (transform) =>
        ({ chain }) =>
          chain().setMark("textStyle", { textTransform: transform }).run(),
      unsetTextTransform:
        () =>
        ({ chain }) =>
          chain().setMark("textStyle", { textTransform: null }).removeEmptyTextStyle().run(),
    };
  },
});
