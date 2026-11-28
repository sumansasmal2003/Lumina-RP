"use client";

import React from "react";
import {
  Compass,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Character, ChatSession } from "@/types/roleplay";

interface AuthUser {
  id?: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeView: "discover" | "chat";
  activeSessionId: string | null;
  sessions: ChatSession[];
  characters: Character[];
  user: AuthUser | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectDiscover: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onOpenCreateModal: () => void;
}

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  activeView,
  activeSessionId,
  sessions,
  characters,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  onSelectDiscover,
  onSelectSession,
  onDeleteSession,
  onOpenCreateModal,
}: SidebarProps) {
  const getCharacter = (id: string) => characters.find((c) => c.id === id);

  return (
    <aside
      className={`h-screen shrink-0 bg-[#f0f4f9] border-r border-[#e3e7ed]/70 flex flex-col justify-between transition-all duration-300 ease-in-out ${
        collapsed ? "w-[72px]" : "w-[272px]"
      }`}
    >
      {/* Top Section */}
      <div className="p-3 flex flex-col gap-2 overflow-hidden">
        <div className="flex items-center justify-between px-1 py-1">
          <button
            onClick={onToggleCollapse}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-2.5 rounded-full hover:bg-[#e1e7ef] text-[#444746] transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          {!collapsed && (
            <div className="flex items-center gap-1.5 pr-2">
              <Sparkles className="w-4 h-4 text-[#0b57d0]" />
              <span className="font-semibold text-[15px] tracking-tight text-[#1f1f1f]">
                Lumina RP
              </span>
            </div>
          )}
        </div>

        {/* Create Character Pill */}
        <button
          onClick={onOpenCreateModal}
          className={`mt-2 flex items-center gap-3 rounded-full bg-[#e5ebf3] hover:bg-[#dbe4f0] text-[#1f1f1f] font-medium text-sm transition-colors cursor-pointer ${
            collapsed ? "p-3 justify-center" : "px-4 py-3"
          }`}
          title="Create Character"
        >
          <Plus className="w-4 h-4 shrink-0 text-[#0b57d0]" />
          {!collapsed && <span className="truncate">Create character</span>}
        </button>

        {/* Discover Button */}
        <button
          onClick={onSelectDiscover}
          className={`flex items-center gap-3 rounded-full text-sm font-medium transition-colors cursor-pointer ${
            collapsed ? "p-3 justify-center" : "px-4 py-2.5"
          } ${
            activeView === "discover"
              ? "bg-[#d3e3fd] text-[#041e49]"
              : "text-[#444746] hover:bg-[#e1e7ef]"
          }`}
          title="Discover Characters"
        >
          <Compass className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">Discover</span>}
        </button>

        {/* Recent Roleplays */}
        {!collapsed && (
          <div className="mt-5 flex flex-col min-h-0">
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#747775]">
              Recent Roleplays
            </p>

            {!user ? (
              <p className="px-3 py-2 text-xs text-[#747775] leading-relaxed">
                Sign in with Google to sync your characters and saved roleplays.
              </p>
            ) : sessions.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[#747775] leading-relaxed">
                Pick a character to begin your first story.
              </p>
            ) : (
              <div className="space-y-1 overflow-y-auto max-h-[calc(100vh-300px)] pr-1">
                {sessions.map((session) => {
                  const char = getCharacter(session.characterId);
                  if (!char) return null;
                  const isActive =
                    activeView === "chat" && activeSessionId === session.id;
                  const lastMsg =
                    session.messages[session.messages.length - 1]?.content ?? "";

                  return (
                    <div
                      key={session.id}
                      onClick={() => onSelectSession(session.id)}
                      className={`group flex items-center gap-2.5 px-3 py-2 rounded-full cursor-pointer transition-colors ${
                        isActive
                          ? "bg-[#d3e3fd] text-[#041e49]"
                          : "text-[#444746] hover:bg-[#e1e7ef]"
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[11px] font-semibold ${char.avatarBg} ${char.avatarText}`}
                      >
                        {char.avatarInitials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium truncate">
                          {char.name}
                        </p>
                        <p className="text-[11px] text-[#747775] truncate">
                          {lastMsg.replace(/\*/g, "")}
                        </p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                        title="Delete chat"
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-full hover:bg-white/70 text-[#747775] hover:text-[#c5221f] transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {collapsed && user && sessions.length > 0 && (
          <div className="mt-4 flex flex-col items-center gap-2">
            {sessions.slice(0, 5).map((session) => {
              const char = getCharacter(session.characterId);
              if (!char) return null;
              const isActive =
                activeView === "chat" && activeSessionId === session.id;
              return (
                <button
                  key={session.id}
                  onClick={() => onSelectSession(session.id)}
                  title={char.name}
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold transition-all cursor-pointer ${
                    char.avatarBg
                  } ${char.avatarText} ${
                    isActive
                      ? "ring-2 ring-[#0b57d0] ring-offset-2 ring-offset-[#f0f4f9]"
                      : "opacity-85 hover:opacity-100"
                  }`}
                >
                  {char.avatarInitials}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Google Account / Auth Area */}
      <div className="p-3 border-t border-[#e3e7ed]/70">
        {authLoading ? (
          <div className="h-11 rounded-2xl bg-[#e5ebf3] animate-pulse" />
        ) : user ? (
          collapsed ? (
            <button
              onClick={onSignOut}
              title={`Sign out (${user.email})`}
              className="w-full flex justify-center p-1.5 rounded-full hover:bg-[#e1e7ef] transition-colors cursor-pointer"
            >
              {user.image ? (
                <img
                  src={user.image}
                  alt={user.name || "User"}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#d3e3fd] text-[#041e49] flex items-center justify-center text-xs font-semibold">
                  {(user.name || "U")[0].toUpperCase()}
                </div>
              )}
            </button>
          ) : (
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-white/85 border border-[#e3e7ed]">
              {user.image ? (
                <img
                  src={user.image}
                  alt={user.name || "User"}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#d3e3fd] text-[#041e49] flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user.name || "U")[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#1f1f1f] truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-[#747775] truncate">
                  {user.email}
                </p>
              </div>
              <button
                onClick={onSignOut}
                title="Sign out"
                className="p-1.5 rounded-full hover:bg-[#f0f4f9] text-[#747775] hover:text-[#1f1f1f] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )
        ) : (
          <button
            onClick={onSignIn}
            title="Sign in with Google"
            className={`w-full flex items-center justify-center gap-2 rounded-full bg-white hover:bg-[#f8fafd] border border-[#dadce0] text-[#1f1f1f] text-xs font-medium transition-colors cursor-pointer ${
              collapsed ? "p-2.5" : "px-4 py-2.5"
            }`}
          >
            <LogIn className="w-4 h-4 text-[#0b57d0] shrink-0" />
            {!collapsed && <span>Sign in with Google</span>}
          </button>
        )}
      </div>
    </aside>
  );
}
