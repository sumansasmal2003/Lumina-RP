import { WhiteboardElement, WhiteboardPoint } from "@/types/workspace";

export const WB_STROKE_COLORS = [
  "#0F172A",
  "#2563EB",
  "#059669",
  "#D97706",
  "#DC2626",
  "#7C3AED",
  "#64748B",
];

export const WB_FILL_COLORS = [
  "transparent",
  "#FFFFFF",
  "#DBEAFE",
  "#DCFCE7",
  "#FEF3C7",
  "#FEE2E2",
  "#EDE9FE",
  "#F1F5F9",
];

export const STICKY_COLORS = [
  "#FEF3C7", // Warm Yellow
  "#DBEAFE", // Soft Blue
  "#DCFCE7", // Mint
  "#FCE7F3", // Rose
  "#EDE9FE", // Lavender
  "#FFEDD5", // Peach
];

export function uid(prefix = "wb"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function pointsToSvgPath(points: WhiteboardPoint[] = []): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y} L ${points[0].x + 0.5} ${points[0].y + 0.5}`;
  }
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x} ${points[i].y}, ${midX} ${midY}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

export function getElementBounds(el: WhiteboardElement): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if ((el.type === "path" || el.type === "line" || el.type === "arrow") && el.points?.length) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of el.points) {
      const gx = el.x + p.x;
      const gy = el.y + p.y;
      if (gx < minX) minX = gx;
      if (gy < minY) minY = gy;
      if (gx > maxX) maxX = gx;
      if (gy > maxY) maxY = gy;
    }
    return { minX, minY, maxX, maxY };
  }

  return {
    minX: Math.min(el.x, el.x + el.width),
    minY: Math.min(el.y, el.y + el.height),
    maxX: Math.max(el.x, el.x + el.width),
    maxY: Math.max(el.y, el.y + el.height),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Build a self-contained SVG string covering all elements on the canvas. */
export function buildWhiteboardSvg(elements: WhiteboardElement[]): {
  svg: string;
  width: number;
  height: number;
} {
  if (elements.length === 0) {
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><rect width="800" height="500" fill="#FFFFFF"/></svg>`,
      width: 800,
      height: 500,
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const b = getElementBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }

  const pad = 48;
  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(320, Math.ceil(maxX - minX + pad * 2));
  const vh = Math.max(200, Math.ceil(maxY - minY + pad * 2));

  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  const parts: string[] = [];

  for (const el of sorted) {
    const dash = el.dashed ? ` stroke-dasharray="8 6"` : "";
    const op = ` opacity="${el.opacity ?? 1}"`;

    if (el.type === "path" && el.points?.length) {
      const globalPts = el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }));
      parts.push(
        `<path d="${pointsToSvgPath(globalPts)}" fill="none" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${op}/>`
      );
    } else if ((el.type === "line" || el.type === "arrow") && el.points && el.points.length >= 2) {
      const p0 = { x: el.x + el.points[0].x, y: el.y + el.points[0].y };
      const p1 = { x: el.x + el.points[1].x, y: el.y + el.points[1].y };
      parts.push(
        `<line x1="${p0.x}" y1="${p0.y}" x2="${p1.x}" y2="${p1.y}" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linecap="round"${dash}${op}/>`
      );
      if (el.type === "arrow") {
        const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const headLen = Math.max(12, el.strokeWidth * 4.5);
        const ax = p1.x - headLen * Math.cos(angle - Math.PI / 6);
        const ay = p1.y - headLen * Math.sin(angle - Math.PI / 6);
        const bx = p1.x - headLen * Math.cos(angle + Math.PI / 6);
        const by = p1.y - headLen * Math.sin(angle + Math.PI / 6);
        parts.push(
          `<polygon points="${p1.x},${p1.y} ${ax},${ay} ${bx},${by}" fill="${el.strokeColor}"${op}/>`
        );
      }
    } else if (el.type === "rect" || el.type === "rounded" || el.type === "sticky") {
      const rx = el.type === "rounded" ? 14 : el.type === "sticky" ? 8 : 2;
      const fill = el.fillColor === "transparent" ? "none" : el.fillColor;
      const stroke = el.type === "sticky" ? "#CBD5E1" : el.strokeColor;
      const sw = el.type === "sticky" ? 1 : el.strokeWidth;
      parts.push(
        `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash}${op}/>`
      );
      if (el.text) {
        const lines = el.text.split("\n");
        const fs = el.fontSize || (el.type === "sticky" ? 15 : 14);
        const startY =
          el.type === "sticky"
            ? el.y + 28
            : el.y + el.height / 2 - ((lines.length - 1) * (fs * 1.35)) / 2 + fs * 0.35;
        const anchor = el.type === "sticky" ? "start" : "middle";
        const tx = el.type === "sticky" ? el.x + 14 : el.x + el.width / 2;
        lines.forEach((line, idx) => {
          parts.push(
            `<text x="${tx}" y="${startY + idx * fs * 1.35}" text-anchor="${anchor}" fill="#0F172A" font-family="Inter, Arial, sans-serif" font-size="${fs}" font-weight="${
              el.type === "sticky" ? "500" : "600"
            }">${escapeXml(line)}</text>`
          );
        });
      }
    } else if (el.type === "ellipse") {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const fill = el.fillColor === "transparent" ? "none" : el.fillColor;
      parts.push(
        `<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${fill}" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}"${dash}${op}/>`
      );
      if (el.text) {
        parts.push(
          `<text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#0F172A" font-family="Inter, Arial, sans-serif" font-size="${el.fontSize || 14}" font-weight="600">${escapeXml(el.text)}</text>`
        );
      }
    } else if (el.type === "diamond") {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const pts = `${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}`;
      const fill = el.fillColor === "transparent" ? "none" : el.fillColor;
      parts.push(
        `<polygon points="${pts}" fill="${fill}" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}"${dash}${op}/>`
      );
      if (el.text) {
        parts.push(
          `<text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#0F172A" font-family="Inter, Arial, sans-serif" font-size="${el.fontSize || 13}" font-weight="600">${escapeXml(el.text)}</text>`
        );
      }
    } else if (el.type === "text" && el.text) {
      const fs = el.fontSize || 18;
      el.text.split("\n").forEach((line, idx) => {
        parts.push(
          `<text x="${el.x + 4}" y="${el.y + fs + idx * fs * 1.3}" fill="${el.strokeColor}" font-family="Inter, Arial, sans-serif" font-size="${fs}" font-weight="600">${escapeXml(line)}</text>`
        );
      });
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}"><rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#FFFFFF"/>${parts.join("")}</svg>`;
  return { svg, width: vw, height: vh };
}

/** Rasterize the board SVG into a crisp 2x PNG data URL. */
export async function exportWhiteboardToPngDataUrl(
  elements: WhiteboardElement[]
): Promise<string> {
  const { svg, width, height } = buildWhiteboardSvg(elements);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(3600, width * scale);
      canvas.height = Math.min(2400, height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("PNG render failed"));
    };
    img.src = url;
  });
}

/* ---------------- Built-In Starter Templates ---------------- */

export type WhiteboardTemplateId = "blank" | "flowchart" | "brainstorm" | "architecture";

export const WHITEBOARD_TEMPLATES: {
  id: WhiteboardTemplateId;
  label: string;
  desc: string;
}[] = [
  { id: "blank", label: "Blank Canvas", desc: "Start with a clean infinite board" },
  { id: "flowchart", label: "Decision Flowchart", desc: "Start, decision branch, and outcomes" },
  { id: "brainstorm", label: "Sticky Brainstorm", desc: "4-column ideation sticky board" },
  { id: "architecture", label: "System Architecture", desc: "Client, API, DB & Cloud diagram" },
];

export function createTemplateElements(template: WhiteboardTemplateId): WhiteboardElement[] {
  if (template === "flowchart") {
    return [
      {
        id: uid("f"),
        type: "ellipse",
        x: 340,
        y: 60,
        width: 160,
        height: 68,
        text: "Start Flow",
        strokeColor: "#2563EB",
        fillColor: "#DBEAFE",
        strokeWidth: 2,
        opacity: 1,
        fontSize: 15,
        zIndex: 1,
      },
      {
        id: uid("f"),
        type: "arrow",
        x: 420,
        y: 128,
        width: 0,
        height: 54,
        points: [
          { x: 0, y: 0 },
          { x: 0, y: 52 },
        ],
        strokeColor: "#475569",
        fillColor: "transparent",
        strokeWidth: 2,
        opacity: 1,
        zIndex: 2,
      },
      {
        id: uid("f"),
        type: "diamond",
        x: 330,
        y: 184,
        width: 180,
        height: 112,
        text: "Approved?",
        strokeColor: "#D97706",
        fillColor: "#FEF3C7",
        strokeWidth: 2,
        opacity: 1,
        fontSize: 14,
        zIndex: 3,
      },
      {
        id: uid("f"),
        type: "arrow",
        x: 510,
        y: 240,
        width: 90,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 88, y: 0 },
        ],
        strokeColor: "#059669",
        fillColor: "transparent",
        strokeWidth: 2,
        opacity: 1,
        zIndex: 4,
      },
      {
        id: uid("f"),
        type: "rounded",
        x: 602,
        y: 206,
        width: 180,
        height: 68,
        text: "Ship to Production",
        strokeColor: "#059669",
        fillColor: "#DCFCE7",
        strokeWidth: 2,
        opacity: 1,
        fontSize: 14,
        zIndex: 5,
      },
      {
        id: uid("f"),
        type: "arrow",
        x: 330,
        y: 240,
        width: -90,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: -88, y: 0 },
        ],
        strokeColor: "#DC2626",
        fillColor: "transparent",
        strokeWidth: 2,
        opacity: 1,
        zIndex: 6,
      },
      {
        id: uid("f"),
        type: "rounded",
        x: 60,
        y: 206,
        width: 178,
        height: 68,
        text: "Revise & Retest",
        strokeColor: "#DC2626",
        fillColor: "#FEE2E2",
        strokeWidth: 2,
        opacity: 1,
        fontSize: 14,
        zIndex: 7,
      },
    ];
  }

  if (template === "brainstorm") {
    return [
      {
        id: uid("b"),
        type: "text",
        x: 80,
        y: 44,
        width: 360,
        height: 40,
        text: "Sprint Brainstorm Board",
        strokeColor: "#0F172A",
        fillColor: "transparent",
        strokeWidth: 2,
        opacity: 1,
        fontSize: 24,
        zIndex: 1,
      },
      {
        id: uid("b"),
        type: "sticky",
        x: 80,
        y: 110,
        width: 190,
        height: 165,
        text: "User Goals\n\nFaster onboarding & instant templates",
        strokeColor: "#0F172A",
        fillColor: "#FEF3C7",
        strokeWidth: 1,
        opacity: 1,
        fontSize: 14,
        zIndex: 2,
      },
      {
        id: uid("b"),
        type: "sticky",
        x: 295,
        y: 110,
        width: 190,
        height: 165,
        text: "Quick Wins\n\nKeyboard shortcuts & PNG export",
        strokeColor: "#0F172A",
        fillColor: "#DBEAFE",
        strokeWidth: 1,
        opacity: 1,
        fontSize: 14,
        zIndex: 3,
      },
      {
        id: uid("b"),
        type: "sticky",
        x: 510,
        y: 110,
        width: 190,
        height: 165,
        text: "Risks\n\nKeep mobile touch gestures smooth",
        strokeColor: "#0F172A",
        fillColor: "#FCE7F3",
        strokeWidth: 1,
        opacity: 1,
        fontSize: 14,
        zIndex: 4,
      },
      {
        id: uid("b"),
        type: "sticky",
        x: 725,
        y: 110,
        width: 190,
        height: 165,
        text: "Next Actions\n\nReview prototype in Friday sync",
        strokeColor: "#0F172A",
        fillColor: "#DCFCE7",
        strokeWidth: 1,
        opacity: 1,
        fontSize: 14,
        zIndex: 5,
      },
    ];
  }

  if (template === "architecture") {
    return [
      {
        id: uid("a"),
        type: "rounded",
        x: 80,
        y: 160,
        width: 180,
        height: 90,
        text: "Next.js Web Client",
        strokeColor: "#2563EB",
        fillColor: "#DBEAFE",
        strokeWidth: 2,
        opacity: 1,
        fontSize: 14,
        zIndex: 1,
      },
      {
        id: uid("a"),
        type: "arrow",
        x: 260,
        y: 205,
        width: 84,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 82, y: 0 },
        ],
        strokeColor: "#475569",
        fillColor: "transparent",
        strokeWidth: 2,
        opacity: 1,
        zIndex: 2,
      },
      {
        id: uid("a"),
        type: "rounded",
        x: 346,
        y: 160,
        width: 180,
        height: 90,
        text: "API Routes & Auth",
        strokeColor: "#7C3AED",
        fillColor: "#EDE9FE",
        strokeWidth: 2,
        opacity: 1,
        fontSize: 14,
        zIndex: 3,
      },
      {
        id: uid("a"),
        type: "arrow",
        x: 526,
        y: 205,
        width: 84,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 82, y: 0 },
        ],
        strokeColor: "#475569",
        fillColor: "transparent",
        strokeWidth: 2,
        opacity: 1,
        zIndex: 4,
      },
      {
        id: uid("a"),
        type: "rounded",
        x: 612,
        y: 160,
        width: 180,
        height: 90,
        text: "MongoDB Atlas",
        strokeColor: "#059669",
        fillColor: "#DCFCE7",
        strokeWidth: 2,
        opacity: 1,
        fontSize: 14,
        zIndex: 5,
      },
    ];
  }

  return [];
}
