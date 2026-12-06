"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Check,
  Mic,
  MicOff,
  Plus,
  Settings,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/Primitives";
import {
  FloatingReaction,
  LiveCaptionItem,
  MeetingPoll,
} from "@/hooks/useWebRTCMeeting";

export const REACTION_EMOJIS = ["👍", "👏", "❤️", "😂", "🎉", "🔥", "😮", "🤔"];

/* ---------------- Pre-Join Green Room Lobby ---------------- */

export function PreJoinLobby({
  title,
  code,
  initialName,
  onJoin,
}: {
  title: string;
  code: string;
  initialName: string;
  onJoin: (opts: {
    name: string;
    micOn: boolean;
    camOn: boolean;
    audioDeviceId: string;
    videoDeviceId: string;
  }) => void;
}) {
  const [name, setName] = useState(initialName);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioId, setAudioId] = useState("");
  const [videoId, setVideoId] = useState("");
  const [previewErr, setPreviewErr] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let active = true;
    async function startPreview() {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: videoId ? { deviceId: { exact: videoId } } : true,
          audio: audioId ? { deviceId: { exact: audioId } } : true,
        });
        if (!active) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = s;
        s.getVideoTracks().forEach((t) => {
          t.enabled = camOn;
        });
        s.getAudioTracks().forEach((t) => {
          t.enabled = micOn;
        });
        if (videoRef.current) videoRef.current.srcObject = s;

        const devs = await navigator.mediaDevices.enumerateDevices();
        setAudioDevices(devs.filter((d) => d.kind === "audioinput"));
        setVideoDevices(devs.filter((d) => d.kind === "videoinput"));
        setPreviewErr("");
      } catch {
        setCamOn(false);
        setPreviewErr("Camera preview unavailable — you can still join the call.");
      }
    }
    void startPreview();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [audioId, videoId]);

  useEffect(() => {
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = camOn;
    });
  }, [camOn]);

  useEffect(() => {
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = micOn;
    });
  }, [micOn]);

  const handleJoinClick = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    onJoin({
      name: name.trim() || "Guest",
      micOn,
      camOn,
      audioDeviceId: audioId,
      videoDeviceId: videoId,
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
      <div className="grid w-full max-w-4xl grid-cols-1 gap-8 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm md:grid-cols-12 md:p-8">
        {/* Left: Live Camera Preview Stage */}
        <div className="md:col-span-7 space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-900">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${camOn ? "opacity-100" : "opacity-0"}`}
            />
            {!camOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-2xl font-bold uppercase">
                  {name[0] || "G"}
                </div>
                <p className="mt-2 text-xs text-slate-300">Camera is off</p>
              </div>
            )}

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMicOn((m) => !m)}
                className={`rounded-full p-3 shadow-md transition-colors cursor-pointer ${
                  micOn
                    ? "bg-slate-800/80 text-white hover:bg-slate-700"
                    : "bg-rose-600 text-white hover:bg-rose-700"
                }`}
              >
                {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setCamOn((c) => !c)}
                className={`rounded-full p-3 shadow-md transition-colors cursor-pointer ${
                  camOn
                    ? "bg-slate-800/80 text-white hover:bg-slate-700"
                    : "bg-rose-600 text-white hover:bg-rose-700"
                }`}
              >
                {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {previewErr && <p className="text-[11px] text-amber-600">{previewErr}</p>}

          {/* Device Pickers */}
          {(audioDevices.length > 0 || videoDevices.length > 0) && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {audioDevices.length > 0 && (
                <CustomDropdown
                  value={audioId || audioDevices[0].deviceId}
                  onChange={setAudioId}
                  widthClass="w-full"
                  options={audioDevices.map((d, i) => ({
                    label: d.label || `Microphone ${i + 1}`,
                    value: d.deviceId,
                  }))}
                />
              )}
              {videoDevices.length > 0 && (
                <CustomDropdown
                  value={videoId || videoDevices[0].deviceId}
                  onChange={setVideoId}
                  widthClass="w-full"
                  options={videoDevices.map((d, i) => ({
                    label: d.label || `Camera ${i + 1}`,
                    value: d.deviceId,
                  }))}
                />
              )}
            </div>
          )}
        </div>

        {/* Right: Ready to Join Panel */}
        <div className="flex flex-col justify-center md:col-span-5 space-y-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
              Worksuite Meet
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-0.5 font-mono text-xs text-slate-400">{code}</p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600">Your display name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleJoinClick();
              }}
              placeholder="Enter your name"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <button
            type="button"
            onClick={handleJoinClick}
            className="w-full rounded-full bg-blue-600 py-3 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Join now
          </button>

          <p className="text-center text-[11px] text-slate-400">
            Shortcuts inside call: <kbd className="rounded bg-slate-100 px-1">Ctrl+D</kbd> Mic •{" "}
            <kbd className="rounded bg-slate-100 px-1">Ctrl+E</kbd> Cam
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Floating Emoji Reactions Overlay ---------------- */

export function FloatingReactionsOverlay({ reactions }: { reactions: FloatingReaction[] }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 top-16 z-30 overflow-hidden">
      <AnimatePresence>
        {reactions.map((r) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, y: 20, scale: 0.6 }}
            animate={{ opacity: [0, 1, 1, 0], y: -260, scale: 1.1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 3.1, ease: "easeOut" }}
            style={{ left: `${r.leftPct}%` }}
            className="absolute bottom-2 flex flex-col items-center"
          >
            <span className="text-3xl drop-shadow-sm">{r.emoji}</span>
            <span className="mt-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
              {r.senderName}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Synced Live Captions Bar ---------------- */

export function LiveCaptionsBar({
  captions,
  enabled,
}: {
  captions: LiveCaptionItem[];
  enabled: boolean;
}) {
  if (!enabled && captions.length === 0) return null;

  return (
    <div className="pointer-events-none mx-auto mt-2 w-full max-w-3xl px-2">
      <div className="rounded-xl bg-slate-900/85 px-4 py-2.5 text-white shadow-lg backdrop-blur-xs">
        {captions.length === 0 ? (
          <p className="text-center text-xs text-slate-300">
            Live captions active — start speaking to broadcast captions...
          </p>
        ) : (
          <div className="space-y-1">
            {captions.map((c) => (
              <p key={c.id} className="text-xs leading-5">
                <span className="mr-1.5 font-semibold text-blue-300">{c.senderName}:</span>
                <span className="text-slate-100">{c.text}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Live Polls Panel ---------------- */

export function PollsPanel({
  polls,
  myPeerId,
  onCreatePoll,
  onVote,
}: {
  polls: MeetingPoll[];
  myPeerId: string;
  onCreatePoll: (question: string, options: string[]) => Promise<void>;
  onVote: (pollId: string, optionId: string) => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || valid.length < 2) return;
    await onCreatePoll(question.trim(), valid);
    setQuestion("");
    setOptions(["", ""]);
    setCreating(false);
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-slate-100 p-3.5">
        {!creating ? (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Start a new poll
          </button>
        ) : (
          <form onSubmit={handleCreate} className="space-y-2.5">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question..."
              autoFocus
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
            {options.map((opt, i) => (
              <input
                key={i}
                value={opt}
                onChange={(e) =>
                  setOptions((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))
                }
                placeholder={`Option ${i + 1}`}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            ))}
            <div className="flex items-center justify-between pt-1">
              {options.length < 5 ? (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => [...prev, ""])}
                  className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  + Add option
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-lg px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  Launch
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {polls.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <BarChart3 className="mb-2 h-7 w-7 text-slate-300" />
            <p className="text-xs font-medium text-slate-600">No polls yet</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Create a quick poll to get live votes from everyone in the call.
            </p>
          </div>
        ) : (
          polls.map((poll) => {
            const totalVotes = poll.options.reduce((sum, o) => sum + o.voters.length, 0);
            return (
              <div
                key={poll.id}
                className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3 space-y-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">{poll.question}</p>
                  <p className="text-[10px] text-slate-400">
                    By {poll.createdBy} • {totalVotes} vote{totalVotes === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="space-y-1.5">
                  {poll.options.map((opt) => {
                    const voted = opt.voters.includes(myPeerId);
                    const pct = totalVotes > 0 ? Math.round((opt.voters.length / totalVotes) * 100) : 0;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void onVote(poll.id, opt.id)}
                        className={`relative w-full overflow-hidden rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                          voted
                            ? "border-blue-500 bg-white"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-blue-50 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-medium text-slate-800">
                            {voted && <Check className="h-3.5 w-3.5 text-blue-600" />}
                            {opt.text}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">{pct}%</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ---------------- Device Settings Modal ---------------- */

export function DeviceSettingsModal({
  open,
  audioDevices,
  videoDevices,
  selectedAudioId,
  selectedVideoId,
  onSwitchDevice,
  onClose,
}: {
  open: boolean;
  audioDevices: MediaDeviceInfo[];
  videoDevices: MediaDeviceInfo[];
  selectedAudioId: string;
  selectedVideoId: string;
  onSwitchDevice: (kind: "audio" | "video", deviceId: string) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Settings className="h-4 w-4 text-blue-600" /> Audio & Video Settings
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Microphone</label>
                {audioDevices.length > 0 ? (
                  <CustomDropdown
                    value={selectedAudioId || audioDevices[0].deviceId}
                    onChange={(id) => void onSwitchDevice("audio", id)}
                    widthClass="w-full"
                    options={audioDevices.map((d, i) => ({
                      label: d.label || `Microphone ${i + 1}`,
                      value: d.deviceId,
                    }))}
                  />
                ) : (
                  <p className="text-xs text-slate-400">No microphones detected</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Camera</label>
                {videoDevices.length > 0 ? (
                  <CustomDropdown
                    value={selectedVideoId || videoDevices[0].deviceId}
                    onChange={(id) => void onSwitchDevice("video", id)}
                    widthClass="w-full"
                    options={videoDevices.map((d, i) => ({
                      label: d.label || `Camera ${i + 1}`,
                      value: d.deviceId,
                    }))}
                  />
                ) : (
                  <p className="text-xs text-slate-400">No cameras detected</p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-slate-900 px-5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
