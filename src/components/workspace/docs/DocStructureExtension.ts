import { Extension, Node, mergeAttributes } from "@tiptap/core";
import { Editor } from "@tiptap/react";

export const PageBreakNode = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: 'div[data-type="page-break"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "page-break",
        class:
          "my-8 flex items-center gap-3 select-none print:break-after-page print:my-0 print:border-0",
      }),
      ["span", { class: "h-px flex-1 border-t border-dashed border-slate-300 print:hidden" }],
      [
        "span",
        {
          class:
            "rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 print:hidden",
        },
        "Page break",
      ],
      ["span", { class: "h-px flex-1 border-t border-dashed border-slate-300 print:hidden" }],
    ];
  },
});

export const DocStructureExtension = Extension.create({
  name: "docStructure",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (el) => {
              const val = parseInt(el.getAttribute("data-indent") || "0", 10);
              return Number.isNaN(val) ? 0 : val;
            },
            renderHTML: (attrs) => {
              const level = Number(attrs.indent || 0);
              if (level <= 0) return {};
              return {
                "data-indent": String(level),
                style: `padding-left: ${level * 36}px`,
              };
            },
          },
          spaceBefore: {
            default: null,
            parseHTML: (el) => el.style.marginTop || null,
            renderHTML: (attrs) =>
              attrs.spaceBefore ? { style: `margin-top: ${attrs.spaceBefore}` } : {},
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => el.style.marginBottom || null,
            renderHTML: (attrs) =>
              attrs.spaceAfter ? { style: `margin-bottom: ${attrs.spaceAfter}` } : {},
          },
        },
      },
      {
        types: ["bulletList", "orderedList"],
        attributes: {
          listStyleType: {
            default: null,
            parseHTML: (el) => el.style.listStyleType || null,
            renderHTML: (attrs) =>
              attrs.listStyleType
                ? { style: `list-style-type: ${attrs.listStyleType}` }
                : {},
          },
        },
      },
    ];
  },
});

/* ---------------- Safe Action Helpers (HMR-proof) ---------------- */

export function adjustIndent(editor: Editor, delta: 1 | -1) {
  // Handle nested lists first
  if (editor.isActive("listItem")) {
    if (delta === 1 && editor.can().sinkListItem("listItem")) {
      editor.chain().focus().sinkListItem("listItem").run();
      return;
    }
    if (delta === -1 && editor.can().liftListItem("listItem")) {
      editor.chain().focus().liftListItem("listItem").run();
      return;
    }
  }
  if (editor.isActive("taskItem")) {
    if (delta === 1 && editor.can().sinkListItem("taskItem")) {
      editor.chain().focus().sinkListItem("taskItem").run();
      return;
    }
    if (delta === -1 && editor.can().liftListItem("taskItem")) {
      editor.chain().focus().liftListItem("taskItem").run();
      return;
    }
  }

  // Otherwise indent paragraph/heading nodes directly
  const { state, view } = editor;
  const { from, to } = state.selection;
  let tr = state.tr;
  let changed = false;

  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === "paragraph" || node.type.name === "heading") {
      const current = Number(node.attrs.indent || 0);
      const next = Math.min(8, Math.max(0, current + delta));
      if (next !== current) {
        tr = tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
        changed = true;
      }
      return false;
    }
    return true;
  });

  if (changed) {
    view.dispatch(tr);
    editor.commands.focus();
  }
}

export function setParagraphSpacing(
  editor: Editor,
  patch: { spaceBefore?: string | null; spaceAfter?: string | null }
) {
  const { state, view } = editor;
  const { from, to } = state.selection;
  let tr = state.tr;
  let changed = false;

  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === "paragraph" || node.type.name === "heading") {
      tr = tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...patch });
      changed = true;
      return false;
    }
    return true;
  });

  if (changed) {
    view.dispatch(tr);
    editor.commands.focus();
  }
}

export function applyBulletListStyle(editor: Editor, listStyleType: string) {
  if (!editor.isActive("bulletList")) {
    editor.chain().focus().toggleBulletList().run();
  }
  editor.chain().focus().updateAttributes("bulletList", { listStyleType }).run();
}

export function applyOrderedListStyle(editor: Editor, listStyleType: string) {
  if (!editor.isActive("orderedList")) {
    editor.chain().focus().toggleOrderedList().run();
  }
  editor.chain().focus().updateAttributes("orderedList", { listStyleType }).run();
}

export function insertPageBreak(editor: Editor) {
  editor.chain().focus().insertContent({ type: "pageBreak" }).run();
}

/* ---------------- Paint Format Capture & Apply ---------------- */

export interface PaintedFormat {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color: string | null;
  highlight: string | null;
  fontFamily: string | null;
  fontSize: string | null;
  fontWeight: string | null;
  letterSpacing: string | null;
  textTransform: string | null;
}

export function captureFormatMarks(editor: Editor): PaintedFormat {
  const ts = editor.getAttributes("textStyle");
  const hl = editor.getAttributes("highlight");
  return {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    color: (ts.color as string) || null,
    highlight: (hl.color as string) || null,
    fontFamily: (ts.fontFamily as string) || null,
    fontSize: (ts.fontSize as string) || null,
    fontWeight: (ts.fontWeight as string) || null,
    letterSpacing: (ts.letterSpacing as string) || null,
    textTransform: (ts.textTransform as string) || null,
  };
}

export function applyFormatMarks(editor: Editor, fmt: PaintedFormat) {
  const chain = editor.chain().focus().unsetAllMarks();
  if (fmt.bold) chain.setBold();
  if (fmt.italic) chain.setItalic();
  if (fmt.underline) chain.setUnderline();
  if (fmt.strike) chain.setStrike();
  if (fmt.highlight) chain.setHighlight({ color: fmt.highlight });

  const textStylePatch: Record<string, string> = {};
  if (fmt.color) textStylePatch.color = fmt.color;
  if (fmt.fontFamily) textStylePatch.fontFamily = fmt.fontFamily;
  if (fmt.fontSize) textStylePatch.fontSize = fmt.fontSize;
  if (fmt.fontWeight) textStylePatch.fontWeight = fmt.fontWeight;
  if (fmt.letterSpacing) textStylePatch.letterSpacing = fmt.letterSpacing;
  if (fmt.textTransform) textStylePatch.textTransform = fmt.textTransform;

  if (Object.keys(textStylePatch).length > 0) {
    chain.setMark("textStyle", textStylePatch);
  }
  chain.run();
}

/* ---------------- Spelling & Grammar Quick Audit ---------------- */

export interface GrammarSuggestion {
  id: string;
  issue: string;
  original: string;
  suggestion: string;
}

const COMMON_TYPOS: Record<string, string> = {
  teh: "the",
  recieve: "receive",
  seperate: "separate",
  occured: "occurred",
  definately: "definitely",
  untill: "until",
  wich: "which",
  thier: "their",
  acheive: "achieve",
  beleive: "believe",
  goverment: "government",
  enviroment: "environment",
  recomend: "recommend",
  availble: "available",
  feautre: "feature",
  documnet: "document",
};

export function runSpellGrammarAudit(plainText: string): GrammarSuggestion[] {
  const findings: GrammarSuggestion[] = [];

  // Repeated consecutive words (e.g., "the the")
  const dupRegex = /\b([A-Za-z]+)\s+\1\b/gi;
  let m: RegExpExecArray | null;
  while ((m = dupRegex.exec(plainText)) !== null) {
    findings.push({
      id: `dup-${m.index}`,
      issue: "Repeated word",
      original: m[0],
      suggestion: m[1],
    });
  }

  // Double spaces
  if (/  +/.test(plainText)) {
    findings.push({
      id: "double-space",
      issue: "Extra whitespace",
      original: "  ",
      suggestion: " ",
    });
  }

  // Common misspellings
  const wordRegex = /\b([A-Za-z]+)\b/g;
  const seen = new Set<string>();
  while ((m = wordRegex.exec(plainText)) !== null) {
    const lower = m[1].toLowerCase();
    if (COMMON_TYPOS[lower] && !seen.has(lower)) {
      seen.add(lower);
      findings.push({
        id: `typo-${lower}`,
        issue: "Possible spelling error",
        original: m[1],
        suggestion: COMMON_TYPOS[lower],
      });
    }
  }

  return findings;
}
