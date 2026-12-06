"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Keyboard,
  Link2,
  Loader2,
  MessageSquareText,
  Plus,
  Search,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { WorkspaceUser } from "@/components/workspace/AccountMenu";
import { DocRecord, EventRecord, MeetingRecord } from "@/types/workspace";

interface MeetHubViewProps {
  user: WorkspaceUser | null;
  events: EventRecord[];
  docs: DocRecord[];
  onEventCreated: (ev: EventRecord) => void;
  onOpenDoc: (doc: DocRecord) => void;
  onOpenCalendar: () => void;
}

function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function extractMeetCode(input: string): string {
  const cleaned = input.trim();
  const urlMatch = cleaned.match(/\/meet\/([a-z0-9-]+)/i);
  if (urlMatch) return urlMatch[1].toLowerCase();
  return cleaned.replace(/\s+/g, "").toLowerCase();
}

export function MeetHubView({
  user,
  events,
  docs,
  onEventCreated,
  onOpenDoc,
  onOpenCalendar,
}: MeetHubViewProps) {
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Instant & Join controls
  const [creatingInstant, setCreatingInstant] = useState(false);
  const [creatingLater, setCreatingLater] = useState(false);
  const [joinInput, setJoinInput] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joining, setJoining] = useState(false);

  // Link-for-later banner
  const [generatedMeeting, setGeneratedMeeting] = useState<MeetingRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Schedule modal
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [schedTitle, setSchedTitle] = useState("");
  const [schedDate, setSchedDate] = useState(getTodayISO);
  const [schedStart, setSchedStart] = useState("10:00");
  const [schedEnd, setSchedEnd] = useState("11:00");
  const [scheduling, setScheduling] = useState(false);

  // History filter & transcript modal
  const [historyQuery, setHistoryQuery] = useState("");
  const [transcriptMeeting, setTranscriptMeeting] = useState<MeetingRecord | null>(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);

  const todayISO = useMemo(() => getTodayISO(), []);

  useEffect(() => {
    let active = true;
    fetch("/api/meetings?includeEnded=true")
      .then((r) => (r.ok ? r.json() : { meetings: [] }))
      .then((data) => {
        if (active && Array.isArray(data.meetings)) {
          setMeetings(data.meetings);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Calendar events with a Meet room attached
  const todaysScheduledCalls = useMemo(
    () =>
      events
        .filter((ev) => Boolean(ev.meetCode) && ev.date === todayISO)
        .sort((a, b) => (a.startTime || a.time).localeCompare(b.startTime || b.time)),
    [events, todayISO]
  );

  const upcomingScheduledCalls = useMemo(
    () =>
      events
        .filter((ev) => Boolean(ev.meetCode) && ev.date > todayISO)
        .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || "").localeCompare(b.startTime || ""))
        .slice(0, 5),
    [events, todayISO]
  );

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return meetings;
    return meetings.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.attachedDocTitle || "").toLowerCase().includes(q)
    );
  }, [meetings, historyQuery]);

  const openRoomWithHandoff = (code: string) => {
    try {
      localStorage.setItem(
        `worksuite_meet_handoff_${code.toLowerCase()}`,
        JSON.stringify({
          name: user?.name || "Workspace Owner",
          micOn: true,
          camOn: true,
          audioDeviceId: "",
          videoDeviceId: "",
          ts: Date.now(),
        })
      );
    } catch {
      // Fall back to Pre-Join Lobby
    }
    window.open(`/meet/${code}?handoff=1`, "_blank", "noopener");
  };

  const handleStartInstant = async () => {
    if (creatingInstant) return;
    setCreatingInstant(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${user?.name?.split(" ")[0] || "Team"}'s Instant Meeting`,
          hostName: user?.name || "Workspace Owner",
        }),
      });
      if (res.ok) {
        const { meeting } = await res.json();
        setMeetings((prev) => [meeting, ...prev]);
        openRoomWithHandoff(meeting.code);
      }
    } finally {
      setCreatingInstant(false);
    }
  };

  const handleCreateForLater = async () => {
    if (creatingLater) return;
    setCreatingLater(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Scheduled Sync Link",
          hostName: user?.name || "Workspace Owner",
        }),
      });
      if (res.ok) {
        const { meeting } = await res.json();
        setMeetings((prev) => [meeting, ...prev]);
        setGeneratedMeeting(meeting);
      }
    } finally {
      setCreatingLater(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = extractMeetCode(joinInput);
    if (!code) return;
    setJoinError("");
    setJoining(true);
    try {
      const res = await fetch(`/api/meetings/${encodeURIComponent(code)}`);
      if (!res.ok) {
        setJoinError("No meeting found with that code. Check and try again.");
        return;
      }
      setJoinInput("");
      openRoomWithHandoff(code);
    } catch {
      setJoinError("Unable to reach meeting server.");
    } finally {
      setJoining(false);
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTitle.trim() || scheduling) return;
    setScheduling(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: schedTitle.trim(),
          scheduledDate: schedDate,
          scheduledTime: schedStart,
          startTime: schedStart,
          endTime: schedEnd,
          hostName: user?.name || "Workspace Owner",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.meeting) setMeetings((prev) => [data.meeting, ...prev]);
        if (data.calendarEvent) onEventCreated(data.calendarEvent);
        setSchedTitle("");
        setShowScheduleModal(false);
      }
    } finally {
      setScheduling(false);
    }
  };

  const handleDeleteMeeting = async (id: string) => {
    setMeetings((prev) => prev.filter((m) => m._id !== id));
    await fetch(`/api/meetings?id=${id}`, { method: "DELETE" });
  };

  const copyMeetUrl = (code: string) => {
    const url = `${window.location.origin}/meet/${code}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  };

  const handleCopyTranscript = (m: MeetingRecord) => {
    const text = (m.messages ?? [])
      .map((msg) => `[${new Date(msg.sentAt).toLocaleTimeString()}] ${msg.sender}: ${msg.text}`)
      .join("\n");
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedTranscript(true);
    setTimeout(() => setCopiedTranscript(false), 1800);
  };

  const handleJumpToDoc = (docId?: string) => {
    if (!docId) return;
    const found = docs.find((d) => d._id === docId);
    if (found) onOpenDoc(found);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] p-5 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Hero Launch & Join Card */}
        <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_4px_rgba(15,23,42,0.03)] lg:grid-cols-12">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700">
              <Video className="h-3.5 w-3.5" /> Worksuite Meet
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Video meetings, built right into your workspace
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Launch an instant WebRTC room with screen sharing, live captions, polls, and
                recording—or jump straight into today&apos;s Calendar calls.
              </p>
            </div>

            {/* Action Controls Row */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={creatingInstant}
                onClick={() => void handleStartInstant()}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {creatingInstant ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Video className="h-4 w-4" />
                )}
                New instant meeting
              </button>

              <button
                type="button"
                disabled={creatingLater}
                onClick={() => void handleCreateForLater()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Link2 className="h-3.5 w-3.5 text-slate-500" />
                Create link for later
              </button>

              <button
                type="button"
                onClick={() => setShowScheduleModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                Schedule in Calendar
              </button>
            </div>

            {/* Generated Link Banner */}
            <AnimatePresence>
              {generatedMeeting && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-blue-900">
                      Meeting link ready to share
                    </p>
                    <p className="truncate font-mono text-xs text-blue-700">
                      {typeof window !== "undefined"
                        ? `${window.location.origin}/meet/${generatedMeeting.code}`
                        : `/meet/${generatedMeeting.code}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyMeetUrl(generatedMeeting.code)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 cursor-pointer"
                    >
                      {copiedCode === generatedMeeting.code ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedCode === generatedMeeting.code ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openRoomWithHandoff(generatedMeeting.code)}
                      className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Join
                    </button>
                    <button
                      type="button"
                      onClick={() => setGeneratedMeeting(null)}
                      className="rounded p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Join with Code or Link Box */}
          <div className="lg:col-span-5 flex flex-col justify-center rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5 space-y-3">
            <p className="text-xs font-semibold text-slate-900">Join a meeting</p>
            <p className="text-[11px] text-slate-500">
              Enter a room code (like <code className="font-mono text-slate-700">abc-defg-hij</code>)
              or paste a full invite link.
            </p>
            <form onSubmit={handleJoinSubmit} className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Keyboard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={joinInput}
                    onChange={(e) => {
                      setJoinInput(e.target.value);
                      setJoinError("");
                    }}
                    placeholder="Enter code or link..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!joinInput.trim() || joining}
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {joining ? "..." : "Join"}
                </button>
              </div>
              {joinError && <p className="text-[11px] font-medium text-rose-600">{joinError}</p>}
            </form>
          </div>
        </div>

        {/* Today's & Upcoming Scheduled Calls (Synced from Calendar) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_4px_rgba(15,23,42,0.03)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Today&apos;s Scheduled Calls ({todaysScheduledCalls.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenCalendar}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Open Calendar →
            </button>
          </div>

          {todaysScheduledCalls.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center">
              <Clock className="mb-2 h-6 w-6 text-slate-300" />
              <p className="text-xs font-semibold text-slate-600">No video calls scheduled today</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Attach Worksuite Meet to any Calendar event and it appears here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {todaysScheduledCalls.map((ev) => (
                <div
                  key={ev._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 hover:border-blue-300 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">{ev.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {ev.startTime || ev.time}
                        {ev.endTime ? ` – ${ev.endTime}` : ""}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{ev.meetCode}</span>
                      {(ev.guests?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" /> {ev.guests?.length}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => ev.meetCode && copyMeetUrl(ev.meetCode)}
                      title="Copy invite link"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800 cursor-pointer"
                    >
                      {copiedCode === ev.meetCode ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => ev.meetCode && openRoomWithHandoff(ev.meetCode)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Join <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {upcomingScheduledCalls.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Upcoming Calls
              </p>
              <div className="flex flex-wrap gap-2">
                {upcomingScheduledCalls.map((ev) => (
                  <button
                    key={ev._id}
                    type="button"
                    onClick={() => ev.meetCode && openRoomWithHandoff(ev.meetCode)}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer"
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="font-medium">{ev.title}</span>
                    <span className="text-[11px] text-slate-400">
                      {ev.date} • {ev.startTime || ev.time}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Meeting History (with Attached Docs & Chat Transcripts) */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Meetings ({filteredHistory.length})
            </h2>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search calls or docs..."
                className="w-48 sm:w-56 rounded-full border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading meeting history...
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-12 text-center">
              <Video className="mx-auto mb-2 h-8 w-8 text-slate-200" />
              <p className="text-xs font-semibold text-slate-600">No recent meetings yet</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Start an instant call or launch a meeting inside any Doc or Sheet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredHistory.map((m) => {
                const userMessagesCount = (m.messages ?? []).filter(
                  (msg) => msg.sender !== "System"
                ).length;
                const linkedDoc = m.docId ? docs.find((d) => d._id === m.docId) : undefined;

                return (
                  <div
                    key={m._id}
                    className="group flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          m.status === "live"
                            ? "bg-emerald-50 text-emerald-600"
                            : m.status === "scheduled"
                            ? "bg-blue-50 text-blue-600"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <Video className="h-4 w-4" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-xs font-semibold text-slate-900">{m.title}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                              m.status === "live"
                                ? "bg-emerald-50 text-emerald-700"
                                : m.status === "scheduled"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {m.status}
                          </span>
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-mono text-slate-500">{m.code}</span>
                          <span>•</span>
                          <span>
                            {new Date(m.createdAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </span>

                          {linkedDoc && (
                            <>
                              <span>•</span>
                              <button
                                type="button"
                                onClick={() => handleJumpToDoc(linkedDoc._id)}
                                className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline cursor-pointer"
                              >
                                <FileText className="h-3 w-3" />
                                <span className="max-w-[160px] truncate">
                                  {m.attachedDocTitle || linkedDoc.title}
                                </span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Row Actions */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTranscriptMeeting(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <MessageSquareText className="h-3.5 w-3.5 text-slate-500" />
                        Chat ({userMessagesCount})
                      </button>

                      <button
                        type="button"
                        onClick={() => copyMeetUrl(m.code)}
                        title="Copy link"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 cursor-pointer"
                      >
                        {copiedCode === m.code ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => openRoomWithHandoff(m.code)}
                        className="rounded-lg bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                      >
                        Rejoin
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteMeeting(m._id)}
                        title="Remove from history"
                        className="rounded-lg p-1.5 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 transition-all cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Schedule Call in Calendar Modal */}
      <AnimatePresence>
        {showScheduleModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowScheduleModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleScheduleSubmit}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Calendar className="h-4 w-4 text-emerald-600" /> Schedule Video Call
                </span>
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <input
                value={schedTitle}
                onChange={(e) => setSchedTitle(e.target.value)}
                placeholder="Meeting title (e.g. Sprint Planning)"
                required
                autoFocus
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={schedDate}
                  onChange={(e) => setSchedDate(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                />
                <input
                  type="time"
                  value={schedStart}
                  onChange={(e) => setSchedStart(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                />
                <input
                  type="time"
                  value={schedEnd}
                  onChange={(e) => setSchedEnd(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={scheduling}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {scheduling ? "Scheduling..." : "Create & Sync"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Meeting Chat Transcript Modal */}
      <AnimatePresence>
        {transcriptMeeting && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setTranscriptMeeting(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-lg max-h-[75vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-900">
                    {transcriptMeeting.title} — Transcript
                  </h3>
                  <p className="font-mono text-[11px] text-slate-400">{transcriptMeeting.code}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyTranscript(transcriptMeeting)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedTranscript ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedTranscript ? "Copied" : "Copy All"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTranscriptMeeting(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
                {(transcriptMeeting.messages ?? []).length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No chat messages were recorded in this call.
                  </p>
                ) : (
                  transcriptMeeting.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl px-3.5 py-2.5 text-xs ${
                        msg.sender === "System"
                          ? "bg-slate-50 text-center text-[11px] text-slate-400"
                          : "border border-slate-100 bg-slate-50/70 text-slate-800"
                      }`}
                    >
                      {msg.sender !== "System" && (
                        <div className="mb-0.5 flex items-center justify-between text-[10px]">
                          <span className="font-semibold text-slate-700">{msg.sender}</span>
                          <span className="text-slate-400">
                            {new Date(msg.sentAt).toLocaleTimeString([], {
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      )}
                      <p className="leading-relaxed">{msg.text}</p>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
