"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  Circle,
  Cloud,
  Copy,
  Diamond,
  Download,
  Eraser,
  FileText,
  Grid,
  Hand,
  Highlighter,
  Loader2,
  Maximize,
  Minus,
  MousePointer2,
  PenTool,
  Plus,
  Redo2,
  Square,
  Star,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useAutosave } from "@/hooks/useAutosave";
import { Tooltip } from "@/components/ui/Primitives";
import {
  STICKY_COLORS,
  WB_FILL_COLORS,
  WB_STROKE_COLORS,
  WHITEBOARD_TEMPLATES,
  WhiteboardTemplateId,
  buildWhiteboardSvg,
  createTemplateElements,
  exportWhiteboardToPngDataUrl,
  getElementBounds,
  pointsToSvgPath,
  uid,
} from "@/components/workspace/whiteboard/whiteboardUtils";
import {
  DocRecord,
  WhiteboardElement,
  WhiteboardRecord,
  WhiteboardTool,
} from "@/types/workspace";

interface WhiteboardViewProps {
  onExportedDoc?: (doc: DocRecord, openNow?: boolean) => void;
}

export function WhiteboardView({ onExportedDoc }: WhiteboardViewProps) {
  const [boards, setBoards] = useState<WhiteboardRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);

  // Active Board Editable State
  const [title, setTitle] = useState("Untitled Whiteboard");
  const [starred, setStarred] = useState(false);
  const [background, setBackground] = useState<"dots" | "grid" | "blank">("dots");
  const [elements, setElements] = useState<WhiteboardElement[]>([]);
  const [hydratedId, setHydratedId] = useState<string | null>(null);

  // History Stacks
  const [past, setPast] = useState<WhiteboardElement[][]>([]);
  const [future, setFuture] = useState<WhiteboardElement[][]>([]);

  // Tool & Style Defaults
  const [tool, setTool] = useState<WhiteboardTool>("select");
  const [strokeColor, setStrokeColor] = useState("#0F172A");
  const [fillColor, setFillColor] = useState("#DBEAFE");
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [dashed, setDashed] = useState(false);

  // Selection, Editing & Viewport Camera
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  // Menus & Toasts
  const [boardsMenuOpen, setBoardsMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [sendingToDoc, setSendingToDoc] = useState(false);
  const [toast, setToast] = useState<{ text: string; doc?: DocRecord } | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<{
    kind: "pan" | "draw" | "move" | "resize";
    handle?: "nw" | "ne" | "sw" | "se";
    elId?: string;
    startClientX: number;
    startClientY: number;
    startWorldX: number;
    startWorldY: number;
    origPanX: number;
    origPanY: number;
    origEl?: WhiteboardElement;
    snapshotPushed: boolean;
  } | null>(null);

  const showToast = (text: string, doc?: DocRecord) => {
    setToast({ text, doc });
    setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 4200);
  };

  /* ---------------- Load Boards & Auto-Create First Board ---------------- */

  const createNewBoard = useCallback(async (template: WhiteboardTemplateId = "blank") => {
    const tmpl = WHITEBOARD_TEMPLATES.find((t) => t.id === template);
    const res = await fetch("/api/whiteboards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: template === "blank" ? "Untitled Whiteboard" : tmpl?.label || "Whiteboard",
        background: "dots",
        elements: createTemplateElements(template),
      }),
    });
    if (res.ok) {
      const { board } = await res.json();
      setBoards((prev) => [board, ...prev]);
      setActiveBoardId(board._id);
      setBoardsMenuOpen(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/whiteboards")
      .then((r) => (r.ok ? r.json() : { boards: [] }))
      .then(async (data) => {
        if (!mounted) return;
        const list: WhiteboardRecord[] = Array.isArray(data.boards) ? data.boards : [];
        if (list.length > 0) {
          setBoards(list);
          setActiveBoardId(list[0]._id);
        } else {
          await createNewBoard("flowchart");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [createNewBoard]);

  // Hydrate editor when switching boards
  useEffect(() => {
    const found = boards.find((b) => b._id === activeBoardId);
    if (!found || found._id === hydratedId) return;
    setTitle(found.title || "Untitled Whiteboard");
    setStarred(Boolean(found.starred));
    setBackground(found.background || "dots");
    setElements(Array.isArray(found.elements) ? found.elements : []);
    setPast([]);
    setFuture([]);
    setSelectedId(null);
    setEditingId(null);
    setPan({ x: 0, y: 0 });
    setZoom(1);
    setHydratedId(found._id);
  }, [boards, activeBoardId, hydratedId]);

  /* ---------------- Autosave ---------------- */

  const savePayload = useMemo(
    () => ({ id: hydratedId, title, starred, background, elements }),
    [hydratedId, title, starred, background, elements]
  );

  const persistBoard = useCallback(async (data: typeof savePayload) => {
    if (!data.id) return;
    const res = await fetch(`/api/whiteboards/${data.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: data.title,
        starred: data.starred,
        background: data.background,
        elements: data.elements,
      }),
    });
    if (!res.ok) throw new Error("Save failed");
    const { board } = await res.json();
    if (board) {
      setBoards((prev) => prev.map((b) => (b._id === board._id ? board : b)));
    }
  }, []);

  const saveStatus = useAutosave(savePayload, persistBoard, 900);

  /* ---------------- History & Element Helpers ---------------- */

  const commitElements = useCallback(
    (updater: (prev: WhiteboardElement[]) => WhiteboardElement[], record = true) => {
      setElements((prev) => {
        if (record) {
          setPast((h) => [...h.slice(-39), prev]);
          setFuture([]);
        }
        return updater(prev);
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const prev = prevPast[prevPast.length - 1];
      setFuture((f) => [elements, ...f]);
      setElements(prev);
      return prevPast.slice(0, -1);
    });
  }, [elements]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p, elements]);
      setElements(next);
      return prevFuture.slice(1);
    });
  }, [elements]);

  const selectedEl = useMemo(
    () => elements.find((e) => e.id === selectedId) ?? null,
    [elements, selectedId]
  );

  const updateSelected = useCallback(
    (patch: Partial<WhiteboardElement>, record = true) => {
      if (!selectedId) return;
      commitElements(
        (prev) => prev.map((el) => (el.id === selectedId ? { ...el, ...patch } : el)),
        record
      );
    },
    [selectedId, commitElements]
  );

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    commitElements((prev) => prev.filter((el) => el.id !== selectedId), true);
    setSelectedId(null);
    setEditingId(null);
  }, [selectedId, commitElements]);

  const duplicateSelected = useCallback(() => {
    if (!selectedEl) return;
    const copy: WhiteboardElement = {
      ...selectedEl,
      id: uid("el"),
      x: selectedEl.x + 28,
      y: selectedEl.y + 28,
      points: selectedEl.points ? selectedEl.points.map((p) => ({ ...p })) : undefined,
      zIndex: elements.length + 2,
    };
    commitElements((prev) => [...prev, copy], true);
    setSelectedId(copy.id);
  }, [selectedEl, elements.length, commitElements]);

  const fitToContent = useCallback(() => {
    const box = stageRef.current;
    if (!box || elements.length === 0) {
      setPan({ x: 0, y: 0 });
      setZoom(1);
      return;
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
    const contentW = Math.max(120, maxX - minX);
    const contentH = Math.max(120, maxY - minY);
    const nextZoom = Math.max(
      0.35,
      Math.min(1.25, (box.clientWidth - 160) / contentW, (box.clientHeight - 160) / contentH)
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setZoom(Number(nextZoom.toFixed(2)));
    setPan({
      x: Math.round(box.clientWidth / 2 - cx * nextZoom),
      y: Math.round(box.clientHeight / 2 - cy * nextZoom),
    });
  }, [elements]);

  /* ---------------- Keyboard Shortcuts ---------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (mod && key === "y") {
        e.preventDefault();
        handleRedo();
      } else if (mod && key === "d" && selectedId) {
        e.preventDefault();
        duplicateSelected();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        deleteSelected();
      } else if (key === "v") setTool("select");
      else if (key === "h") setTool("hand");
      else if (key === "p") setTool("pen");
      else if (key === "s") setTool("sticky");
      else if (key === "t") setTool("text");
      else if (key === "r") setTool("rect");
      else if (key === "o") setTool("ellipse");
      else if (key === "a") setTool("arrow");
      else if (key === "l") setTool("line");
      else if (key === "e") setTool("eraser");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, handleUndo, handleRedo, duplicateSelected, deleteSelected]);

  /* ---------------- Coordinate & Pointer Handlers ---------------- */

  const toWorld = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.round((clientX - rect.left - pan.x) / zoom),
      y: Math.round((clientY - rect.top - pan.y) / zoom),
    };
  };

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setBoardsMenuOpen(false);
    setExportMenuOpen(false);

    // Middle click or Hand tool pans canvas
    if (tool === "hand" || e.button === 1) {
      interactionRef.current = {
        kind: "pan",
        startClientX: e.clientX,
        startClientY: e.clientY,
        startWorldX: 0,
        startWorldY: 0,
        origPanX: pan.x,
        origPanY: pan.y,
        snapshotPushed: false,
      };
      return;
    }

    if (tool === "select" || tool === "eraser") {
      setSelectedId(null);
      setEditingId(null);
      return;
    }

    const pt = toWorld(e.clientX, e.clientY);
    const nextZ = elements.length + 2;

    // One-click Sticky Note or Text placement
    if (tool === "sticky" || tool === "text") {
      const fresh: WhiteboardElement =
        tool === "sticky"
          ? {
              id: uid("sticky"),
              type: "sticky",
              x: pt.x - 95,
              y: pt.y - 80,
              width: 190,
              height: 165,
              text: "",
              strokeColor: "#0F172A",
              fillColor:
                STICKY_COLORS.includes(fillColor) ? fillColor : STICKY_COLORS[0],
              strokeWidth: 1,
              opacity: 1,
              fontSize: 14,
              zIndex: nextZ,
            }
          : {
              id: uid("text"),
              type: "text",
              x: pt.x,
              y: pt.y - 16,
              width: 240,
              height: 44,
              text: "",
              strokeColor,
              fillColor: "transparent",
              strokeWidth: 2,
              opacity: 1,
              fontSize: 18,
              zIndex: nextZ,
            };

      commitElements((prev) => [...prev, fresh], true);
      setSelectedId(fresh.id);
      setEditingId(fresh.id);
      setTool("select");
      return;
    }

    // Drag-to-draw Freehand / Shapes / Lines / Arrows
    const isFreehand = tool === "pen" || tool === "highlighter";
    const isLine = tool === "line" || tool === "arrow";

    const newEl: WhiteboardElement = {
      id: uid(tool),
      type: isFreehand ? "path" : tool,
      x: pt.x,
      y: pt.y,
      width: 0,
      height: 0,
      points: isFreehand || isLine ? [{ x: 0, y: 0 }, ...(isLine ? [{ x: 1, y: 1 }] : [])] : undefined,
      text: "",
      strokeColor: tool === "highlighter" ? "#FACC15" : strokeColor,
      fillColor: isFreehand || isLine ? "transparent" : fillColor,
      strokeWidth: tool === "highlighter" ? 16 : strokeWidth,
      opacity: tool === "highlighter" ? 0.42 : 1,
      fontSize: 14,
      dashed: isFreehand ? false : dashed,
      zIndex: nextZ,
    };

    commitElements((prev) => [...prev, newEl], true);
    setSelectedId(isFreehand ? null : newEl.id);
    setEditingId(null);

    interactionRef.current = {
      kind: "draw",
      elId: newEl.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWorldX: pt.x,
      startWorldY: pt.y,
      origPanX: pan.x,
      origPanY: pan.y,
      snapshotPushed: true,
    };
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const inter = interactionRef.current;
      if (!inter) return;

      if (inter.kind === "pan") {
        setPan({
          x: inter.origPanX + (e.clientX - inter.startClientX),
          y: inter.origPanY + (e.clientY - inter.startClientY),
        });
        return;
      }

      const dx = (e.clientX - inter.startClientX) / zoom;
      const dy = (e.clientY - inter.startClientY) / zoom;

      if (inter.kind === "draw" && inter.elId) {
        setElements((prev) =>
          prev.map((el) => {
            if (el.id !== inter.elId) return el;

            if (el.type === "path") {
              const pts = el.points || [];
              const last = pts[pts.length - 1];
              const nx = Math.round(dx);
              const ny = Math.round(dy);
              if (last && Math.hypot(nx - last.x, ny - last.y) < 3) return el;
              return { ...el, points: [...pts, { x: nx, y: ny }] };
            }

            if (el.type === "line" || el.type === "arrow") {
              return {
                ...el,
                width: Math.round(dx),
                height: Math.round(dy),
                points: [
                  { x: 0, y: 0 },
                  { x: Math.round(dx), y: Math.round(dy) },
                ],
              };
            }

            // Box shapes support dragging in any quadrant
            const nextX = dx < 0 ? Math.round(inter.startWorldX + dx) : inter.startWorldX;
            const nextY = dy < 0 ? Math.round(inter.startWorldY + dy) : inter.startWorldY;
            return {
              ...el,
              x: nextX,
              y: nextY,
              width: Math.max(12, Math.round(Math.abs(dx))),
              height: Math.max(12, Math.round(Math.abs(dy))),
            };
          })
        );
        return;
      }

      if (inter.kind === "move" && inter.elId && inter.origEl) {
        const recordOnce = !inter.snapshotPushed;
        if (recordOnce) inter.snapshotPushed = true;
        commitElements(
          (prev) =>
            prev.map((el) =>
              el.id === inter.elId
                ? {
                    ...el,
                    x: Math.round(inter.origEl!.x + dx),
                    y: Math.round(inter.origEl!.y + dy),
                  }
                : el
            ),
          recordOnce
        );
        return;
      }

      if (inter.kind === "resize" && inter.elId && inter.origEl) {
        const recordOnce = !inter.snapshotPushed;
        if (recordOnce) inter.snapshotPushed = true;
        const o = inter.origEl;
        let nx = o.x;
        let ny = o.y;
        let nw = o.width;
        let nh = o.height;

        if (inter.handle === "se") {
          nw = Math.max(40, o.width + dx);
          nh = Math.max(32, o.height + dy);
        } else if (inter.handle === "sw") {
          nw = Math.max(40, o.width - dx);
          nx = o.x + (o.width - nw);
          nh = Math.max(32, o.height + dy);
        } else if (inter.handle === "ne") {
          nw = Math.max(40, o.width + dx);
          nh = Math.max(32, o.height - dy);
          ny = o.y + (o.height - nh);
        } else if (inter.handle === "nw") {
          nw = Math.max(40, o.width - dx);
          nx = o.x + (o.width - nw);
          nh = Math.max(32, o.height - dy);
          ny = o.y + (o.height - nh);
        }

        commitElements(
          (prev) =>
            prev.map((el) =>
              el.id === inter.elId
                ? {
                    ...el,
                    x: Math.round(nx),
                    y: Math.round(ny),
                    width: Math.round(nw),
                    height: Math.round(nh),
                  }
                : el
            ),
          recordOnce
        );
      }
    };

    const onUp = () => {
      const inter = interactionRef.current;
      if (inter?.kind === "draw" && inter.elId) {
        // Auto-return to select tool after placing shapes or arrows
        if (tool !== "pen" && tool !== "highlighter") {
          setTool("select");
        }
      }
      interactionRef.current = null;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [zoom, tool, commitElements]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setZoom((z) => Math.max(0.25, Math.min(2.5, Number((z + delta).toFixed(2)))));
    } else {
      setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
    }
  };

  /* ---------------- Export Handlers ---------------- */

  const handleDownloadSvg = () => {
    const { svg } = buildWhiteboardSvg(elements);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9]/gi, "_")}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setExportMenuOpen(false);
    showToast("Exported SVG");
  };

  const handleDownloadPng = async () => {
    setExportMenuOpen(false);
    try {
      const dataUrl = await exportWhiteboardToPngDataUrl(elements);
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${title.replace(/[^a-z0-9]/gi, "_")}.png`;
      a.click();
      showToast("Exported 2x PNG");
    } catch {
      showToast("Could not export PNG");
    }
  };

  const handleSendToDoc = async () => {
    if (sendingToDoc) return;
    setSendingToDoc(true);
    setExportMenuOpen(false);
    try {
      const dataUrl = await exportWhiteboardToPngDataUrl(elements);
      const html = `<h1>${title}</h1><p><img src="${dataUrl}" alt="${title}" style="max-width:100%;border-radius:12px;border:1px solid #e2e8f0;" /></p><p>Created with Worksuite Whiteboard.</p>`;
      const res = await fetch("/api/docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content: html, wordCount: 8 }),
      });
      if (res.ok) {
        const { doc } = await res.json();
        onExportedDoc?.(doc, false);
        showToast("Diagram sent to Worksuite Docs", doc);
      }
    } finally {
      setSendingToDoc(false);
    }
  };

  const backgroundStyle = useMemo<React.CSSProperties>(() => {
    const step = Math.max(12, Math.round(24 * zoom));
    if (background === "dots") {
      return {
        backgroundColor: "#F8FAFC",
        backgroundImage: "radial-gradient(#CBD5E1 1.25px, transparent 1.25px)",
        backgroundSize: `${step}px ${step}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      };
    }
    if (background === "grid") {
      return {
        backgroundColor: "#FFFFFF",
        backgroundImage:
          "linear-gradient(to right, #F1F5F9 1px, transparent 1px), linear-gradient(to bottom, #F1F5F9 1px, transparent 1px)",
        backgroundSize: `${step}px ${step}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      };
    }
    return { backgroundColor: "#FFFFFF" };
  }, [background, pan, zoom]);

  const sortedElements = useMemo(
    () => [...elements].sort((a, b) => a.zIndex - b.zIndex),
    [elements]
  );

  const tools: { id: WhiteboardTool; label: string; icon: React.ElementType }[] = [
    { id: "select", label: "Select (V)", icon: MousePointer2 },
    { id: "hand", label: "Pan (H)", icon: Hand },
    { id: "pen", label: "Pen (P)", icon: PenTool },
    { id: "highlighter", label: "Highlighter", icon: Highlighter },
    { id: "sticky", label: "Sticky Note (S)", icon: StickyNote },
    { id: "text", label: "Text (T)", icon: Type },
    { id: "rect", label: "Rectangle (R)", icon: Square },
    { id: "rounded", label: "Rounded Box", icon: Square },
    { id: "diamond", label: "Decision Diamond", icon: Diamond },
    { id: "ellipse", label: "Ellipse (O)", icon: Circle },
    { id: "arrow", label: "Arrow (A)", icon: ArrowUpRight },
    { id: "line", label: "Line (L)", icon: Minus },
    { id: "eraser", label: "Eraser (E)", icon: Eraser },
  ];

  const activeStroke = selectedEl ? selectedEl.strokeColor : strokeColor;
  const activeFill = selectedEl ? selectedEl.fillColor : fillColor;
  const activeWidth = selectedEl ? selectedEl.strokeWidth : strokeWidth;

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center gap-2 bg-[#F8FAFC] text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Preparing whiteboard...
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#F8FAFC]">
      {/* Top Floating Chrome */}
      <header className="z-30 flex h-13 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4">
        {/* Left: Board Switcher + Title + Star + Cloud Status */}
        <div className="relative flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setBoardsMenuOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <span>Boards ({boards.length})</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {boardsMenuOpen && (
            <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl space-y-2">
              <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                New Board From Template
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {WHITEBOARD_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => void createNewBoard(t.id)}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-2 text-left hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer"
                  >
                    <p className="text-[11px] font-semibold text-slate-800">{t.label}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400 line-clamp-1">{t.desc}</p>
                  </button>
                ))}
              </div>

              <div className="h-px bg-slate-100" />
              <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Your Boards
              </p>
              <div className="max-h-48 space-y-0.5 overflow-y-auto">
                {boards.map((b) => (
                  <div
                    key={b._id}
                    onClick={() => {
                      setActiveBoardId(b._id);
                      setBoardsMenuOpen(false);
                    }}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs cursor-pointer ${
                      b._id === activeBoardId
                        ? "bg-blue-50 font-semibold text-blue-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate">{b.title}</span>
                    {boards.length > 1 && (
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          const res = await fetch(`/api/whiteboards/${b._id}`, {
                            method: "DELETE",
                          });
                          if (res.ok) {
                            const remaining = boards.filter((x) => x._id !== b._id);
                            setBoards(remaining);
                            if (activeBoardId === b._id && remaining[0]) {
                              setActiveBoardId(remaining[0]._id);
                            }
                          }
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-40 sm:w-56 truncate rounded-lg px-2 py-1 text-sm font-semibold text-slate-900 hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            aria-label="Whiteboard title"
          />

          <button
            type="button"
            onClick={() => setStarred((s) => !s)}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <Star
              className={`h-4 w-4 ${starred ? "fill-amber-400 text-amber-400" : ""}`}
            />
          </button>

          <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Cloud className="h-3.5 w-3.5" /> {saveStatus}
          </span>
        </div>

        {/* Right: Undo/Redo, Grid Background, Clear & Export */}
        <div className="relative flex shrink-0 items-center gap-1.5">
          <Tooltip label="Undo (Ctrl+Z)">
            <button
              type="button"
              disabled={past.length === 0}
              onClick={handleUndo}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="h-4 w-4" />
            </button>
          </Tooltip>
          <Tooltip label="Redo (Ctrl+Y)">
            <button
              type="button"
              disabled={future.length === 0}
              onClick={handleRedo}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </Tooltip>

          <div className="mx-0.5 h-4 w-px bg-slate-200" />

          <Tooltip label={`Background: ${background}`}>
            <button
              type="button"
              onClick={() =>
                setBackground((b) =>
                  b === "dots" ? "grid" : b === "grid" ? "blank" : "dots"
                )
              }
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Grid className="h-4 w-4" />
            </button>
          </Tooltip>

          <Tooltip label="Clear board">
            <button
              type="button"
              disabled={elements.length === 0}
              onClick={() => {
                commitElements(() => [], true);
                setSelectedId(null);
              }}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </Tooltip>

          <button
            type="button"
            onClick={() => setExportMenuOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            {sendingToDoc ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Export</span>
          </button>

          {exportMenuOpen && (
            <div className="absolute right-0 top-full mt-2 z-50 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl text-xs">
              <button
                type="button"
                onClick={() => void handleDownloadPng()}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-blue-600" /> Download PNG (2x)
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-emerald-600" /> Download SVG
              </button>
              <div className="my-1 h-px bg-slate-100" />
              <button
                type="button"
                onClick={() => void handleSendToDoc()}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" /> Send to Worksuite Doc
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Infinite Canvas Viewport */}
      <div
        ref={stageRef}
        onMouseDown={handleStageMouseDown}
        onWheel={handleWheel}
        style={backgroundStyle}
        className={`relative flex-1 overflow-hidden select-none ${
          tool === "hand"
            ? "cursor-grab active:cursor-grabbing"
            : tool === "select"
            ? "cursor-default"
            : tool === "eraser"
            ? "cursor-not-allowed"
            : "cursor-crosshair"
        }`}
      >
        {/* Top-Center Contextual Style Pill */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute left-1/2 top-3 z-20 -translate-x-1/2 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-xs"
        >
          {/* Stroke Swatches */}
          <div className="flex items-center gap-1">
            {WB_STROKE_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  setStrokeColor(hex);
                  if (selectedEl) updateSelected({ strokeColor: hex });
                }}
                style={{ backgroundColor: hex }}
                className={`flex h-5 w-5 items-center justify-center rounded-full text-white transition-transform hover:scale-110 cursor-pointer ${
                  activeStroke === hex ? "ring-2 ring-blue-500 ring-offset-1" : ""
                }`}
              >
                {activeStroke === hex && <Check className="h-3 w-3 stroke-[3]" />}
              </button>
            ))}
          </div>

          <span className="h-4 w-px bg-slate-200" />

          {/* Fill Swatches */}
          <div className="flex items-center gap-1">
            {(selectedEl?.type === "sticky" ? STICKY_COLORS : WB_FILL_COLORS).map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex === "transparent" ? "No fill" : hex}
                onClick={() => {
                  setFillColor(hex);
                  if (selectedEl) updateSelected({ fillColor: hex });
                }}
                style={{
                  backgroundColor: hex === "transparent" ? "#FFFFFF" : hex,
                }}
                className={`flex h-5 w-5 items-center justify-center rounded-md border border-slate-300 transition-transform hover:scale-110 cursor-pointer ${
                  activeFill === hex ? "ring-2 ring-blue-500 ring-offset-1" : ""
                }`}
              >
                {hex === "transparent" && (
                  <span className="h-4 w-0.5 rotate-45 bg-rose-500" />
                )}
              </button>
            ))}
          </div>

          <span className="h-4 w-px bg-slate-200" />

          {/* Stroke Width & Dashed Toggle */}
          <div className="flex items-center gap-1">
            {[2, 4, 7].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => {
                  setStrokeWidth(w);
                  if (selectedEl) updateSelected({ strokeWidth: w });
                }}
                className={`flex h-6 w-6 items-center justify-center rounded-md cursor-pointer ${
                  activeWidth === w ? "bg-blue-50 text-blue-700" : "hover:bg-slate-100"
                }`}
              >
                <span
                  style={{ height: Math.min(6, w) }}
                  className="w-3.5 rounded-full bg-slate-800"
                />
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const next = !(selectedEl ? selectedEl.dashed : dashed);
                setDashed(next);
                if (selectedEl) updateSelected({ dashed: next });
              }}
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                (selectedEl ? selectedEl.dashed : dashed)
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              Dashed
            </button>
          </div>

          {selectedEl && (
            <>
              <span className="h-4 w-px bg-slate-200" />
              <div className="flex items-center gap-0.5">
                <Tooltip label="Bring forward">
                  <button
                    type="button"
                    onClick={() => updateSelected({ zIndex: selectedEl.zIndex + 2 })}
                    className="rounded-md p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
                <Tooltip label="Send backward">
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({ zIndex: Math.max(0, selectedEl.zIndex - 2) })
                    }
                    className="rounded-md p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
                <Tooltip label="Duplicate (Ctrl+D)">
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    className="rounded-md p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
                <Tooltip label="Delete (Del)">
                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="rounded-md p-1 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
              </div>
            </>
          )}
        </div>

        {/* Transformed Infinite World Layer */}
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "0 0",
          }}
          className="absolute inset-0 pointer-events-none"
        >
          {/* SVG Layer for Freehand Paths, Lines & Arrows */}
          <svg className="absolute inset-0 overflow-visible h-px w-px pointer-events-none">
            {sortedElements.map((el) => {
              if (el.type !== "path" && el.type !== "line" && el.type !== "arrow") {
                return null;
              }
              const isSelected = el.id === selectedId;

              const onPathMouseDown = (e: React.MouseEvent) => {
                if (tool === "eraser") {
                  e.stopPropagation();
                  commitElements((prev) => prev.filter((x) => x.id !== el.id), true);
                  return;
                }
                if (tool !== "select") return;
                e.stopPropagation();
                setSelectedId(el.id);
                setEditingId(null);
                interactionRef.current = {
                  kind: "move",
                  elId: el.id,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  startWorldX: 0,
                  startWorldY: 0,
                  origPanX: pan.x,
                  origPanY: pan.y,
                  origEl: { ...el },
                  snapshotPushed: false,
                };
              };

              if (el.type === "path" && el.points?.length) {
                const d = pointsToSvgPath(
                  el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }))
                );
                return (
                  <g key={el.id} className="pointer-events-auto cursor-move">
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={Math.max(14, el.strokeWidth + 8)}
                      onMouseDown={onPathMouseDown}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={el.strokeColor}
                      strokeWidth={el.strokeWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={el.opacity}
                      onMouseDown={onPathMouseDown}
                    />
                    {isSelected && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                      />
                    )}
                  </g>
                );
              }

              if ((el.type === "line" || el.type === "arrow") && el.points && el.points.length >= 2) {
                const p0 = { x: el.x + el.points[0].x, y: el.y + el.points[0].y };
                const p1 = { x: el.x + el.points[1].x, y: el.y + el.points[1].y };
                const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
                const headLen = Math.max(12, el.strokeWidth * 4.5);
                const ax = p1.x - headLen * Math.cos(angle - Math.PI / 6);
                const ay = p1.y - headLen * Math.sin(angle - Math.PI / 6);
                const bx = p1.x - headLen * Math.cos(angle + Math.PI / 6);
                const by = p1.y - headLen * Math.sin(angle + Math.PI / 6);

                return (
                  <g key={el.id} className="pointer-events-auto cursor-move">
                    <line
                      x1={p0.x}
                      y1={p0.y}
                      x2={p1.x}
                      y2={p1.y}
                      stroke="transparent"
                      strokeWidth={16}
                      onMouseDown={onPathMouseDown}
                    />
                    <line
                      x1={p0.x}
                      y1={p0.y}
                      x2={p1.x}
                      y2={p1.y}
                      stroke={isSelected ? "#2563EB" : el.strokeColor}
                      strokeWidth={el.strokeWidth}
                      strokeDasharray={el.dashed ? "8 6" : undefined}
                      strokeLinecap="round"
                      onMouseDown={onPathMouseDown}
                    />
                    {el.type === "arrow" && (
                      <polygon
                        points={`${p1.x},${p1.y} ${ax},${ay} ${bx},${by}`}
                        fill={isSelected ? "#2563EB" : el.strokeColor}
                        onMouseDown={onPathMouseDown}
                      />
                    )}
                  </g>
                );
              }

              return null;
            })}
          </svg>

          {/* Interactive DOM Layer for Shapes, Sticky Notes & Text */}
          {sortedElements.map((el) => {
            if (el.type === "path" || el.type === "line" || el.type === "arrow") {
              return null;
            }
            const isSelected = el.id === selectedId;
            const isEditing = el.id === editingId;

            const onBoxDown = (e: React.MouseEvent) => {
              if (tool === "eraser") {
                e.stopPropagation();
                commitElements((prev) => prev.filter((x) => x.id !== el.id), true);
                return;
              }
              if (tool !== "select") return;
              e.stopPropagation();
              setSelectedId(el.id);
              if (isEditing) return;

              interactionRef.current = {
                kind: "move",
                elId: el.id,
                startClientX: e.clientX,
                startClientY: e.clientY,
                startWorldX: 0,
                startWorldY: 0,
                origPanX: pan.x,
                origPanY: pan.y,
                origEl: { ...el },
                snapshotPushed: false,
              };
            };

            return (
              <div
                key={el.id}
                onMouseDown={onBoxDown}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(el.id);
                  setEditingId(el.id);
                }}
                style={{
                  position: "absolute",
                  left: el.x,
                  top: el.y,
                  width: Math.max(36, el.width),
                  height: Math.max(32, el.height),
                  zIndex: el.zIndex,
                  opacity: el.opacity,
                }}
                className={`pointer-events-auto ${
                  isEditing ? "cursor-text" : tool === "select" ? "cursor-move" : ""
                } ${isSelected ? "ring-2 ring-blue-500 ring-offset-2 rounded-lg" : ""}`}
              >
                {/* Shape Background */}
                {el.type === "diamond" ? (
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                  >
                    <polygon
                      points="50,2 98,50 50,98 2,50"
                      fill={el.fillColor === "transparent" ? "none" : el.fillColor}
                      stroke={el.strokeColor}
                      strokeWidth={el.strokeWidth}
                      strokeDasharray={el.dashed ? "6 4" : undefined}
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                ) : el.type !== "text" ? (
                  <div
                    style={{
                      backgroundColor:
                        el.fillColor === "transparent" ? "transparent" : el.fillColor,
                      borderColor: el.type === "sticky" ? "#CBD5E1" : el.strokeColor,
                      borderWidth: el.type === "sticky" ? 1 : el.strokeWidth,
                      borderStyle: el.dashed ? "dashed" : "solid",
                      borderRadius:
                        el.type === "ellipse"
                          ? "9999px"
                          : el.type === "rounded"
                          ? "14px"
                          : el.type === "sticky"
                          ? "10px"
                          : "3px",
                    }}
                    className={`pointer-events-none absolute inset-0 ${
                      el.type === "sticky" ? "shadow-md" : ""
                    }`}
                  />
                ) : null}

                {/* Text Content / Inline Editor */}
                <div
                  className={`relative z-10 flex h-full w-full ${
                    el.type === "sticky"
                      ? "items-start p-3.5"
                      : el.type === "text"
                      ? "items-start p-1"
                      : "items-center justify-center p-2.5"
                  }`}
                >
                  {isEditing ? (
                    <textarea
                      autoFocus
                      value={el.text || ""}
                      onMouseDown={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        commitElements(
                          (prev) =>
                            prev.map((x) =>
                              x.id === el.id ? { ...x, text: e.target.value } : x
                            ),
                          false
                        )
                      }
                      onBlur={() => setEditingId(null)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      placeholder={el.type === "sticky" ? "Type note..." : "Type label..."}
                      style={{
                        color: el.type === "text" ? el.strokeColor : "#0F172A",
                        fontSize: `${el.fontSize || 14}px`,
                      }}
                      className={`h-full w-full resize-none bg-transparent leading-snug focus:outline-none ${
                        el.type === "sticky" || el.type === "text"
                          ? "text-left font-medium"
                          : "text-center font-semibold"
                      }`}
                    />
                  ) : (
                    <div
                      style={{
                        color: el.type === "text" ? el.strokeColor : "#0F172A",
                        fontSize: `${el.fontSize || 14}px`,
                      }}
                      className={`w-full whitespace-pre-wrap break-words leading-snug ${
                        el.type === "sticky" || el.type === "text"
                          ? "text-left font-medium"
                          : "text-center font-semibold"
                      }`}
                    >
                      {el.text ||
                        (el.type === "sticky" || el.type === "text" ? (
                          <span className="text-slate-400">Double-click to type</span>
                        ) : null)}
                    </div>
                  )}
                </div>

                {/* 4 Corner Resize Handles */}
                {isSelected && !isEditing && (
                  <>
                    {(["nw", "ne", "sw", "se"] as const).map((handle) => {
                      const cls =
                        handle === "nw"
                          ? "-left-1.5 -top-1.5 cursor-nwse-resize"
                          : handle === "ne"
                          ? "-right-1.5 -top-1.5 cursor-nesw-resize"
                          : handle === "sw"
                          ? "-left-1.5 -bottom-1.5 cursor-nesw-resize"
                          : "-right-1.5 -bottom-1.5 cursor-nwse-resize";
                      return (
                        <span
                          key={handle}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            interactionRef.current = {
                              kind: "resize",
                              handle,
                              elId: el.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              startWorldX: 0,
                              startWorldY: 0,
                              origPanX: pan.x,
                              origPanY: pan.y,
                              origEl: { ...el },
                              snapshotPushed: false,
                            };
                          }}
                          className={`absolute z-20 h-3 w-3 rounded-xs border border-blue-600 bg-white shadow-xs ${cls}`}
                        />
                      );
                    })}
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom-Center Floating Tool Dock */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2 flex items-center gap-0.5 rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-xl backdrop-blur-xs"
        >
          {tools.map(({ id, label, icon: Icon }) => {
            const active = tool === id;
            return (
              <Tooltip key={id} label={label}>
                <button
                  type="button"
                  onClick={() => {
                    setTool(id);
                    if (id !== "select") setSelectedId(null);
                  }}
                  className={`rounded-xl p-2 transition-colors cursor-pointer ${
                    active
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${id === "rounded" ? "rounded" : ""}`} />
                </button>
              </Tooltip>
            );
          })}
        </div>

        {/* Bottom-Right Zoom & Fit Controls */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute bottom-4 right-4 z-20 hidden sm:flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-md backdrop-blur-xs text-xs"
        >
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.15).toFixed(2))))}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="min-w-[46px] rounded-lg px-1.5 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <Tooltip label="Fit diagram to screen">
            <button
              type="button"
              onClick={fitToContent}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Maximize className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
          >
            <span>{toast.text}</span>
            {toast.doc && onExportedDoc && (
              <button
                type="button"
                onClick={() => {
                  onExportedDoc(toast.doc!, true);
                  setToast(null);
                }}
                className="font-semibold text-blue-300 hover:text-blue-200 cursor-pointer"
              >
                Open Doc →
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
