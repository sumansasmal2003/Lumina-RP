"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import Sidebar from "@/components/Sidebar";
import DiscoverView from "@/components/DiscoverView";
import ChatView from "@/components/ChatView";
import CreateCharacterModal from "@/components/CreateCharacterModal";
import { Character, ChatSession, Message } from "@/types/roleplay";

function formatNow() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function HomePage() {
  const { data: authSession, status: authStatus } = useSession();
  const user = authSession?.user ?? null;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeView, setActiveView] = useState<"discover" | "chat">("discover");
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loadingCharacters, setLoadingCharacters] = useState(true);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [generatingImageMsgId, setGeneratingImageMsgId] = useState<
    string | null
  >(null);
  const [isSummarizingMemory, setIsSummarizingMemory] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const summarizingRef = useRef(false);

  const handleGoogleSignIn = () => signIn("google");
  const handleGoogleSignOut = () => {
    setSessions([]);
    setActiveSessionId(null);
    setActiveView("discover");
    signOut();
  };

  const fetchCharacters = useCallback(async () => {
    setLoadingCharacters(true);
    try {
      const res = await fetch("/api/characters");
      if (res.ok) {
        const data = await res.json();
        setCharacters(data.characters || []);
      }
    } catch (err) {
      console.error("Failed to fetch characters:", err);
    } finally {
      setLoadingCharacters(false);
    }
  }, []);

  const fetchSessions = useCallback(async () => {
    if (!user) {
      setSessions([]);
      return;
    }
    try {
      const res = await fetch("/api/sessions");
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch (err) {
      console.error("Failed to fetch sessions:", err);
    }
  }, [user]);

  useEffect(() => {
    if (authStatus === "loading") return;
    fetchCharacters();
    fetchSessions();
  }, [authStatus, fetchCharacters, fetchSessions]);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? null;
  const activeCharacter = activeSession
    ? characters.find((c) => c.id === activeSession.characterId) ?? null
    : null;

  const handleStartChat = async (character: Character) => {
    if (!user) {
      handleGoogleSignIn();
      return;
    }

    const existing = sessions.find((s) => s.characterId === character.id);
    if (existing) {
      setActiveSessionId(existing.id);
      setActiveView("chat");
      return;
    }

    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId: character.id }),
      });

      if (!res.ok) return;
      const data = await res.json();
      const createdSession: ChatSession = data.session;

      setSessions((prev) => [
        createdSession,
        ...prev.filter((s) => s.id !== createdSession.id),
      ]);
      setActiveSessionId(createdSession.id);
      setActiveView("chat");
    } catch (err) {
      console.error("Failed to start chat session:", err);
    }
  };

  const handleStopGenerating = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
  };

  const handleSummarizeMemory = async (sessionId: string, force = false) => {
    if (summarizingRef.current) return;
    summarizingRef.current = true;
    setIsSummarizingMemory(true);

    try {
      const res = await fetch("/api/chat/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, force }),
      });

      if (!res.ok) return;
      const data = await res.json();

      if (data.updated && typeof data.memoryNotes === "string") {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  memoryNotes: data.memoryNotes,
                  lastSummarizedCount: data.lastSummarizedCount,
                }
              : s
          )
        );
      }
    } catch (err) {
      console.warn("Background memory update skipped:", err);
    } finally {
      summarizingRef.current = false;
      setIsSummarizingMemory(false);
    }
  };

  const streamIntoMessage = async ({
    sessionId,
    targetMsgId,
    targetSwipeIndex,
    payload,
  }: {
    sessionId: string;
    targetMsgId: string;
    targetSwipeIndex: number;
    payload: {
      sessionId: string;
      message?: string;
      userMessageId?: string;
      assistantMessageId?: string;
      regenerate?: boolean;
      continueTurn?: boolean;
    };
  }) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    let completedSuccessfully = false;

    const updateTargetText = (text: string) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                updatedAt: Date.now(),
                messages: s.messages.map((m) => {
                  if (m.id !== targetMsgId) return m;
                  const swipes =
                    m.swipes && m.swipes.length > 0 ? [...m.swipes] : [text];
                  swipes[targetSwipeIndex] = text;
                  return {
                    ...m,
                    content: text,
                    swipes,
                    activeSwipeIndex: targetSwipeIndex,
                  };
                }),
              }
            : s
        )
      );
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get("content-type") || "";

      if (!res.ok) {
        let errorMsg = `HTTP ${res.status}`;
        if (contentType.includes("application/json")) {
          const errJson = await res.json().catch(() => ({}));
          errorMsg = errJson.error || errorMsg;
        }
        throw new Error(errorMsg);
      }

      if (!res.body) {
        throw new Error("No readable stream returned from /api/chat.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        updateTargetText(accumulated);
      }

      const finalText = accumulated.trim();
      if (!finalText) {
        throw new Error("Model returned an empty stream.");
      }

      if (!finalText.startsWith("*System Notice:*")) {
        completedSuccessfully = true;
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      const detail =
        err instanceof Error ? err.message : "Unknown network error.";
      updateTargetText(`*System Notice:* ${detail}`);
    } finally {
      abortControllerRef.current = null;
      setIsGenerating(false);
    }

    // Trigger silent background memory check after the reply finishes cleanly
    if (completedSuccessfully && !payload.regenerate) {
      void handleSummarizeMemory(sessionId, false);
    }
  };

  const handleSendMessage = async (content: string) => {
    if (!activeSession || !activeCharacter) return;

    const userMsgId = `msg-${Date.now()}`;
    const aiMsgId = `msg-${Date.now() + 1}`;

    const userMsg: Message = {
      id: userMsgId,
      role: "user",
      content,
      timestamp: formatNow(),
    };

    const placeholderAiMsg: Message = {
      id: aiMsgId,
      role: "assistant",
      content: "",
      timestamp: formatNow(),
      swipes: [""],
      activeSwipeIndex: 0,
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              messages: [...s.messages, userMsg, placeholderAiMsg],
              updatedAt: Date.now(),
            }
          : s
      )
    );

    await streamIntoMessage({
      sessionId: activeSession.id,
      targetMsgId: aiMsgId,
      targetSwipeIndex: 0,
      payload: {
        sessionId: activeSession.id,
        message: content,
        userMessageId: userMsgId,
        assistantMessageId: aiMsgId,
      },
    });
  };

  const handleGenerateSceneImage = async (
    messageId: string,
    options?: { style?: string; aspectRatio?: string; customPrompt?: string }
  ) => {
    if (!activeSession || generatingImageMsgId) return;
    const sessionId = activeSession.id;

    setGeneratingImageMsgId(messageId);
    try {
      const res = await fetch("/api/scene-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          messageId,
          style: options?.style,
          aspectRatio: options?.aspectRatio,
          customPrompt: options?.customPrompt,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Scene image generation failed.");
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === messageId
                    ? { ...m, sceneImage: data.sceneImage }
                    : m
                ),
              }
            : s
        )
      );
    } catch (err) {
      console.error("Scene image generation error:", err);
      alert(
        err instanceof Error ? err.message : "Could not generate scene image."
      );
    } finally {
      setGeneratingImageMsgId(null);
    }
  };

  const handleContinueChat = async () => {
    if (!activeSession || !activeCharacter || isGenerating) return;

    const aiMsgId = `msg-${Date.now() + 1}`;
    const placeholderAiMsg: Message = {
      id: aiMsgId,
      role: "assistant",
      content: "",
      timestamp: formatNow(),
      swipes: [""],
      activeSwipeIndex: 0,
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              messages: [...s.messages, placeholderAiMsg],
              updatedAt: Date.now(),
            }
          : s
      )
    );

    await streamIntoMessage({
      sessionId: activeSession.id,
      targetMsgId: aiMsgId,
      targetSwipeIndex: 0,
      payload: {
        sessionId: activeSession.id,
        assistantMessageId: aiMsgId,
        continueTurn: true,
      },
    });
  };

  const handleRegenerateLast = async () => {
    if (!activeSession || !activeCharacter || isGenerating) return;
    if (activeSession.messages.length <= 1) return;

    const lastMsg = activeSession.messages[activeSession.messages.length - 1];
    if (!lastMsg || lastMsg.role !== "assistant") return;

    const existingSwipes =
      lastMsg.swipes && lastMsg.swipes.length > 0
        ? [...lastMsg.swipes]
        : [lastMsg.content];
    const nextSwipeIndex = existingSwipes.length;
    const updatedSwipes = [...existingSwipes, ""];

    // Append a blank swipe slot so pulsing dots display cleanly while keeping previous swipes
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              messages: s.messages.map((m) =>
                m.id === lastMsg.id
                  ? {
                      ...m,
                      content: "",
                      swipes: updatedSwipes,
                      activeSwipeIndex: nextSwipeIndex,
                      timestamp: formatNow(),
                    }
                  : m
              ),
            }
          : s
      )
    );

    await streamIntoMessage({
      sessionId: activeSession.id,
      targetMsgId: lastMsg.id,
      targetSwipeIndex: nextSwipeIndex,
      payload: {
        sessionId: activeSession.id,
        regenerate: true,
      },
    });
  };

  const handleEditMessage = async (messageId: string, newContent: string) => {
    if (!activeSession) return;
    const sessionId = activeSession.id;

    // Optimistic UI update
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              messages: s.messages.map((m) => {
                if (m.id !== messageId) return m;
                if (m.role !== "assistant") {
                  return { ...m, content: newContent };
                }
                const swipes =
                  m.swipes && m.swipes.length > 0
                    ? [...m.swipes]
                    : [newContent];
                const idx = Math.min(
                  m.activeSwipeIndex ?? 0,
                  swipes.length - 1
                );
                swipes[idx] = newContent;
                return {
                  ...m,
                  content: newContent,
                  swipes,
                  activeSwipeIndex: idx,
                };
              }),
            }
          : s
      )
    );

    try {
      await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "editMessage",
          messageId,
          content: newContent,
        }),
      });
    } catch (err) {
      console.error("Failed to save edited message:", err);
    }
  };

  const handleSwitchSwipe = async (messageId: string, nextIndex: number) => {
    if (!activeSession) return;
    const sessionId = activeSession.id;

    // Optimistic UI update
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              messages: s.messages.map((m) => {
                if (m.id !== messageId) return m;
                const swipes =
                  m.swipes && m.swipes.length > 0 ? m.swipes : [m.content];
                if (nextIndex < 0 || nextIndex >= swipes.length) return m;
                return {
                  ...m,
                  activeSwipeIndex: nextIndex,
                  content: swipes[nextIndex],
                };
              }),
            }
          : s
      )
    );

    try {
      await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "switchSwipe",
          messageId,
          swipeIndex: nextIndex,
        }),
      });
    } catch (err) {
      console.error("Failed to switch swipe:", err);
    }
  };

  const handleResetChat = async () => {
    if (!activeSession) return;
    try {
      const res = await fetch(`/api/sessions/${activeSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSession.id ? data.session : s))
      );
    } catch (err) {
      console.error("Failed to reset chat:", err);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "DELETE",
      });
      if (!res.ok) return;

      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setActiveView("discover");
      }
    } catch (err) {
      console.error("Failed to delete session:", err);
    }
  };

  const handleUpdateSessionMeta = async (
    memoryNotes: string,
    userPersona: { name: string; details: string }
  ) => {
    if (!activeSession) return;
    try {
      const res = await fetch(`/api/sessions/${activeSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryNotes, userPersona }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSession.id ? data.session : s))
      );
    } catch (err) {
      console.error("Failed to save session context:", err);
    }
  };

  const handleOpenCreateModal = () => {
    if (!user) {
      handleGoogleSignIn();
      return;
    }
    setCreateModalOpen(true);
  };

  const handleCreateCharacter = async (newChar: Character) => {
    try {
      const res = await fetch("/api/characters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newChar),
      });
      if (!res.ok) return;

      const data = await res.json();
      const savedChar: Character = data.character;
      setCharacters((prev) => [savedChar, ...prev]);
      await handleStartChat(savedChar);
    } catch (err) {
      console.error("Failed to create character:", err);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        activeView={activeView}
        activeSessionId={activeSessionId}
        sessions={sessions}
        characters={characters}
        user={user}
        authLoading={authStatus === "loading"}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onSelectDiscover={() => setActiveView("discover")}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setActiveView("chat");
        }}
        onDeleteSession={handleDeleteSession}
        onOpenCreateModal={handleOpenCreateModal}
      />

      {activeView === "chat" && activeSession && activeCharacter ? (
        <ChatView
          character={activeCharacter}
          session={activeSession}
          isGenerating={isGenerating}
          generatingImageMsgId={generatingImageMsgId}
          isSummarizingMemory={isSummarizingMemory}
          onSendMessage={handleSendMessage}
          onContinueChat={handleContinueChat}
          onGenerateSceneImage={handleGenerateSceneImage}
          onRegenerateLast={handleRegenerateLast}
          onSwitchSwipe={handleSwitchSwipe}
          onEditMessage={handleEditMessage}
          onResetChat={handleResetChat}
          onUpdateSessionMeta={handleUpdateSessionMeta}
          onSummarizeMemoryNow={() =>
            activeSession && handleSummarizeMemory(activeSession.id, true)
          }
          onBackToDiscover={() => setActiveView("discover")}
          onStopGenerating={handleStopGenerating}
        />
      ) : (
        <DiscoverView
          characters={characters}
          loading={loadingCharacters}
          user={user}
          onSignIn={handleGoogleSignIn}
          onStartChat={handleStartChat}
          onOpenCreateModal={handleOpenCreateModal}
        />
      )}

      <CreateCharacterModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateCharacter}
      />
    </div>
  );
}
