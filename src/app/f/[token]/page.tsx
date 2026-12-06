"use client";

import React, { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardList, Loader2, Lock } from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import { DEFAULT_FORM_THEME } from "@/components/workspace/forms/FormThemeDrawer";
import { toYouTubeEmbedUrl } from "@/components/workspace/FormsEditor";
import { FormQuestion, FormSettings, FormThemeConfig } from "@/types/workspace";

interface PublicFormPayload {
  _id: string;
  title: string;
  description: string;
  themeColor: string;
  theme?: FormThemeConfig;
  questions: FormQuestion[];
  settings: FormSettings;
}

export default function PublicFormPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [form, setForm] = useState<PublicFormPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState<{
    title: string;
    themeColor: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [email, setEmail] = useState("");
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [otherText, setOtherText] = useState<Record<string, string>>({});
  const [sectionIdx, setSectionIdx] = useState(0);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const previewFlag = search.get("preview") === "1" ? "?preview=1" : "";
    const prefillRaw = search.get("prefill");

    if (prefillRaw) {
      try {
        const parsed = JSON.parse(prefillRaw);
        if (parsed && typeof parsed === "object") setAnswers(parsed);
      } catch {
        // Ignore malformed prefill param
      }
    }

    fetch(`/api/public/forms/${encodeURIComponent(token)}${previewFlag}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.status === 401 && data.authRequired) {
          setAuthRequired({
            title: data.title || "Protected Form",
            themeColor: data.themeColor || "#2563EB",
          });
          return;
        }
        if (!res.ok) {
          setError(data.error || "Form not found.");
          return;
        }
        setForm(data.form);
        if (data.currentUser?.email) setEmail(data.currentUser.email);
        if (data.alreadySubmitted) {
          setSubmittedMsg("You have already responded to this form.");
        }
      })
      .finally(() => setLoading(false));
  }, [token]);

  // Split questions into sections whenever a `section_break` block appears
  const sections = useMemo(() => {
    if (!form) return [];
    const groups: { title?: string; description?: string; items: FormQuestion[] }[] = [
      { items: [] },
    ];
    for (const q of form.questions) {
      if (q.type === "section_break") {
        groups.push({ title: q.title, description: q.description, items: [] });
      } else {
        groups[groups.length - 1].items.push(q);
      }
    }
    return groups;
  }, [form]);

  const toggleCheckbox = (qId: string, option: string) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[qId]) ? (prev[qId] as string[]) : [];
      const next = current.includes(option)
        ? current.filter((x) => x !== option)
        : [...current, option];
      return { ...prev, [qId]: next };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || submitting) return;

    // If not on final section, advance page instead of submitting
    if (sectionIdx < sections.length - 1) {
      setSectionIdx((i) => i + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSubmitError("");
    setSubmitting(true);

    // Resolve "__OTHER__" placeholders with typed write-in values
    const finalAnswers: Record<string, string | string[]> = {};
    for (const [k, v] of Object.entries(answers)) {
      if (v === "__OTHER__") {
        finalAnswers[k] = otherText[k]?.trim() || "Other";
      } else if (Array.isArray(v)) {
        finalAnswers[k] = v.map((item) =>
          item === "__OTHER__" ? otherText[k]?.trim() || "Other" : item
        );
      } else {
        finalAnswers[k] = v;
      }
    }

    try {
      const res = await fetch(`/api/public/forms/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, answers: finalAnswers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Could not submit form.");
        return;
      }
      setSubmittedMsg(data.confirmationMessage || "Your response has been recorded.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-[#F8FAFC] text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading form...
      </div>
    );
  }

  if (authRequired) {
    const nextUrl = encodeURIComponent(`/f/${token}`);
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
        <div
          style={{ borderTopColor: authRequired.themeColor }}
          className="w-full max-w-md rounded-2xl border border-slate-200 border-t-[8px] bg-white p-7 text-center shadow-sm space-y-4"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">{authRequired.title}</h1>
          <p className="text-xs text-slate-500">
            Sign in with your Worksuite account to fill out this form.
          </p>
          <Link
            href={`/login?next=${nextUrl}`}
            style={{ backgroundColor: authRequired.themeColor }}
            className="inline-block w-full rounded-full py-2.5 text-xs font-semibold text-white hover:opacity-90"
          >
            Sign in to continue
          </Link>
        </div>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4 text-sm text-slate-500">
        {error || "This form is unavailable."}
      </div>
    );
  }

  const theme: FormThemeConfig = {
    ...DEFAULT_FORM_THEME,
    ...(form.theme ?? {}),
    color: form.theme?.color || form.themeColor || DEFAULT_FORM_THEME.color,
  };

  if (!form.settings.acceptingResponses) {
    return (
      <div
        style={{ backgroundColor: theme.backgroundColor }}
        className="flex min-h-screen items-center justify-center p-4"
      >
        <div
          style={{ borderTopColor: theme.color }}
          className="w-full max-w-xl rounded-2xl border border-slate-200 border-t-[8px] bg-white p-7 shadow-sm space-y-2"
        >
          <h1 className="text-2xl font-bold text-slate-900">{form.title}</h1>
          <p className="text-xs text-slate-600">
            This form is no longer accepting responses.
          </p>
        </div>
      </div>
    );
  }

  if (submittedMsg) {
    return (
      <div
        style={{ backgroundColor: theme.backgroundColor }}
        className="flex min-h-screen items-center justify-center p-4"
      >
        <div
          style={{ borderTopColor: theme.color }}
          className="w-full max-w-xl rounded-2xl border border-slate-200 border-t-[8px] bg-white p-7 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <h1 className="text-xl font-bold text-slate-900">{form.title}</h1>
          </div>
          <p className="text-sm text-slate-600">{submittedMsg}</p>
          {!form.settings.limitOneResponse && (
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setOtherText({});
                setSectionIdx(0);
                setSubmittedMsg(null);
              }}
              style={{ color: theme.color }}
              className="text-xs font-semibold hover:underline cursor-pointer"
            >
              Submit another response
            </button>
          )}
        </div>
      </div>
    );
  }

  const activeSection = sections[sectionIdx] ?? sections[0];
  const isLastSection = sectionIdx >= sections.length - 1;

  return (
    <div
      style={{
        backgroundColor: theme.backgroundColor,
        fontFamily: theme.textFont,
      }}
      className="min-h-screen px-4 py-8"
    >
      <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-4">
        {theme.headerImage && (
          <div className="h-40 w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={theme.headerImage}
              alt="Form banner"
              className="h-full w-full object-cover"
            />
          </div>
        )}

        {/* Title Header */}
        <div
          style={{ borderTopColor: theme.color }}
          className="rounded-2xl border border-slate-200/90 border-t-[8px] bg-white p-6 shadow-2xs space-y-2"
        >
          <h1
            style={{
              fontFamily: theme.headerFont,
              fontSize: `${theme.headerSize}px`,
            }}
            className="font-bold text-slate-900"
          >
            {form.title}
          </h1>
          {form.description && (
            <p
              style={{ fontSize: `${theme.textSize}px` }}
              className="whitespace-pre-wrap leading-relaxed text-slate-600"
            >
              {form.description}
            </p>
          )}
          <div className="flex items-center justify-between pt-1 text-[11px]">
            <span className="font-medium text-rose-600">* Indicates required question</span>
            {sections.length > 1 && (
              <span className="font-semibold text-slate-500">
                Page {sectionIdx + 1} of {sections.length}
              </span>
            )}
          </div>
        </div>

        {/* Section Banner for Pages 2+ */}
        {sectionIdx > 0 && activeSection?.title && (
          <div
            style={{ borderTopColor: theme.color }}
            className="rounded-2xl border border-slate-200/90 border-t-4 bg-white p-5 shadow-2xs space-y-1"
          >
            <h2
              style={{ fontFamily: theme.headerFont }}
              className="text-lg font-bold text-slate-900"
            >
              {activeSection.title}
            </h2>
            {activeSection.description && (
              <p className="text-xs text-slate-600">{activeSection.description}</p>
            )}
          </div>
        )}

        {/* Email Card on Page 1 */}
        {sectionIdx === 0 &&
          (form.settings.collectEmail || form.settings.limitOneResponse) && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-2">
              <label
                style={{
                  fontFamily: theme.questionFont,
                  fontSize: `${theme.questionSize}px`,
                }}
                className="font-medium text-slate-900"
              >
                Email <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                className="w-full max-w-sm border-b border-slate-300 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          )}

        {/* Section Items */}
        {activeSection?.items.map((q) => {
          if (q.type === "title_desc") {
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-1"
              >
                <h3
                  style={{ fontFamily: theme.questionFont }}
                  className="text-base font-semibold text-slate-900"
                >
                  {q.title}
                </h3>
                {q.description && (
                  <p className="text-xs text-slate-600">{q.description}</p>
                )}
              </div>
            );
          }

          if (q.type === "image_block") {
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-2.5"
              >
                {q.title && <p className="text-sm font-semibold text-slate-900">{q.title}</p>}
                {q.mediaUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={q.mediaUrl}
                    alt={q.title}
                    className="max-h-80 w-full rounded-xl object-contain bg-slate-50"
                  />
                )}
              </div>
            );
          }

          if (q.type === "video_block") {
            const embed = toYouTubeEmbedUrl(q.mediaUrl || "");
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-2.5"
              >
                {q.title && <p className="text-sm font-semibold text-slate-900">{q.title}</p>}
                {embed && (
                  <iframe
                    src={embed}
                    className="aspect-video w-full rounded-xl border border-slate-200"
                    allowFullScreen
                    title={q.title || "Video"}
                  />
                )}
              </div>
            );
          }

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3"
            >
              <div>
                <p
                  style={{
                    fontFamily: theme.questionFont,
                    fontSize: `${theme.questionSize}px`,
                  }}
                  className="font-medium text-slate-900"
                >
                  {q.title || "Untitled Question"}
                  {q.required && <span className="ml-1 text-rose-600">*</span>}
                </p>
                {q.showDescription && q.description && (
                  <p className="mt-0.5 text-xs text-slate-500">{q.description}</p>
                )}
              </div>

              {q.mediaUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={q.mediaUrl}
                  alt="Question reference"
                  className="max-h-60 w-full rounded-xl object-contain bg-slate-50"
                />
              )}

              {q.type === "short_text" && (
                <input
                  type="text"
                  required={q.required}
                  value={String(answers[q.id] ?? "")}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Your answer"
                  style={{ fontSize: `${theme.textSize}px` }}
                  className="w-full max-w-md border-b border-slate-300 py-1.5 text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              )}

              {q.type === "paragraph" && (
                <textarea
                  rows={3}
                  required={q.required}
                  value={String(answers[q.id] ?? "")}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Your answer"
                  style={{ fontSize: `${theme.textSize}px` }}
                  className="w-full rounded-xl border border-slate-200 p-3 text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              )}

              {q.type === "multiple_choice" && (
                <div className="space-y-2" style={{ fontSize: `${theme.textSize}px` }}>
                  {q.options.map((opt) => (
                    <label
                      key={opt}
                      className="flex items-center gap-2.5 text-slate-700 cursor-pointer"
                    >
                      <input
                        type="radio"
                        name={q.id}
                        value={opt}
                        required={q.required}
                        checked={answers[q.id] === opt}
                        onChange={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                        }
                        style={{ accentColor: theme.color }}
                        className="h-4 w-4 cursor-pointer"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}

                  {q.allowOther && (
                    <label className="flex items-center gap-2.5 text-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        name={q.id}
                        value="__OTHER__"
                        required={q.required}
                        checked={answers[q.id] === "__OTHER__"}
                        onChange={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: "__OTHER__" }))
                        }
                        style={{ accentColor: theme.color }}
                        className="h-4 w-4 cursor-pointer"
                      />
                      <span>Other:</span>
                      <input
                        type="text"
                        value={otherText[q.id] || ""}
                        onFocus={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: "__OTHER__" }))
                        }
                        onChange={(e) =>
                          setOtherText((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Type your answer..."
                        className="flex-1 border-b border-slate-300 py-0.5 text-xs focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                  )}
                </div>
              )}

              {q.type === "checkboxes" && (
                <div className="space-y-2" style={{ fontSize: `${theme.textSize}px` }}>
                  {q.options.map((opt) => {
                    const checked =
                      Array.isArray(answers[q.id]) &&
                      (answers[q.id] as string[]).includes(opt);
                    return (
                      <label
                        key={opt}
                        className="flex items-center gap-2.5 text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCheckbox(q.id, opt)}
                          style={{ accentColor: theme.color }}
                          className="h-4 w-4 rounded cursor-pointer"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}

                  {q.allowOther && (
                    <label className="flex items-center gap-2.5 text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          Array.isArray(answers[q.id]) &&
                          (answers[q.id] as string[]).includes("__OTHER__")
                        }
                        onChange={() => toggleCheckbox(q.id, "__OTHER__")}
                        style={{ accentColor: theme.color }}
                        className="h-4 w-4 rounded cursor-pointer"
                      />
                      <span>Other:</span>
                      <input
                        type="text"
                        value={otherText[q.id] || ""}
                        onChange={(e) =>
                          setOtherText((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Type your answer..."
                        className="flex-1 border-b border-slate-300 py-0.5 text-xs focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                  )}
                </div>
              )}

              {q.type === "dropdown" && (
                <CustomDropdown
                  value={String(answers[q.id] ?? "")}
                  onChange={(val) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: val }))
                  }
                  widthClass="w-64"
                  options={[
                    { label: "Choose an option", value: "" },
                    ...q.options.map((opt) => ({ label: opt, value: opt })),
                  ]}
                />
              )}

              {q.type === "linear_scale" && (
                <div className="flex flex-wrap items-end justify-between gap-2 pt-2">
                  {q.scaleMinLabel && (
                    <span className="text-xs text-slate-500">{q.scaleMinLabel}</span>
                  )}
                  <div className="flex items-center gap-3">
                    {Array.from(
                      { length: (q.scaleMax ?? 5) - (q.scaleMin ?? 1) + 1 },
                      (_, i) => String((q.scaleMin ?? 1) + i)
                    ).map((num) => (
                      <label
                        key={num}
                        className="flex flex-col items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        <span>{num}</span>
                        <input
                          type="radio"
                          name={q.id}
                          value={num}
                          required={q.required}
                          checked={answers[q.id] === num}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: num }))
                          }
                          style={{ accentColor: theme.color }}
                          className="h-4 w-4 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                  {q.scaleMaxLabel && (
                    <span className="text-xs text-slate-500">{q.scaleMaxLabel}</span>
                  )}
                </div>
              )}

              {q.type === "date" && (
                <input
                  type="date"
                  required={q.required}
                  value={String(answers[q.id] ?? "")}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                />
              )}

              {q.type === "time" && (
                <input
                  type="time"
                  required={q.required}
                  value={String(answers[q.id] ?? "")}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                />
              )}
            </div>
          );
        })}

        {submitError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {submitError}
          </div>
        )}

        {/* Section Navigation & Submit Footer */}
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            {sectionIdx > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSectionIdx((i) => Math.max(0, i - 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Back
              </button>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: theme.color }}
              className="rounded-xl px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {!isLastSection ? "Next" : submitting ? "Submitting..." : "Submit"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setOtherText({});
            }}
            style={{ color: theme.color }}
            className="text-xs font-semibold hover:underline cursor-pointer"
          >
            Clear form
          </button>
        </div>

        <p className="pt-6 text-center text-[11px] text-slate-400 inline-flex w-full items-center justify-center gap-1.5">
          <ClipboardList className="h-3.5 w-3.5" /> Powered by Worksuite Forms
        </p>
      </form>
    </div>
  );
}
