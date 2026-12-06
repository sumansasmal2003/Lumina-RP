"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  FormQuestion,
  FormResponseRecord,
  SheetRecord,
} from "@/types/workspace";

interface FormResponsesPanelProps {
  formId: string;
  formTitle: string;
  themeColor: string;
  questions: FormQuestion[];
  acceptingResponses: boolean;
  onToggleAccepting: (next: boolean) => void;
  onResponseCountChange: (count: number) => void;
  onExportedSheet?: (sheet: SheetRecord) => void;
}

export function FormResponsesPanel({
  formId,
  formTitle,
  themeColor,
  questions,
  acceptingResponses,
  onToggleAccepting,
  onResponseCountChange,
  onExportedSheet,
}: FormResponsesPanelProps) {
  const [responses, setResponses] = useState<FormResponseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"summary" | "individual">("summary");
  const [activeIdx, setActiveIdx] = useState(0);
  const [exportingSheet, setExportingSheet] = useState(false);

  const loadResponses = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/forms/${formId}/responses`);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.responses) ? data.responses : [];
        setResponses(list);
        onResponseCountChange(list.length);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadResponses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formId]);

  const handleDeleteResponse = async (responseId: string) => {
    const res = await fetch(
      `/api/forms/${formId}/responses?responseId=${responseId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setResponses((prev) => {
        const next = prev.filter((r) => r._id !== responseId);
        onResponseCountChange(next.length);
        setActiveIdx((i) => Math.max(0, Math.min(i, next.length - 1)));
        return next;
      });
    }
  };

  const handleDownloadCSV = () => {
    const escapeCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const headers = [
      "Submitted At",
      "Email",
      ...questions.map((q) => q.title || "Untitled"),
    ];
    const rows = responses.map((r) => [
      new Date(r.submittedAt).toLocaleString(),
      r.respondentEmail || "",
      ...questions.map((q) => {
        const val = r.answers?.[q.id];
        return Array.isArray(val) ? val.join("; ") : String(val ?? "");
      }),
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCell).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${formTitle.replace(/[^a-z0-9]/gi, "_")}_responses.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportToSheet = async () => {
    if (exportingSheet) return;
    setExportingSheet(true);
    try {
      const res = await fetch(`/api/forms/${formId}/responses`, {
        method: "POST",
      });
      if (res.ok) {
        const { sheet } = await res.json();
        if (sheet && onExportedSheet) onExportedSheet(sheet);
      }
    } finally {
      setExportingSheet(false);
    }
  };

  const currentResp = responses[activeIdx] ?? null;

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-16">
      {/* Header Summary Card */}
      <div
        style={{ borderTopColor: themeColor }}
        className="rounded-2xl border border-slate-200/90 border-t-4 bg-white p-5 shadow-2xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {responses.length} response{responses.length === 1 ? "" : "s"}
            </h2>
            <p className="text-xs text-slate-500">
              Live analytics and individual submission breakdown
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadResponses()}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
              title="Refresh responses"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              disabled={responses.length === 0}
              onClick={handleDownloadCSV}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>

            <button
              type="button"
              disabled={exportingSheet}
              onClick={() => void handleExportToSheet()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
            >
              {exportingSheet ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5" />
              )}
              Open in Sheets
            </button>
          </div>
        </div>

        {/* Sub-tabs + Accepting Responses Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("summary")}
              className={`rounded-md px-3 py-1 font-semibold cursor-pointer ${
                viewMode === "summary"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Summary
            </button>
            <button
              type="button"
              onClick={() => setViewMode("individual")}
              className={`rounded-md px-3 py-1 font-semibold cursor-pointer ${
                viewMode === "individual"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Individual
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <span>Accepting responses</span>
            <button
              type="button"
              role="switch"
              aria-checked={acceptingResponses}
              onClick={() => onToggleAccepting(!acceptingResponses)}
              className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer ${
                acceptingResponses ? "bg-violet-600" : "bg-slate-300"
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  acceptingResponses ? "left-4.5" : "left-0.5"
                }`}
              />
            </button>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-violet-600" /> Loading responses...
        </div>
      ) : responses.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white py-14 text-center">
          <p className="text-sm font-semibold text-slate-700">Waiting for responses</p>
          <p className="mt-1 text-xs text-slate-400">
            Click <strong>Send</strong> in the top-right bar to share your public form link.
          </p>
        </div>
      ) : viewMode === "summary" ? (
        /* Summary Charts Per Question */
        <div className="space-y-3.5">
          {questions.map((q) => {
            const values = responses
              .map((r) => r.answers?.[q.id])
              .filter((v) =>
                Array.isArray(v) ? v.length > 0 : String(v ?? "").trim() !== ""
              );

            const isChartable =
              q.type === "multiple_choice" ||
              q.type === "checkboxes" ||
              q.type === "dropdown" ||
              q.type === "linear_scale";

            let buckets: { label: string; count: number }[] = [];
            if (isChartable) {
              const labels =
                q.type === "linear_scale"
                  ? Array.from(
                      { length: (q.scaleMax ?? 5) - (q.scaleMin ?? 1) + 1 },
                      (_, i) => String((q.scaleMin ?? 1) + i)
                    )
                  : q.options;

              const map = new Map<string, number>();
              labels.forEach((l) => map.set(l, 0));

              values.forEach((v) => {
                const list = Array.isArray(v) ? v : [String(v)];
                list.forEach((item) => map.set(item, (map.get(item) ?? 0) + 1));
              });
              buckets = Array.from(map.entries()).map(([label, count]) => ({
                label,
                count,
              }));
            }

            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{q.title}</h3>
                  <p className="text-[11px] text-slate-400">
                    {values.length} answer{values.length === 1 ? "" : "s"}
                  </p>
                </div>

                {isChartable ? (
                  <div className="space-y-2.5 pt-1">
                    {buckets.map((b) => {
                      const pct =
                        values.length > 0
                          ? Math.round((b.count / values.length) * 100)
                          : 0;
                      return (
                        <div key={b.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700">{b.label}</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {b.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              style={{
                                width: `${pct}%`,
                                backgroundColor: themeColor,
                              }}
                              className="h-full rounded-full transition-all duration-300"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pt-1">
                    {values.length === 0 ? (
                      <p className="text-xs text-slate-400">No text answers yet.</p>
                    ) : (
                      values.map((v, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"
                        >
                          {String(v)}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Individual Response Inspector */
        currentResp && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={activeIdx === 0}
                  onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  className="rounded-md p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="font-semibold text-slate-800">
                  {activeIdx + 1} of {responses.length}
                </span>
                <button
                  type="button"
                  disabled={activeIdx >= responses.length - 1}
                  onClick={() =>
                    setActiveIdx((i) => Math.min(responses.length - 1, i + 1))
                  }
                  className="rounded-md p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                {currentResp.respondentEmail && (
                  <span className="font-medium text-slate-700">
                    {currentResp.respondentEmail}
                  </span>
                )}
                <span>{new Date(currentResp.submittedAt).toLocaleString()}</span>
                <button
                  type="button"
                  onClick={() => void handleDeleteResponse(currentResp._id)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  title="Delete this response"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {questions.map((q) => {
              const raw = currentResp.answers?.[q.id];
              const display = Array.isArray(raw)
                ? raw.join(", ")
                : String(raw ?? "").trim();
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-1.5"
                >
                  <p className="text-xs font-semibold text-slate-800">
                    {q.title}
                    {q.required && <span className="ml-1 text-rose-500">*</span>}
                  </p>
                  <p className="text-sm text-slate-700">
                    {display || <span className="italic text-slate-400">No answer</span>}
                  </p>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
