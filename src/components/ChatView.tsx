"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FastForward,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Pencil,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  User,
  Wand2,
  X,
} from "lucide-react";
import { Character, ChatSession, Message } from "@/types/roleplay";
import {
  SCENE_ASPECT_RATIOS,
  SCENE_STYLES,
  getDefaultStyleForCategory,
} from "@/lib/scene-prompt";

interface ChatViewProps {
  character: Character;
  session: ChatSession;
  isGenerating: boolean;
  generatingImageMsgId: string | null;
  isSummarizingMemory: boolean;
  onSendMessage: (content: string) => void;
  onContinueChat: () => void;
  onGenerateSceneImage: (
    messageId: string,
    options?: { style?: string; aspectRatio?: string; customPrompt?: string }
  ) => void;
  onRegenerateLast: () => void;
  onSwitchSwipe: (messageId: string, nextIndex: number) => void;
  onEditMessage: (messageId: string, newContent: string) => void;
  onResetChat: () => void;
  onUpdateSessionMeta: (
    memoryNotes: string,
    userPersona: { name: string; details: string }
  ) => void;
  onSummarizeMemoryNow: () => void;
  onBackToDiscover: () => void;
  onStopGenerating: () => void;
}

/** Renders *narration/actions* in subtle italicized roleplay style */
/** Renders *narration/actions* in subtle italicized roleplay style (including unclosed line-end asterisks) */
function formatRoleplayText(text: string) {
  return text.split("\n").map((line, lineIdx, lines) => {
    const segments = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\*(?!\s)[^*]+$)/g);

    return (
      <React.Fragment key={lineIdx}>
        {segments.map((segment, index) => {
          if (!segment) return null;

          if (
            segment.startsWith("**") &&
            segment.endsWith("**") &&
            segment.length > 4
          ) {
            return (
              <strong key={index} className="font-semibold text-[#1f1f1f]">
                {segment.slice(2, -2)}
              </strong>
            );
          }

          if (
            segment.startsWith("*") &&
            !segment.startsWith("**") &&
            !/^\*\s/.test(segment) &&
            segment.length > 1
          ) {
            const isClosed = segment.endsWith("*") && segment.length > 2;
            const innerText = isClosed
              ? segment.slice(1, -1)
              : segment.slice(1);

            if (innerText.trim().length > 0) {
              return (
                <em key={index} className="text-[#5f6368] italic font-normal">
                  {innerText}
                </em>
              );
            }
          }

          return <span key={index}>{segment}</span>;
        })}
        {lineIdx < lines.length - 1 && "\n"}
      </React.Fragment>
    );
  });
} 

export default function ChatView({
  character,
  session,
  isGenerating,
  generatingImageMsgId,
  isSummarizingMemory,
  onSendMessage,
  onContinueChat,
  onGenerateSceneImage,
  onRegenerateLast,
  onSwitchSwipe,
  onEditMessage,
  onResetChat,
  onUpdateSessionMeta,
  onSummarizeMemoryNow,
  onBackToDiscover,
  onStopGenerating,
}: ChatViewProps) {
  const [input, setInput] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const [memoryDraft, setMemoryDraft] = useState(session.memoryNotes);
  const [personaName, setPersonaName] = useState(session.userPersona.name);
  const [personaDetails, setPersonaDetails] = useState(
    session.userPersona.details
  );

  const [scenePickerMsgId, setScenePickerMsgId] = useState<string | null>(null);
  const [sceneStyle, setSceneStyle] = useState<string>(() =>
    getDefaultStyleForCategory(character.category)
  );
  const [sceneRatio, setSceneRatio] = useState<string>(
    "3:4 Portrait (832×1152)"
  );
  const [customScenePrompt, setCustomScenePrompt] = useState("");
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    prompt: string;
  } | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const msgRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const lastRawMessage = session.messages[session.messages.length - 1];
  const prevMsgCountRef = useRef(session.messages.length);
  const prevSessionIdRef = useRef(session.id);

  const updateScrollButtonVisibility = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distanceFromBottom > 140);
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    const id = requestAnimationFrame(updateScrollButtonVisibility);
    return () => cancelAnimationFrame(id);
  }, [session.id, session.messages.length, generatingImageMsgId]);

  useEffect(() => {
    setSceneStyle(getDefaultStyleForCategory(character.category));
    setScenePickerMsgId(null);
    setCustomScenePrompt("");
  }, [character.id, character.category]);

  useEffect(() => {
    setMemoryDraft(session.memoryNotes);
    setPersonaName(session.userPersona.name);
    setPersonaDetails(session.userPersona.details);
    setEditingMsgId(null);
    setEditDraft("");
    setScenePickerMsgId(null);
    setCustomScenePrompt("");
  }, [session.id, session.memoryNotes, session.userPersona]);

  useEffect(() => {
    if (isGenerating) {
      setEditingMsgId(null);
      setScenePickerMsgId(null);
    }
  }, [isGenerating]);

  // Only auto-scroll to the bottom on chat switch, newly added message, or live text streaming
  useEffect(() => {
    const isNewSession = prevSessionIdRef.current !== session.id;
    const isNewMessage = session.messages.length > prevMsgCountRef.current;

    prevSessionIdRef.current = session.id;
    prevMsgCountRef.current = session.messages.length;

    if (isNewSession || isNewMessage || isGenerating) {
      bottomRef.current?.scrollIntoView({
        behavior: isNewSession ? "auto" : "smooth",
      });
    }
  }, [
    session.id,
    session.messages.length,
    lastRawMessage?.content,
    isGenerating,
  ]);

  // Keep the message being visualized gently in view without jumping to the bottom
  useEffect(() => {
    if (!generatingImageMsgId) return;
    msgRefs.current[generatingImageMsgId]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [generatingImageMsgId]);

  useEffect(() => {
    if (editingMsgId && editTextareaRef.current) {
      const el = editTextareaRef.current;
      el.focus();
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editingMsgId]);

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed || isGenerating) return;
    onSendMessage(trimmed);
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const insertActionWrapper = () => {
    const el = textareaRef.current;
    if (!el) {
      setInput((prev) => `${prev}*action* `);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = input.slice(start, end) || "action";
    const updated = `${input.slice(0, start)}*${selected}*${input.slice(end)}`;
    setInput(updated);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + 1, start + 1 + selected.length);
    });
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const startEditing = (msg: Message) => {
    if (isGenerating) return;
    setEditingMsgId(msg.id);
    setEditDraft(msg.content);
  };

  const cancelEditing = () => {
    setEditingMsgId(null);
    setEditDraft("");
  };

  const saveEditing = (msgId: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    onEditMessage(msgId, trimmed);
    setEditingMsgId(null);
    setEditDraft("");
  };

  const handleSaveMeta = () => {
    onUpdateSessionMeta(memoryDraft, {
      name: personaName.trim() || "Traveler",
      details: personaDetails.trim(),
    });
  };

  const triggerSceneGeneration = (msgId: string) => {
    if (generatingImageMsgId !== null) return;
    const manual = customScenePrompt.trim();
    setScenePickerMsgId(null);
    setCustomScenePrompt("");
    onGenerateSceneImage(msgId, {
      style: sceneStyle,
      aspectRatio: sceneRatio,
      customPrompt: manual || undefined,
    });
  };

  // Only render messages with actual text so empty streaming placeholders never show premature headers/buttons
  const visibleMessages = session.messages.filter(
    (m) => m.content.trim().length > 0
  );

  const isWaitingForFirstToken =
    isGenerating &&
    (!lastRawMessage ||
      lastRawMessage.role === "user" ||
      lastRawMessage.content.trim().length === 0);

  const showSuggestions = session.messages.length <= 2 && !isGenerating;

  return (
    <div className="flex-1 h-screen flex bg-white overflow-hidden">
      {/* Main Chat Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Minimal Gemini-style Header */}
        <header className="shrink-0 h-16 px-4 sm:px-6 border-b border-[#e3e7ed]/70 bg-white/90 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToDiscover}
              title="Back to Discover"
              className="p-2 rounded-full hover:bg-[#f0f4f9] text-[#444746] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${character.avatarBg} ${character.avatarText}`}
            >
              {character.avatarInitials}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-[15px] text-[#1f1f1f] truncate">
                  {character.name}
                </h2>
                <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f0f4f9] text-[#444746]">
                  {character.category}
                </span>
              </div>
              <p className="text-xs text-[#747775] truncate">
                {character.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isSummarizingMemory && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#e8f0fe] text-[#0b57d0] text-[11px] font-medium">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Updating memory...</span>
              </span>
            )}
            <button
              type="button"
              onClick={onResetChat}
              title="Restart roleplay"
              className="p-2.5 rounded-full hover:bg-[#f0f4f9] text-[#444746] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              title="Character scenario & memory"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                drawerOpen
                  ? "bg-[#d3e3fd] text-[#041e49]"
                  : "bg-[#f0f4f9] hover:bg-[#e1e7ef] text-[#1f1f1f]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Context</span>
            </button>
          </div>
        </header>

        {/* Scrollable Message Thread */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          <div
            ref={scrollContainerRef}
            onScroll={updateScrollButtonVisibility}
            className="flex-1 overflow-y-auto px-4 sm:px-6 py-8"
          >
            <div className="max-w-3xl mx-auto space-y-7">
              {/* Compact Scenario Banner */}
              <div className="p-4 rounded-2xl bg-[#f8fafd] border border-[#e3e7ed]/80 flex items-start gap-3">
                <BookOpen className="w-4 h-4 text-[#0b57d0] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-[#444746]">
                  <span className="font-semibold text-[#1f1f1f]">Scene: </span>
                  {character.scenario}
                </div>
              </div>

              {/* Messages */}
              {visibleMessages.map((msg, idx) => {
                const isUser = msg.role === "user";
                const isLastVisible = idx === visibleMessages.length - 1;
                const isLastAssistant = !isUser && isLastVisible;
                const isStreamingThisMessage = isLastAssistant && isGenerating;
                const isEditing = editingMsgId === msg.id;

                const swipes =
                  msg.swipes && msg.swipes.length > 0
                    ? msg.swipes
                    : [msg.content];
                const activeSwipeIdx = Math.min(
                  msg.activeSwipeIndex ?? 0,
                  swipes.length - 1
                );
                const totalSwipes = swipes.length;
                const canRegenerateOrSwipeNew =
                  isLastAssistant && visibleMessages.length > 1;
                const showSwipeSwitcher = !isUser && totalSwipes > 1;

                return (
                  <motion.div
                    key={msg.id}
                    ref={(el) => {
                      msgRefs.current[msg.id] = el;
                    }}
                    data-msg-id={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {isUser ? (
                      <div className="group flex flex-col items-end max-w-[85%] sm:max-w-[76%] w-full">
                        {isEditing ? (
                          <div className="w-full rounded-3xl bg-[#f8fafd] border border-[#0b57d0]/40 p-3.5 shadow-xs">
                            <textarea
                              ref={editTextareaRef}
                              rows={2}
                              value={editDraft}
                              onChange={(e) => {
                                setEditDraft(e.target.value);
                                e.target.style.height = "auto";
                                e.target.style.height = `${e.target.scrollHeight}px`;
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Escape") cancelEditing();
                                if (
                                  e.key === "Enter" &&
                                  (e.metaKey || e.ctrlKey)
                                ) {
                                  e.preventDefault();
                                  saveEditing(msg.id);
                                }
                              }}
                              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#1f1f1f] focus:outline-none"
                            />
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <span className="text-[11px] text-[#747775]">
                                Ctrl+Enter to save · Esc to cancel
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={cancelEditing}
                                  className="px-3 py-1.5 rounded-full hover:bg-[#e9eef6] text-xs font-medium text-[#444746] cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEditing(msg.id)}
                                  disabled={!editDraft.trim()}
                                  className="px-3.5 py-1.5 rounded-full bg-[#0b57d0] hover:bg-[#0842a0] disabled:bg-[#d5dbe3] text-white text-xs font-medium cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="rounded-3xl rounded-tr-md bg-[#f0f4f9] px-5 py-3.5 text-[15px] leading-relaxed text-[#1f1f1f] whitespace-pre-wrap">
                              {formatRoleplayText(msg.content)}
                            </div>

                            {!isGenerating && (
                              <div className="mt-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() => startEditing(msg)}
                                  title="Edit message"
                                  className="p-1.5 rounded-full hover:bg-[#f0f4f9] text-[#747775] hover:text-[#1f1f1f] transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(msg.id, msg.content)}
                                  title="Copy message"
                                  className="p-1.5 rounded-full hover:bg-[#f0f4f9] text-[#747775] hover:text-[#1f1f1f] transition-colors cursor-pointer"
                                >
                                  {copiedId === msg.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-start gap-3.5 max-w-[92%] sm:max-w-[88%] w-full">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 mt-0.5 ${character.avatarBg} ${character.avatarText}`}
                        >
                          {character.avatarInitials}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-semibold text-[#1f1f1f]">
                              {character.name}
                            </span>
                            <span className="text-[11px] text-[#747775]">
                              {msg.timestamp}
                            </span>
                          </div>

                          {isEditing ? (
                            <div className="rounded-2xl bg-[#f8fafd] border border-[#0b57d0]/40 p-3.5">
                              <textarea
                                ref={editTextareaRef}
                                rows={3}
                                value={editDraft}
                                onChange={(e) => {
                                  setEditDraft(e.target.value);
                                  e.target.style.height = "auto";
                                  e.target.style.height = `${e.target.scrollHeight}px`;
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Escape") cancelEditing();
                                  if (
                                    e.key === "Enter" &&
                                    (e.metaKey || e.ctrlKey)
                                  ) {
                                    e.preventDefault();
                                    saveEditing(msg.id);
                                  }
                                }}
                                className="w-full resize-none bg-transparent text-[15px] leading-[1.7] text-[#1f1f1f] focus:outline-none"
                              />
                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                <span className="text-[11px] text-[#747775]">
                                  Use *asterisks* for actions · Ctrl+Enter to save
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={cancelEditing}
                                    className="px-3 py-1.5 rounded-full hover:bg-[#e9eef6] text-xs font-medium text-[#444746] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => saveEditing(msg.id)}
                                    disabled={!editDraft.trim()}
                                    className="px-3.5 py-1.5 rounded-full bg-[#0b57d0] hover:bg-[#0842a0] disabled:bg-[#d5dbe3] text-white text-xs font-medium cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="text-[15px] leading-[1.7] text-[#1f1f1f] whitespace-pre-wrap font-semibold">
                                {formatRoleplayText(msg.content)}
                              </div>

                              {/* Action Bar: hidden while this message is actively streaming */}
                              {!isStreamingThisMessage && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                  {/* Swipeable Alternate Replies (< 1 / 3 >) */}
                                  {showSwipeSwitcher && (
                                    <div className="inline-flex items-center gap-0.5 rounded-full bg-[#f8fafd] border border-[#e3e7ed] px-1 py-0.5 mr-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onSwitchSwipe(
                                            msg.id,
                                            activeSwipeIdx - 1
                                          )
                                        }
                                        disabled={
                                          activeSwipeIdx === 0 || isGenerating
                                        }
                                        title="Previous reply"
                                        className="p-1 rounded-full hover:bg-[#e9eef6] text-[#444746] disabled:opacity-30 transition-colors cursor-pointer disabled:cursor-not-allowed"
                                      >
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                      </button>

                                      <span className="px-1.5 text-[11px] font-medium text-[#444746] tabular-nums select-none">
                                        {activeSwipeIdx + 1} / {totalSwipes}
                                      </span>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (activeSwipeIdx < totalSwipes - 1) {
                                            onSwitchSwipe(
                                              msg.id,
                                              activeSwipeIdx + 1
                                            );
                                          } else if (canRegenerateOrSwipeNew) {
                                            onRegenerateLast();
                                          }
                                        }}
                                        disabled={
                                          isGenerating ||
                                          (activeSwipeIdx === totalSwipes - 1 &&
                                            !canRegenerateOrSwipeNew)
                                        }
                                        title={
                                          activeSwipeIdx < totalSwipes - 1
                                            ? "Next reply"
                                            : "Generate alternate reply"
                                        }
                                        className="p-1 rounded-full hover:bg-[#e9eef6] text-[#444746] disabled:opacity-30 transition-colors cursor-pointer disabled:cursor-not-allowed"
                                      >
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopy(msg.id, msg.content)
                                    }
                                    title="Copy response"
                                    className="p-1.5 rounded-full hover:bg-[#f0f4f9] text-[#747775] hover:text-[#1f1f1f] transition-colors cursor-pointer"
                                  >
                                    {copiedId === msg.id ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => startEditing(msg)}
                                    disabled={isGenerating}
                                    title="Edit response"
                                    className="p-1.5 rounded-full hover:bg-[#f0f4f9] text-[#747775] hover:text-[#1f1f1f] transition-colors cursor-pointer disabled:opacity-40"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>

                                  {canRegenerateOrSwipeNew && (
                                    <button
                                      type="button"
                                      onClick={onRegenerateLast}
                                      disabled={isGenerating}
                                      title="Generate another reply"
                                      className="p-1.5 rounded-full hover:bg-[#f0f4f9] text-[#747775] hover:text-[#1f1f1f] transition-colors cursor-pointer disabled:opacity-40"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  {isLastAssistant && (
                                    <button
                                      type="button"
                                      onClick={onContinueChat}
                                      disabled={isGenerating}
                                      title="Forward / Continue response"
                                      className="p-1.5 rounded-full hover:bg-[#f0f4f9] text-[#747775] hover:text-[#0b57d0] transition-colors cursor-pointer disabled:opacity-40"
                                    >
                                      <FastForward className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCustomScenePrompt("");
                                      setScenePickerMsgId((prev) =>
                                        prev === msg.id ? null : msg.id
                                      );
                                    }}
                                    disabled={
                                      isGenerating ||
                                      generatingImageMsgId !== null
                                    }
                                    title="Visualize this scene"
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                                      scenePickerMsgId === msg.id
                                        ? "bg-[#d3e3fd] text-[#041e49]"
                                        : "hover:bg-[#f0f4f9] text-[#5f6368] hover:text-[#0b57d0]"
                                    }`}
                                  >
                                    {generatingImageMsgId === msg.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0b57d0]" />
                                    ) : (
                                      <ImageIcon className="w-3.5 h-3.5" />
                                    )}
                                    <span>
                                      {msg.sceneImage ? "Re-imagine" : "Scene"}
                                    </span>
                                  </button>
                                </div>
                              )}

                              {/* Inline Scene Style, Ratio & Raw Prompt Override Picker */}
                              <AnimatePresence>
                                {scenePickerMsgId === msg.id && (
                                  <motion.div
                                    initial={{ opacity: 0, y: -4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    className="mt-3 p-3.5 rounded-2xl bg-[#f8fafd] border border-[#e3e7ed] space-y-3"
                                  >
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {SCENE_STYLES.map((st) => (
                                        <button
                                          key={st}
                                          type="button"
                                          onClick={() => setSceneStyle(st)}
                                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                                            sceneStyle === st
                                              ? "bg-[#d3e3fd] text-[#041e49]"
                                              : "bg-white border border-[#e3e7ed] text-[#444746] hover:bg-[#f0f4f9]"
                                          }`}
                                        >
                                          {st}
                                        </button>
                                      ))}
                                    </div>

                                    <input
                                      type="text"
                                      value={customScenePrompt}
                                      onChange={(e) =>
                                        setCustomScenePrompt(e.target.value)
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          triggerSceneGeneration(msg.id);
                                        }
                                      }}
                                      placeholder="Optional: override with your own exact visual prompt (leave blank for auto)..."
                                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#e3e7ed] text-xs text-[#1f1f1f] placeholder:text-[#747775] focus:outline-none focus:border-[#0b57d0]"
                                    />

                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {SCENE_ASPECT_RATIOS.map((r) => {
                                          const shortLabel = r.split(" ")[0];
                                          return (
                                            <button
                                              key={r}
                                              type="button"
                                              onClick={() => setSceneRatio(r)}
                                              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                                                sceneRatio === r
                                                  ? "bg-[#1f1f1f] text-white"
                                                  : "bg-white border border-[#e3e7ed] text-[#444746] hover:bg-[#f0f4f9]"
                                              }`}
                                            >
                                              {shortLabel}
                                            </button>
                                          );
                                        })}
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          triggerSceneGeneration(msg.id)
                                        }
                                        disabled={generatingImageMsgId !== null}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0b57d0] hover:bg-[#0842a0] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                                      >
                                        <Wand2 className="w-3.5 h-3.5" />
                                        <span>Generate Scene</span>
                                      </button>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>

                              {/* Scene Generation Loading Shimmer */}
                              {generatingImageMsgId === msg.id && (
                                <div className="mt-3.5 rounded-2xl border border-[#e3e7ed] bg-[#f8fafd] p-4 flex items-center gap-3 max-w-lg">
                                  <div className="w-10 h-10 rounded-xl bg-[#d3e3fd] flex items-center justify-center shrink-0">
                                    <Loader2 className="w-5 h-5 text-[#0b57d0] animate-spin" />
                                  </div>
                                  <div>
                                    <p className="text-xs font-semibold text-[#1f1f1f]">
                                      Visualizing scene with ZeroGPU...
                                    </p>
                                    <p className="text-[11px] text-[#747775]">
                                      {sceneStyle} · {sceneRatio.split(" ")[0]}
                                    </p>
                                  </div>
                                </div>
                              )}

                              {/* Generated Scene Image Card */}
                              {msg.sceneImage &&
                                generatingImageMsgId !== msg.id && (
                                  <motion.div
                                    initial={{ opacity: 0, scale: 0.98 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="mt-3.5 overflow-hidden rounded-2xl border border-[#e3e7ed] bg-[#f8fafd] max-w-lg group/scene"
                                  >
                                    <div className="relative">
                                      <img
                                        src={msg.sceneImage.url}
                                        alt={`Scene with ${character.name}`}
                                        onClick={() =>
                                          setLightboxImage({
                                            url: msg.sceneImage!.url,
                                            prompt: msg.sceneImage!.prompt,
                                          })
                                        }
                                        className="w-full h-auto max-h-[420px] object-cover cursor-zoom-in block"
                                      />
                                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover/scene:opacity-100 transition-opacity">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setLightboxImage({
                                              url: msg.sceneImage!.url,
                                              prompt: msg.sceneImage!.prompt,
                                            })
                                          }
                                          title="View fullscreen"
                                          className="p-2 rounded-full bg-white/90 hover:bg-white text-[#1f1f1f] shadow-xs cursor-pointer"
                                        >
                                          <Maximize2 className="w-3.5 h-3.5" />
                                        </button>
                                        <a
                                          href={msg.sceneImage.url}
                                          download={`${character.name
                                            .toLowerCase()
                                            .replace(/\s+/g, "-")}-scene.webp`}
                                          title="Download scene image"
                                          className="p-2 rounded-full bg-white/90 hover:bg-white text-[#1f1f1f] shadow-xs cursor-pointer"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                        </a>
                                      </div>
                                    </div>

                                    <div className="px-3.5 py-2 flex items-center justify-between gap-2 text-[11px] text-[#5f6368] border-t border-[#e3e7ed]/80">
                                      <span className="truncate">
                                        {msg.sceneImage.style} ·{" "}
                                        {
                                          msg.sceneImage.aspectRatio.split(
                                            " "
                                          )[0]
                                        }
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onGenerateSceneImage(msg.id, {
                                            style: msg.sceneImage!.style,
                                            aspectRatio:
                                              msg.sceneImage!.aspectRatio,
                                          })
                                        }
                                        disabled={generatingImageMsgId !== null}
                                        className="inline-flex items-center gap-1 font-medium text-[#0b57d0] hover:underline shrink-0 cursor-pointer disabled:opacity-40"
                                      >
                                        <RefreshCw className="w-3 h-3" />
                                        <span>Regenerate</span>
                                      </button>
                                    </div>
                                  </motion.div>
                                )}
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}

              {/* Typing Indicator: shown ONLY while waiting for the very first token */}
              {isWaitingForFirstToken && (
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${character.avatarBg} ${character.avatarText}`}
                  >
                    {character.avatarInitials}
                  </div>
                  <div className="py-2.5 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#0b57d0]/60 animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-2 h-2 rounded-full bg-[#0b57d0]/60 animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-2 h-2 rounded-full bg-[#0b57d0]/60 animate-bounce" />
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          </div>

          {/* Floating Scroll-to-Bottom Button */}
          <AnimatePresence>
            {showScrollToBottom && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 8, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.92 }}
                transition={{ duration: 0.16 }}
                onClick={scrollToBottom}
                title="Jump to latest message"
                aria-label="Jump to latest message"
                className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-9 h-9 rounded-full bg-white hover:bg-[#f0f4f9] border border-[#e3e7ed] shadow-md text-[#444746] hover:text-[#0b57d0] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Composer */}
        <div className="shrink-0 bg-white px-4 sm:px-6 pt-2 pb-5">
          <div className="max-w-3xl mx-auto">
            {/* Smart Roleplay Suggestion Chips */}
            {showSuggestions && character.suggestedReplies.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {character.suggestedReplies.map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSendMessage(suggestion)}
                    className="text-left text-xs px-3.5 py-2 rounded-2xl bg-[#f8fafd] hover:bg-[#f0f4f9] border border-[#e3e7ed] text-[#444746] hover:text-[#1f1f1f] transition-colors cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            {/* Gemini Floating Pill Input */}
            <div className="rounded-[28px] bg-[#f0f4f9] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0b57d0]/25 border border-transparent focus-within:border-[#d3e3fd] transition-all px-4 py-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                }}
                onKeyDown={handleKeyDown}
                placeholder={`Reply to ${character.name}... (use *asterisks* for actions)`}
                className="w-full resize-none bg-transparent text-[15px] text-[#1f1f1f] placeholder:text-[#747775] focus:outline-none py-1.5 px-1 max-h-40"
              />

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={insertActionWrapper}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full hover:bg-[#e1e7ef] text-xs font-medium text-[#444746] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#0b57d0]" />
                    <span>*Action*</span>
                  </button>

                  <button
                    type="button"
                    onClick={onContinueChat}
                    disabled={isGenerating}
                    title="Complete cut-off reply or let character continue the scene"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-[#e1e7ef] text-xs font-medium text-[#444746] hover:text-[#0b57d0] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <FastForward className="w-3.5 h-3.5 text-[#0b57d0]" />
                    <span>Forward</span>
                  </button>
                </div>

                {isGenerating ? (
                  <button
                    type="button"
                    onClick={onStopGenerating}
                    className="w-9 h-9 rounded-full bg-[#1f1f1f] hover:bg-[#3c4043] text-white flex items-center justify-center transition-colors cursor-pointer"
                    title="Stop generating"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!input.trim()}
                    className="w-9 h-9 rounded-full bg-[#0b57d0] hover:bg-[#0842a0] disabled:bg-[#d5dbe3] text-white flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                    title="Send message"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <p className="mt-2 text-center text-[11px] text-[#747775]">
              AI roleplay characters are fictional. Edit any message or swipe{" "}
              <span className="font-medium text-[#444746]">&lt; 1 / N &gt;</span>{" "}
              to steer the story.
            </p>
          </div>
        </div>
      </div>

      {/* Right Slide-Over Context / Memory Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 320, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="h-screen shrink-0 border-l border-[#e3e7ed] bg-[#f8fafd] overflow-y-auto"
          >
            <div className="p-5 space-y-6 w-[320px]">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm text-[#1f1f1f]">
                  Roleplay Context
                </h3>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-full hover:bg-[#e9eef6] text-[#444746] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Your Persona */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#444746]">
                  <User className="w-3.5 h-3.5 text-[#0b57d0]" />
                  <span>Your Persona</span>
                </div>
                <input
                  type="text"
                  value={personaName}
                  onChange={(e) => setPersonaName(e.target.value)}
                  placeholder="Your character name"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#e3e7ed] text-sm text-[#1f1f1f] focus:outline-none focus:border-[#0b57d0]"
                />
                <textarea
                  rows={3}
                  value={personaDetails}
                  onChange={(e) => setPersonaDetails(e.target.value)}
                  placeholder="Appearance, role, or backstory the AI should know..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#e3e7ed] text-xs leading-relaxed text-[#1f1f1f] focus:outline-none focus:border-[#0b57d0] resize-none"
                />
              </div>

              {/* Story Memory */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#444746]">
                    <Brain className="w-3.5 h-3.5 text-[#0b57d0]" />
                    <span>Pinned &amp; Auto Memory</span>
                  </label>

                  <button
                    type="button"
                    onClick={onSummarizeMemoryNow}
                    disabled={isSummarizingMemory || isGenerating}
                    title="Summarize older messages into memory now"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#e9eef6] border border-[#e3e7ed] text-[11px] font-medium text-[#0b57d0] transition-colors cursor-pointer disabled:opacity-40"
                  >
                    {isSummarizingMemory ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Updating...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>Summarize</span>
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  rows={7}
                  value={memoryDraft}
                  onChange={(e) => setMemoryDraft(e.target.value)}
                  placeholder="Manual pinned notes go here. Auto-updated story facts appear below the divider every 10 messages..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#e3e7ed] text-xs leading-relaxed text-[#1f1f1f] focus:outline-none focus:border-[#0b57d0] resize-none"
                />
                <p className="text-[11px] text-[#747775]">
                  Auto-updates in the background as older turns leave the active
                  window. Keep custom rules above the divider.
                </p>
                <button
                  type="button"
                  onClick={handleSaveMeta}
                  className="w-full py-2 rounded-full bg-[#0b57d0] hover:bg-[#0842a0] text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  Save Context
                </button>
              </div>

              {/* System Prompt Preview */}
              <div className="space-y-2 pt-3 border-t border-[#e3e7ed]">
                <p className="text-xs font-semibold text-[#444746]">
                  Character System Prompt
                </p>
                <div className="p-3 rounded-xl bg-white border border-[#e3e7ed] text-xs text-[#444746] leading-relaxed">
                  {character.systemPrompt}
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Fullscreen Scene Lightbox */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-50 bg-[#1f1f1f]/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#e3e7ed]"
            >
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="absolute top-3 right-3 z-10 p-2 rounded-full bg-white/90 hover:bg-white text-[#1f1f1f] shadow-sm cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={lightboxImage.url}
                alt="Expanded roleplay scene"
                className="w-full max-h-[75vh] object-contain bg-[#f8fafd]"
              />
              <div className="px-5 py-3.5 border-t border-[#e3e7ed] text-xs text-[#444746] leading-relaxed">
                <span className="font-semibold text-[#1f1f1f]">Prompt: </span>
                {lightboxImage.prompt}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
