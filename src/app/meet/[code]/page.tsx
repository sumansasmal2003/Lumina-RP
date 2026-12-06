"use client";

import React, { use, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Captions,
  Check,
  Circle,
  Copy,
  FileText,
  Globe,
  Hand,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Pin,
  PinOff,
  Send,
  Settings,
  ShieldCheck,
  Smile,
  Square,
  Users,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import {
  MeetAccessDeniedState,
  RemotePeer,
  useWebRTCMeeting,
} from "@/hooks/useWebRTCMeeting";
import {
  DeviceSettingsModal,
  FloatingReactionsOverlay,
  LiveCaptionsBar,
  PollsPanel,
  PreJoinLobby,
  REACTION_EMOJIS,
} from "@/components/workspace/meet/MeetExtras";
import {
  HostMeetSecurityPanel,
  MeetAccessGate,
} from "@/components/meet/MeetAccessControls";
import { MeetingRecord } from "@/types/workspace";

type MeetRoomRecord = MeetingRecord & {
  access?: "public" | "protected";
  allowedEmails?: string[];
};

function formatDuration(sec: number) {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return hrs > 0
    ? `${hrs}:${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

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

    const bindAndPlay = () => {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      if (stream && stream.getTracks().length > 0) {
        el.play()
          .then(() => setBlocked(false))
          .catch(() => setBlocked(true));
      }
    };

    bindAndPlay();

    if (!stream) return;
    stream.addEventListener("addtrack", bindAndPlay);
    return () => {
      stream.removeEventListener("addtrack", bindAndPlay);
    };
  }, [stream, trackCount]);

  return (
    <>
      <video ref={ref} autoPlay playsInline muted={muted} className={className} />
      {blocked && !muted && (
        <button
          type="button"
          onClick={() => {
            ref.current
              ?.play()
              .then(() => setBlocked(false))
              .catch(() => {});
          }}
          className="absolute right-3 top-3 z-20 rounded-full bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white shadow hover:bg-blue-700 cursor-pointer"
        >
          Click to enable audio
        </button>
      )}
    </>
  );
}

export default function MeetRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const normalizedCode = code.trim().toLowerCase();

  const [meeting, setMeeting] = useState<MeetRoomRecord | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<{
    _id: string;
    title: string;
    shareToken?: string;
  } | null>(null);
  const [initialIsHost, setInitialIsHost] = useState(false);
  const [initialAccessDenied, setInitialAccessDenied] =
    useState<MeetAccessDeniedState | null>(null);

  const [loading, setLoading] = useState(true);
  const [joined, setJoined] = useState(false);
  const [lobbyPrefs, setLobbyPrefs] = useState({
    name: "Guest",
    micOn: true,
    camOn: true,
    audioDeviceId: "",
    videoDeviceId: "",
  });

  const [chatText, setChatText] = useState("");
  const [copied, setCopied] = useState(false);
  const [sideDrawer, setSideDrawer] = useState<null | "chat" | "people" | "polls">(null);
  const [showReactionsBar, setShowReactionsBar] = useState(false);
  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);

  const stageContainerRef = useRef<HTMLDivElement>(null);

  // 1. Load room metadata & enforce Public vs Protected access before joining
  useEffect(() => {
    let active = true;
    setLoading(true);
    setInitialAccessDenied(null);

    fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;

        if (res.status === 401 || res.status === 403) {
          setInitialAccessDenied({
            status: res.status as 401 | 403,
            reason:
              data.reason === "email_not_invited"
                ? "email_not_invited"
                : "auth_required",
            meetingTitle: data.meetingTitle,
            currentEmail: data.currentEmail,
          });
          return;
        }

        if (res.status === 404) {
          setMeeting(null);
          return;
        }

        if (data.meeting) {
          setMeeting(data.meeting);
        }
        if (data.attachedDoc) {
          setAttachedDoc(data.attachedDoc);
        }
        if (typeof data.isHost === "boolean") {
          setInitialIsHost(data.isHost);
        }
        if (data.currentUser?.name) {
          setLobbyPrefs((prev) =>
            prev.name === "Guest" ? { ...prev, name: data.currentUser.name } : prev
          );
        }
      })
      .catch(() => {
        if (active) setMeeting(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [normalizedCode]);

  // 2. Auto-join when transferred from Docs MeetDockPanel or Meet Hub
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get("handoff") !== "1") return;

    const key = `worksuite_meet_handoff_${normalizedCode}`;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        localStorage.removeItem(key);
        const data = JSON.parse(raw);
        if (Date.now() - Number(data.ts || 0) < 30_000) {
          setLobbyPrefs({
            name: data.name || "Workspace Owner",
            micOn: data.micOn !== false,
            camOn: data.camOn !== false,
            audioDeviceId: data.audioDeviceId || "",
            videoDeviceId: data.videoDeviceId || "",
          });
          setJoined(true);
        }
      }
    } catch {
      // Fall back to Pre-Join Lobby if parsing fails
    }

    window.history.replaceState({}, "", window.location.pathname);
  }, [normalizedCode]);

  useEffect(() => {
    if (!joined) {
      setCallSeconds(0);
      return;
    }
    const t = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [joined]);

  const {
    myPeerId,
    isHost: rtcIsHost,
    accessDenied: rtcAccessDenied,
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
    captionsEnabled,
    captions,
    polls,
    speakingPeers,
    isRecording,
    recordingSeconds,
    audioDevices,
    videoDevices,
    selectedAudioId,
    selectedVideoId,
    toggleMic,
    toggleCam,
    toggleHand,
    sendReaction,
    toggleCaptions,
    toggleScreenShare,
    stopScreenShare,
    toggleRecording,
    switchDevice,
    createPoll,
    votePoll,
    sendChatMessage,
    leaveRoom,
  } = useWebRTCMeeting({
    code: normalizedCode,
    displayName: lobbyPrefs.name,
    enabled: joined && Boolean(meeting) && !initialAccessDenied,
    initialMicOn: lobbyPrefs.micOn,
    initialCamOn: lobbyPrefs.camOn,
    initialAudioDeviceId: lobbyPrefs.audioDeviceId,
    initialVideoDeviceId: lobbyPrefs.videoDeviceId,
  });

  const isHost = initialIsHost || rtcIsHost;
  const effectiveDenied = initialAccessDenied || rtcAccessDenied;

  // Google Meet Keyboard Shortcuts (Ctrl+D mic, Ctrl+E cam, Ctrl+Alt+H hand)
  useEffect(() => {
    if (!joined) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        toggleMic();
      } else if (mod && e.key.toLowerCase() === "e") {
        e.preventDefault();
        toggleCam();
      } else if (mod && e.altKey && e.key.toLowerCase() === "h") {
        e.preventDefault();
        toggleHand();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [joined, toggleMic, toggleCam, toggleHand]);

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const text = chatText;
    setChatText("");
    await sendChatMessage(text);
  };

  const handleFullscreenStage = () => {
    const el = stageContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) el.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center gap-2 bg-[#F8FAFC] text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading meeting room...
      </div>
    );
  }

  // Protected Meeting Gate (prompts Sign in or Register for unregistered emails)
  if (
    effectiveDenied &&
    (effectiveDenied.reason === "auth_required" ||
      effectiveDenied.reason === "email_not_invited")
  ) {
    return (
      <MeetAccessGate
        code={normalizedCode}
        reason={effectiveDenied.reason}
        meetingTitle={effectiveDenied.meetingTitle || meeting?.title}
        currentEmail={effectiveDenied.currentEmail}
      />
    );
  }

  if (!meeting) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        Meeting code &ldquo;{code}&rdquo; was not found.
      </div>
    );
  }

  if (!joined) {
    return (
      <PreJoinLobby
        title={meeting.title}
        code={meeting.code}
        initialName={lobbyPrefs.name}
        onJoin={(prefs) => {
          setLobbyPrefs(prefs);
          setJoined(true);
        }}
      />
    );
  }

  const allMessages = messages.length > 0 ? messages : meeting.messages;
  const totalUsers = remotePeers.length + 1;
  const raisedHandsCount =
    (handRaised ? 1 : 0) + remotePeers.filter((p) => p.handRaised).length;
  const roomAccess: "public" | "protected" = meeting.access || "public";
  const roomAllowedEmails = meeting.allowedEmails ?? [];

  const remotePresenter: RemotePeer | undefined = remotePeers.find((p) => p.isPresenting);
  const pinnedRemote: RemotePeer | undefined =
    pinnedId && pinnedId !== "self"
      ? remotePeers.find((p) => p.peerId === pinnedId)
      : undefined;

  const stageMode: "local-screen" | "remote-screen" | "pinned" | "grid" = screenSharing
    ? "local-screen"
    : remotePresenter
    ? "remote-screen"
    : pinnedRemote || pinnedId === "self"
    ? "pinned"
    : "grid";

  const isSpotlightLayout = stageMode !== "grid";

  const gridCols =
    totalUsers === 1
      ? "grid-cols-1 max-w-4xl"
      : totalUsers === 2
      ? "grid-cols-1 md:grid-cols-2 max-w-6xl"
      : totalUsers <= 4
      ? "grid-cols-1 sm:grid-cols-2 max-w-6xl"
      : "grid-cols-2 lg:grid-cols-3 max-w-7xl";

  const selfSpeaking = speakingPeers.includes("self");

  return (
    <div className="flex h-screen flex-col bg-[#F8FAFC] overflow-hidden">
      {/* Floating Emoji Reactions */}
      <FloatingReactionsOverlay reactions={reactions} />

      {/* Top Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 animate-pulse" />
          <h1 className="truncate text-sm font-semibold text-slate-900">{meeting.title}</h1>

          {/* Public / Protected Access Indicator Pill */}
          <button
            type="button"
            disabled={!isHost}
            onClick={() => {
              if (isHost) setShowSecurityPanel((s) => !s);
            }}
            title={
              isHost
                ? "Click to change meeting access settings"
                : roomAccess === "protected"
                ? "Protected meeting (invited emails only)"
                : "Public meeting (guests allowed)"
            }
            className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-colors ${
              roomAccess === "protected"
                ? "border-amber-200 bg-amber-50 text-amber-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            } ${isHost ? "cursor-pointer hover:opacity-85" : "cursor-default"}`}
          >
            {roomAccess === "protected" ? (
              <Lock className="h-3 w-3" />
            ) : (
              <Globe className="h-3 w-3" />
            )}
            <span>{roomAccess === "protected" ? "Protected" : "Public"}</span>
          </button>

          {isRecording && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 border border-rose-200">
              <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse" />
              REC {formatDuration(recordingSeconds)}
            </span>
          )}

          {raisedHandsCount > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200">
              <Hand className="h-3 w-3" /> {raisedHandsCount} raised
            </span>
          )}

          {mediaError && (
            <span className="hidden lg:inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
              {mediaError}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {attachedDoc?.shareToken && (
            <a
              href={`/share/doc/${attachedDoc.shareToken}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
            >
              <FileText className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{attachedDoc.title}</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy Link"}
          </button>
        </div>
      </header>

      {/* Main Stage + Optional Side Drawer */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex flex-1 min-w-0 flex-col p-4 overflow-hidden">
          {isSpotlightLayout ? (
            <div className="flex flex-1 min-h-0 flex-col lg:flex-row gap-3.5">
              {/* Primary Presentation / Spotlight Stage */}
              <div
                ref={stageContainerRef}
                className="relative flex flex-1 min-h-[260px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm"
              >
                <div className="flex items-center justify-between gap-3 bg-slate-900/90 px-4 py-2 text-white backdrop-blur-xs z-10">
                  <div className="flex items-center gap-2 min-w-0">
                    <MonitorUp className="h-4 w-4 shrink-0 text-blue-400" />
                    <span className="truncate text-xs font-medium">
                      {stageMode === "local-screen"
                        ? "You are presenting your screen to everyone"
                        : stageMode === "remote-screen"
                        ? `${remotePresenter?.name} is presenting`
                        : stageMode === "pinned" && pinnedId === "self"
                        ? `${lobbyPrefs.name} (Pinned)`
                        : `${pinnedRemote?.name} (Pinned)`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {stageMode === "local-screen" && (
                      <button
                        type="button"
                        onClick={() => void stopScreenShare()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        <MonitorOff className="h-3 w-3" /> Stop presenting
                      </button>
                    )}
                    {stageMode === "pinned" && (
                      <button
                        type="button"
                        onClick={() => setPinnedId(null)}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-600 cursor-pointer"
                      >
                        <PinOff className="h-3 w-3" /> Unpin
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleFullscreenStage}
                      title="Fullscreen presentation"
                      className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="relative flex-1 min-h-0 flex items-center justify-center bg-slate-950">
                  {stageMode === "local-screen" && (
                    <StreamVideo
                      stream={localScreenStream}
                      muted={true}
                      className="h-full w-full object-contain"
                    />
                  )}
                  {stageMode === "remote-screen" && remotePresenter && (
                    <StreamVideo
                      stream={remotePresenter.stream}
                      trackCount={remotePresenter.trackCount}
                      muted={false}
                      className="h-full w-full object-contain"
                    />
                  )}
                  {stageMode === "pinned" && pinnedId === "self" && (
                    <StreamVideo
                      stream={localCameraStream}
                      muted={true}
                      className="h-full w-full object-contain"
                    />
                  )}
                  {stageMode === "pinned" && pinnedRemote && (
                    <StreamVideo
                      stream={pinnedRemote.stream}
                      trackCount={pinnedRemote.trackCount}
                      muted={false}
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
              </div>

              {/* Participant Camera Filmstrip */}
              <div className="flex lg:w-56 shrink-0 flex-row lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto pb-1 lg:pb-0">
                {!(stageMode === "pinned" && pinnedId === "self") && (
                  <div
                    className={`group relative aspect-video w-44 lg:w-full shrink-0 overflow-hidden rounded-xl bg-slate-900 shadow-xs transition-all ${
                      selfSpeaking
                        ? "ring-2 ring-blue-500 ring-offset-2"
                        : "border border-slate-200/80"
                    }`}
                  >
                    <StreamVideo
                      stream={localCameraStream}
                      muted={true}
                      className={`h-full w-full object-cover ${
                        camOn ? "opacity-100" : "opacity-0 pointer-events-none"
                      }`}
                    />
                    {!camOn && (
                      <div className="absolute inset-0 flex items-center justify-center text-white">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-sm font-bold uppercase">
                          {lobbyPrefs.name[0] || "Y"}
                        </div>
                      </div>
                    )}
                    {handRaised && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-900 shadow">
                        <Hand className="h-3 w-3" />
                      </span>
                    )}
                    <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white">
                      {!micOn && <MicOff className="h-3 w-3 text-rose-400" />}
                      <span>{lobbyPrefs.name} (You)</span>
                    </div>
                  </div>
                )}

                {remotePeers.map((peer) => {
                  if (stageMode === "remote-screen" && peer.peerId === remotePresenter?.peerId) {
                    return null;
                  }
                  if (stageMode === "pinned" && peer.peerId === pinnedRemote?.peerId) {
                    return null;
                  }
                  const hasVideo =
                    Boolean(
                      peer.stream
                        ?.getVideoTracks()
                        .some((t) => t.readyState === "live")
                    ) && peer.camOn;
                  const speaking = speakingPeers.includes(peer.peerId);
                  return (
                    <div
                      key={peer.peerId}
                      className={`group relative aspect-video w-44 lg:w-full shrink-0 overflow-hidden rounded-xl bg-slate-900 shadow-xs transition-all ${
                        speaking
                          ? "ring-2 ring-blue-500 ring-offset-2"
                          : "border border-slate-200/80"
                      }`}
                    >
                      <StreamVideo
                        stream={peer.stream}
                        trackCount={peer.trackCount}
                        muted={false}
                        className={`h-full w-full object-cover ${
                          hasVideo ? "opacity-100" : "opacity-0 pointer-events-none"
                        }`}
                      />
                      {!hasVideo && (
                        <div className="absolute inset-0 flex items-center justify-center text-white">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold uppercase">
                            {peer.name[0] || "P"}
                          </div>
                        </div>
                      )}
                      {peer.handRaised && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-900 shadow">
                          <Hand className="h-3 w-3" />
                        </span>
                      )}
                      <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white">
                        {!peer.micOn && <MicOff className="h-3 w-3 text-rose-400" />}
                        <span>{peer.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPinnedId(peer.peerId)}
                        title="Pin to main stage"
                        className="absolute right-2 top-2 rounded-full bg-slate-900/70 p-1.5 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Equal Grid View */
            <div className="flex flex-1 items-center justify-center overflow-y-auto">
              <div className={`grid w-full gap-4 ${gridCols}`}>
                {/* Local User Tile */}
                <div
                  className={`group relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-900 shadow-sm transition-all ${
                    selfSpeaking
                      ? "ring-3 ring-blue-500 ring-offset-2"
                      : "border border-slate-200"
                  }`}
                >
                  <StreamVideo
                    stream={localCameraStream}
                    muted={true}
                    className={`h-full w-full object-cover ${
                      camOn ? "opacity-100" : "opacity-0 pointer-events-none"
                    }`}
                  />
                  {!camOn && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-xl font-bold uppercase">
                        {lobbyPrefs.name[0] || "Y"}
                      </div>
                      <p className="mt-2 text-xs text-slate-300">Camera Off</p>
                    </div>
                  )}
                  {handRaised && (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-semibold text-slate-900 shadow">
                      <Hand className="h-3.5 w-3.5" /> Hand raised
                    </span>
                  )}
                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                    {!micOn && <MicOff className="h-3.5 w-3.5 text-rose-400" />}
                    <span>{lobbyPrefs.name} (You)</span>
                    {isHost && (
                      <span className="rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px]">
                        Host
                      </span>
                    )}
                  </div>
                  {totalUsers > 1 && (
                    <button
                      type="button"
                      onClick={() => setPinnedId("self")}
                      title="Pin to main stage"
                      className="absolute right-3 top-3 rounded-full bg-slate-900/70 p-2 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Remote Participant Tiles */}
                {remotePeers.map((peer) => {
                  const hasVideo =
                    Boolean(
                      peer.stream
                        ?.getVideoTracks()
                        .some((t) => t.readyState === "live")
                    ) && peer.camOn;
                  const speaking = speakingPeers.includes(peer.peerId);
                  return (
                    <div
                      key={peer.peerId}
                      className={`group relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-900 shadow-sm transition-all ${
                        speaking
                          ? "ring-3 ring-blue-500 ring-offset-2"
                          : "border border-slate-200"
                      }`}
                    >
                      <StreamVideo
                        stream={peer.stream}
                        trackCount={peer.trackCount}
                        muted={false}
                        className={`h-full w-full object-cover ${
                          hasVideo ? "opacity-100" : "opacity-0 pointer-events-none"
                        }`}
                      />
                      {!hasVideo && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 text-xl font-bold uppercase">
                            {peer.name[0] || "P"}
                          </div>
                          <p className="mt-2 text-xs text-slate-300">
                            {peer.connectionState === "connected"
                              ? "Camera Off"
                              : "Connecting..."}
                          </p>
                        </div>
                      )}
                      {peer.handRaised && (
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-semibold text-slate-900 shadow">
                          <Hand className="h-3.5 w-3.5" /> Hand raised
                        </span>
                      )}
                      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                        {!peer.micOn && <MicOff className="h-3.5 w-3.5 text-rose-400" />}
                        <span>{peer.name}</span>
                        {peer.isHost && (
                          <span className="rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px]">
                            Host
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setPinnedId(peer.peerId)}
                        title="Pin to main stage"
                        className="absolute right-3 top-3 rounded-full bg-slate-900/70 p-2 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Synced Live Captions Bar */}
          <LiveCaptionsBar captions={captions} enabled={captionsEnabled} />
        </div>

        {/* Collapsible Right Drawer: People / Chat / Polls */}
        <AnimatePresence>
          {sideDrawer && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex shrink-0 flex-col border-l border-slate-200 bg-white overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <span className="text-xs font-semibold text-slate-900">
                  {sideDrawer === "chat"
                    ? "In-Call Messages"
                    : sideDrawer === "polls"
                    ? "Live Polls"
                    : `People (${totalUsers})`}
                </span>
                <button
                  type="button"
                  onClick={() => setSideDrawer(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {sideDrawer === "chat" && (
                <>
                  <div className="flex-1 space-y-2 overflow-y-auto p-4">
                    {allMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl px-3 py-2 text-xs ${
                          m.sender === "System"
                            ? "bg-slate-50 text-center text-[11px] text-slate-500"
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
                    className="flex gap-2 border-t border-slate-200 p-3"
                  >
                    <input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Send a message to everyone..."
                      className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-blue-600 p-2 text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </>
              )}

              {sideDrawer === "people" && (
                <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
                  {/* Self */}
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold uppercase text-white">
                        {lobbyPrefs.name[0] || "Y"}
                      </div>
                      <span className="text-xs font-medium text-slate-800">
                        {lobbyPrefs.name} (You)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {handRaised && <Hand className="h-3.5 w-3.5 text-amber-500" />}
                      {!micOn && <MicOff className="h-3.5 w-3.5 text-rose-500" />}
                    </div>
                  </div>

                  {/* Remote Peers (raised hands sorted first) */}
                  {[...remotePeers]
                    .sort((a, b) => Number(b.handRaised) - Number(a.handRaised))
                    .map((peer) => (
                      <div
                        key={peer.peerId}
                        className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold uppercase text-white">
                            {peer.name[0] || "P"}
                          </div>
                          <div>
                            <span className="text-xs font-medium text-slate-800">{peer.name}</span>
                            {peer.isPresenting && (
                              <span className="ml-1.5 rounded-full bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-blue-700">
                                Presenting
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {peer.handRaised && <Hand className="h-3.5 w-3.5 text-amber-500" />}
                          {!peer.micOn && <MicOff className="h-3.5 w-3.5 text-rose-500" />}
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {sideDrawer === "polls" && (
                <PollsPanel
                  polls={polls}
                  myPeerId={myPeerId}
                  onCreatePoll={createPoll}
                  onVote={votePoll}
                />
              )}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Google Meet Complete Bottom Control Bar */}
      <footer className="relative grid h-16 shrink-0 grid-cols-3 items-center border-t border-slate-200/80 bg-white px-5">
        {/* Left: Call Timer & Room Code */}
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span className="hidden sm:inline font-mono text-slate-500">
            {formatDuration(callSeconds)}
          </span>
          <span className="hidden sm:inline text-slate-300">|</span>
          <span className="font-mono text-slate-800 truncate">{meeting.code}</span>
        </div>

        {/* Center: Full Meet Controls */}
        <div className="relative flex items-center justify-center gap-2">
          {/* Emoji Reaction Picker Popover */}
          <AnimatePresence>
            {showReactionsBar && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                className="absolute bottom-14 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-xl"
              >
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      void sendReaction(emoji);
                      setShowReactionsBar(false);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-lg hover:scale-125 hover:bg-slate-100 transition-transform cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={toggleMic}
            title="Microphone (Ctrl+D)"
            className={`rounded-full p-2.5 transition-colors cursor-pointer ${
              micOn
                ? "bg-slate-100 text-slate-800 hover:bg-slate-200"
                : "bg-rose-600 text-white hover:bg-rose-700"
            }`}
          >
            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleCam}
            title="Camera (Ctrl+E)"
            className={`rounded-full p-2.5 transition-colors cursor-pointer ${
              camOn
                ? "bg-slate-100 text-slate-800 hover:bg-slate-200"
                : "bg-rose-600 text-white hover:bg-rose-700"
            }`}
          >
            {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleCaptions}
            title="Toggle Live Captions (CC)"
            className={`hidden sm:inline-flex rounded-full p-2.5 transition-colors cursor-pointer ${
              captionsEnabled
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-slate-100 text-slate-800 hover:bg-slate-200"
            }`}
          >
            <Captions className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowReactionsBar((s) => !s)}
            title="Send a reaction"
            className={`rounded-full p-2.5 transition-colors cursor-pointer ${
              showReactionsBar
                ? "bg-blue-100 text-blue-700"
                : "bg-slate-100 text-slate-800 hover:bg-slate-200"
            }`}
          >
            <Smile className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleHand}
            title="Raise hand (Ctrl+Alt+H)"
            className={`rounded-full p-2.5 transition-colors cursor-pointer ${
              handRaised
                ? "bg-amber-400 text-slate-900 hover:bg-amber-500"
                : "bg-slate-100 text-slate-800 hover:bg-slate-200"
            }`}
          >
            <Hand className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void toggleScreenShare()}
            title={screenSharing ? "Stop presenting" : "Present screen"}
            className={`rounded-full p-2.5 transition-colors cursor-pointer ${
              screenSharing
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-slate-100 text-slate-800 hover:bg-slate-200"
            }`}
          >
            {screenSharing ? (
              <MonitorOff className="h-4 w-4" />
            ) : (
              <MonitorUp className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleRecording()}
            title={isRecording ? "Stop recording & save .webm" : "Record meeting"}
            className={`hidden md:inline-flex rounded-full p-2.5 transition-colors cursor-pointer ${
              isRecording
                ? "bg-rose-100 text-rose-600 hover:bg-rose-200"
                : "bg-slate-100 text-slate-800 hover:bg-slate-200"
            }`}
          >
            {isRecording ? (
              <Square className="h-4 w-4 fill-current" />
            ) : (
              <Circle className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            title="Audio & video settings"
            className="hidden md:inline-flex rounded-full bg-slate-100 p-2.5 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={async () => {
              await leaveRoom();
              setJoined(false);
            }}
            title="Leave call"
            className="rounded-full bg-rose-600 px-4 py-2.5 text-white hover:bg-rose-700 transition-colors cursor-pointer inline-flex items-center"
          >
            <PhoneOff className="h-4 w-4" />
          </button>
        </div>

        {/* Right: Host Security, People, Chat & Polls Drawers */}
        <div className="relative flex items-center justify-end gap-1.5">
          {isHost && (
            <>
              <button
                type="button"
                onClick={() => setShowSecurityPanel((s) => !s)}
                title="Host controls: Public vs Protected access"
                className={`relative rounded-full p-2.5 transition-colors cursor-pointer ${
                  showSecurityPanel
                    ? "bg-blue-50 text-blue-700"
                    : roomAccess === "protected"
                    ? "bg-amber-50 text-amber-700 hover:bg-amber-100"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
              </button>

              <AnimatePresence>
                {showSecurityPanel && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className="absolute bottom-14 right-0 z-50"
                  >
                    <HostMeetSecurityPanel
                      code={meeting.code}
                      access={roomAccess}
                      allowedEmails={roomAllowedEmails}
                      onUpdated={({ access, allowedEmails }) =>
                        setMeeting((prev) =>
                          prev ? { ...prev, access, allowedEmails } : prev
                        )
                      }
                      onClose={() => setShowSecurityPanel(false)}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          <button
            type="button"
            onClick={() => setSideDrawer((prev) => (prev === "people" ? null : "people"))}
            title="People"
            className={`relative rounded-full p-2.5 transition-colors cursor-pointer ${
              sideDrawer === "people"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Users className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-slate-800 px-1 text-[9px] font-bold text-white">
              {totalUsers}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSideDrawer((prev) => (prev === "chat" ? null : "chat"))}
            title="In-call chat"
            className={`relative rounded-full p-2.5 transition-colors cursor-pointer ${
              sideDrawer === "chat"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            {allMessages.length > 1 && sideDrawer !== "chat" && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-blue-600" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSideDrawer((prev) => (prev === "polls" ? null : "polls"))}
            title="Live polls"
            className={`relative rounded-full p-2.5 transition-colors cursor-pointer ${
              sideDrawer === "polls"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            {polls.length > 0 && sideDrawer !== "polls" && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500" />
            )}
          </button>
        </div>
      </footer>

      {/* Device Settings Modal */}
      <DeviceSettingsModal
        open={showSettings}
        audioDevices={audioDevices}
        videoDevices={videoDevices}
        selectedAudioId={selectedAudioId}
        selectedVideoId={selectedVideoId}
        onSwitchDevice={switchDevice}
        onClose={() => setShowSettings(false)}
      />
    </div>
  );
}
