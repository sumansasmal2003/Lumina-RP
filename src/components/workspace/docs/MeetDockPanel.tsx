"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FilePlus2,
  Hand,
  Maximize2,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Send,
  Smile,
  Users,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { useWebRTCMeeting } from "@/hooks/useWebRTCMeeting";
import {
  FloatingReactionsOverlay,
  REACTION_EMOJIS,
} from "@/components/workspace/meet/MeetExtras";
import { MeetingRecord } from "@/types/workspace";

function StreamVideo({
  stream,
  trackCount = 0,
  muted = false,
  className = "",
}: {
  stream: MediaStream | null;
  trackCount?: number;
  muted?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream && stream.getTracks().length > 0) {
      el.play()
        .then(() => setBlocked(false))
        .catch(() => setBlocked(true));
    }
  }, [stream, trackCount]);

  return (
    <>
      <video ref={ref} autoPlay playsInline muted={muted} className={className} />
      {blocked && !muted && (
        <button
          type="button"
          onClick={() => {
            ref.current?.play().then(() => setBlocked(false)).catch(() => {});
          }}
          className="absolute right-2 top-2 z-20 rounded-full bg-blue-600 px-2.5 py-1 text-[10px] font-semibold text-white shadow hover:bg-blue-700 cursor-pointer"
        >
          Enable audio
        </button>
      )}
    </>
  );
}

interface MeetDockPanelProps {
  meeting: MeetingRecord;
  onEndCall: () => void;
  onInsertNotes: (meeting: MeetingRecord) => void;
  onClose: () => void;
}

export function MeetDockPanel({
  meeting,
  onEndCall,
  onInsertNotes,
  onClose,
}: MeetDockPanelProps) {
  const [chatInput, setChatInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const {
  localCameraStream,
  localScreenStream,
  remotePeers,
  messages,
  micOn,
  camOn,
  handRaised,
  screenSharing,
  mediaError,
  reactions,
  speakingPeers,
  selectedAudioId,
  selectedVideoId,
  toggleMic,
  toggleCam,
  toggleHand,
  sendReaction,
  toggleScreenShare,
  stopScreenShare,
  sendChatMessage,
  leaveRoom,
} = useWebRTCMeeting({
  code: meeting.code,
  displayName: "Workspace Owner",
  enabled: true,
});

  const remotePresenter = remotePeers.find((p) => p.isPresenting);
  const isPresentingAny = screenSharing || Boolean(remotePresenter);

  const handleOpenFullRoom = () => {
  try {
    localStorage.setItem(
      `worksuite_meet_handoff_${meeting.code.toLowerCase()}`,
      JSON.stringify({
        name: "Workspace Owner",
        micOn,
        camOn,
        audioDeviceId: selectedAudioId,
        videoDeviceId: selectedVideoId,
        ts: Date.now(),
      })
    );
  } catch {
    // Ignore storage errors and fall back to lobby
  }

  // Open synchronously inside click gesture so popup blockers allow it
  window.open(`/meet/${meeting.code}?handoff=1`, "_blank", "noopener");

  // Unmount dock immediately to release camera lock and remove old peerId
  onEndCall();
};

  const handleLeave = async () => {
    await leaveRoom();
    onEndCall();
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput;
    setChatInput("");
    await sendChatMessage(text);
  };

  const copyRoomLink = () => {
    const url = `${window.location.origin}/meet/${meeting.code}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const allMessages = messages.length > 0 ? messages : meeting.messages;

  return (
    <aside
      className={`print:hidden relative flex shrink-0 flex-col border-l border-slate-200/80 bg-white transition-all duration-200 ${
        isPresentingAny ? "w-[440px]" : "w-80"
      }`}
    >
      <FloatingReactionsOverlay reactions={reactions} />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="truncate text-xs font-semibold text-slate-900">
              {meeting.title}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="font-mono">{meeting.code}</span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Users className="h-3 w-3" /> {remotePeers.length + 1}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleOpenFullRoom}
            title="Move call to full meeting room"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Video & Presentation Area */}
      <div className="p-3 space-y-2.5 border-b border-slate-100 max-h-[58vh] overflow-y-auto">
        {isPresentingAny && (
          <div
            ref={stageRef}
            className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 shadow-xs"
          >
            <div className="flex items-center justify-between bg-slate-900 px-3 py-1.5 text-white">
              <span className="truncate text-[11px] font-medium flex items-center gap-1.5">
                <MonitorUp className="h-3.5 w-3.5 text-blue-400" />
                {screenSharing ? "You are presenting" : `${remotePresenter?.name} is presenting`}
              </span>
              <div className="flex items-center gap-1">
                {screenSharing && (
                  <button
                    type="button"
                    onClick={() => void stopScreenShare()}
                    className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Stop
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => stageRef.current?.requestFullscreen().catch(() => {})}
                  title="Fullscreen"
                  className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="relative aspect-video w-full bg-slate-950">
              {screenSharing ? (
                <StreamVideo
                  stream={localScreenStream}
                  muted={true}
                  className="h-full w-full object-contain"
                />
              ) : (
                remotePresenter && (
                  <StreamVideo
                    stream={remotePresenter.stream}
                    trackCount={remotePresenter.trackCount}
                    muted={false}
                    className="h-full w-full object-contain"
                  />
                )
              )}
            </div>
          </div>
        )}

        <div className={`grid gap-2 ${isPresentingAny ? "grid-cols-2" : "grid-cols-1"}`}>
          {remotePeers.map((peer) => {
            if (remotePresenter && peer.peerId === remotePresenter.peerId) return null;
            const hasVideo = Boolean(peer.stream?.getVideoTracks().length) && peer.camOn;
            const speaking = speakingPeers.includes(peer.peerId);
            return (
              <div
                key={peer.peerId}
                className={`relative aspect-video w-full overflow-hidden rounded-xl bg-slate-900 ${
                  speaking ? "ring-2 ring-blue-500" : ""
                }`}
              >
                <StreamVideo
                  stream={peer.stream}
                  trackCount={peer.trackCount}
                  muted={false}
                  className={`h-full w-full object-cover ${hasVideo ? "opacity-100" : "opacity-0"}`}
                />
                {!hasVideo && (
                  <div className="absolute inset-0 flex items-center justify-center text-white">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold uppercase">
                      {peer.name[0] || "G"}
                    </div>
                  </div>
                )}
                {peer.handRaised && (
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-amber-400 p-1 text-slate-900 shadow">
                    <Hand className="h-2.5 w-2.5" />
                  </span>
                )}
                <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  {!peer.micOn && <MicOff className="h-2.5 w-2.5 text-rose-400" />}
                  <span>{peer.name}</span>
                </div>
              </div>
            );
          })}

          <div
            className={`relative aspect-video w-full overflow-hidden rounded-xl bg-slate-900 ${
              speakingPeers.includes("self") ? "ring-2 ring-blue-500" : ""
            }`}
          >
            <StreamVideo
              stream={localCameraStream}
              muted={true}
              className={`h-full w-full object-cover ${camOn ? "opacity-100" : "opacity-0"}`}
            />
            {!camOn && (
              <div className="absolute inset-0 flex items-center justify-center text-white">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-xs font-bold">
                  W
                </div>
              </div>
            )}
            {handRaised && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-amber-400 p-1 text-slate-900 shadow">
                <Hand className="h-2.5 w-2.5" />
              </span>
            )}
            <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-medium text-white">
              {!micOn && <MicOff className="h-2.5 w-2.5 text-rose-400" />}
              <span>You</span>
            </div>
          </div>
        </div>

        {mediaError && <p className="text-[10px] text-amber-600">{mediaError}</p>}

        {/* Quick Emoji Strip */}
        {showEmojis && (
          <div className="flex items-center justify-between rounded-full border border-slate-200 bg-slate-50 px-2 py-1">
            {REACTION_EMOJIS.slice(0, 6).map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => {
                  void sendReaction(e);
                  setShowEmojis(false);
                }}
                className="text-base hover:scale-125 transition-transform cursor-pointer"
              >
                {e}
              </button>
            ))}
          </div>
        )}

        {/* Call Controls */}
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={toggleMic}
            title={micOn ? "Mute mic" : "Unmute mic"}
            className={`rounded-full p-2 transition-colors cursor-pointer ${
              micOn ? "bg-slate-100 text-slate-800" : "bg-rose-100 text-rose-600"
            }`}
          >
            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleCam}
            title={camOn ? "Turn off camera" : "Turn on camera"}
            className={`rounded-full p-2 transition-colors cursor-pointer ${
              camOn ? "bg-slate-100 text-slate-800" : "bg-rose-100 text-rose-600"
            }`}
          >
            {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleHand}
            title="Raise hand"
            className={`rounded-full p-2 transition-colors cursor-pointer ${
              handRaised ? "bg-amber-400 text-slate-900" : "bg-slate-100 text-slate-800"
            }`}
          >
            <Hand className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowEmojis((s) => !s)}
            title="Send reaction"
            className={`rounded-full p-2 transition-colors cursor-pointer ${
              showEmojis ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-800"
            }`}
          >
            <Smile className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void toggleScreenShare()}
            title={screenSharing ? "Stop presenting" : "Present screen"}
            className={`rounded-full p-2 transition-colors cursor-pointer ${
              screenSharing ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"
            }`}
          >
            {screenSharing ? <MonitorOff className="h-4 w-4" /> : <MonitorUp className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleLeave}
            title="Leave meeting"
            className="rounded-full bg-rose-600 p-2 text-white hover:bg-rose-700 transition-colors cursor-pointer"
          >
            <PhoneOff className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={copyRoomLink}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy Link"}
          </button>
          <button
            type="button"
            onClick={() => onInsertNotes(meeting)}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-blue-50 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
          >
            <FilePlus2 className="h-3 w-3" /> Insert Notes
          </button>
        </div>
      </div>

      {/* Synced Chat */}
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {allMessages.map((m) => (
          <div
            key={m.id}
            className={`rounded-lg px-2.5 py-1.5 text-xs ${
              m.sender === "System"
                ? "bg-slate-50 text-[11px] text-slate-500 text-center"
                : "bg-slate-100/80 text-slate-800"
            }`}
          >
            {m.sender !== "System" && (
              <p className="text-[10px] font-semibold text-slate-500">{m.sender}</p>
            )}
            <p>{m.text}</p>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleChatSubmit}
        className="flex items-center gap-1.5 border-t border-slate-200/80 p-2.5"
      >
        <input
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder="Message in call..."
          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-lg bg-slate-900 p-2 text-white hover:bg-slate-800 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
