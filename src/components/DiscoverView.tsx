"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  LogIn,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { Character, CharacterCategory } from "@/types/roleplay";
import { CATEGORIES } from "@/data/characters";

interface DiscoverViewProps {
  characters: Character[];
  loading: boolean;
  user: { name?: string | null; email?: string | null; image?: string | null } | null;
  onSignIn: () => void;
  onStartChat: (character: Character) => void;
  onOpenCreateModal: () => void;
}

export default function DiscoverView({
  characters,
  loading,
  user,
  onSignIn,
  onStartChat,
  onOpenCreateModal,
}: DiscoverViewProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<CharacterCategory>("All");

  const filteredCharacters = useMemo(() => {
    return characters.filter((char) => {
      const matchesCategory =
        selectedCategory === "All" || char.category === selectedCategory;
      const query = search.trim().toLowerCase();
      const matchesQuery =
        !query ||
        char.name.toLowerCase().includes(query) ||
        char.tagline.toLowerCase().includes(query) ||
        char.tags.some((t) => t.toLowerCase().includes(query));
      return matchesCategory && matchesQuery;
    });
  }, [characters, search, selectedCategory]);

  return (
    <div className="flex-1 h-screen overflow-y-auto bg-white">
      {/* Subtle Top Bar */}
      <header className="sticky top-0 z-10 bg-white/85 backdrop-blur-md px-6 sm:px-10 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold tracking-tight text-[#1f1f1f]">
            Lumina
          </span>
          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#f0f4f9] text-[#444746]">
            Roleplay Studio
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!user && (
            <button
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-[#f8fafd] border border-[#dadce0] text-[#1f1f1f] text-sm font-medium transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-[#0b57d0]" />
              <span>Sign in with Google</span>
            </button>
          )}

          <button
            onClick={onOpenCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0b57d0] hover:bg-[#0842a0] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Character</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 sm:px-10 pt-8 pb-20">
        {/* Gemini-inspired Airy Hero */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="max-w-2xl mb-10"
        >
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-tight text-[#1f1f1f]">
            Step into a story,{" "}
            <span className="bg-gradient-to-r from-[#1a73e8] via-[#6750a4] to-[#9b72cb] bg-clip-text text-transparent">
              without the clutter.
            </span>
          </h1>
          <p className="mt-3 text-[15px] text-[#444746] leading-relaxed">
            Choose an AI persona below or build your own character with custom
            scenarios, memory notes, and roleplay style.
          </p>

          {/* Clean Pill Search Bar */}
          <div className="mt-7 relative">
            <Search className="w-5 h-5 text-[#747775] absolute left-5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search characters, genres, or traits (e.g. Cyberpunk, Cozy, Detective)..."
              className="w-full pl-13 pr-5 py-4 rounded-full bg-[#f0f4f9] hover:bg-[#e9eef6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0b57d0]/30 border border-transparent focus:border-[#d3e3fd] text-[15px] text-[#1f1f1f] placeholder:text-[#747775] transition-all"
            />
          </div>
        </motion.div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-7">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-[#d3e3fd] text-[#041e49]"
                    : "bg-[#f8fafd] hover:bg-[#f0f4f9] text-[#444746] border border-[#e3e7ed]"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Loading Skeletons */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-[215px] rounded-3xl bg-[#f0f4f9]/70 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCharacters.map((char, index) => (
              <motion.div
                key={char.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.03 }}
                onClick={() => onStartChat(char)}
                className="group flex flex-col justify-between p-5 rounded-3xl bg-[#f8fafd] hover:bg-[#f0f4f9] border border-[#e3e7ed]/80 hover:border-[#cdd7e6] transition-all cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center font-semibold text-base shrink-0 ${char.avatarBg} ${char.avatarText}`}
                      >
                        {char.avatarInitials}
                      </div>
                      <div>
                        <h3 className="font-semibold text-[16px] text-[#1f1f1f] group-hover:text-[#0b57d0] transition-colors">
                          {char.name}
                        </h3>
                        <span className="text-xs text-[#747775]">
                          {char.category}
                        </span>
                      </div>
                    </div>
                    {char.isCustom && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-white text-[#0b57d0] border border-[#d3e3fd]">
                        Custom
                      </span>
                    )}
                  </div>

                  <p className="mt-3.5 text-sm text-[#444746] leading-relaxed line-clamp-2">
                    {char.tagline}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {char.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white text-[#444746] border border-[#e3e7ed]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-[#e3e7ed]/80 flex items-center justify-between text-xs text-[#747775]">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5" />
                    {char.chatsCount} chats
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#0b57d0] group-hover:translate-x-0.5 transition-transform">
                    Roleplay
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </motion.div>
            ))}

            {/* Create Your Own Card */}
            <button
              onClick={onOpenCreateModal}
              className="flex flex-col items-center justify-center text-center p-6 rounded-3xl border border-dashed border-[#c7d0dd] hover:border-[#0b57d0] hover:bg-[#f8fafd] transition-all min-h-[210px] cursor-pointer group"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#f0f4f9] group-hover:bg-[#d3e3fd] flex items-center justify-center text-[#0b57d0] transition-colors mb-3">
                <Sparkles className="w-5 h-5" />
              </div>
              <p className="font-semibold text-sm text-[#1f1f1f]">
                Design a Character
              </p>
              <p className="mt-1 text-xs text-[#747775] max-w-[200px]">
                Define backstory, personality, and opening scene.
              </p>
            </button>
          </div>
        )}

        {!loading && filteredCharacters.length === 0 && (
          <div className="text-center py-14">
            <p className="text-sm text-[#444746]">
              No characters matched &ldquo;{search}&rdquo;. Try another keyword
              or create one yourself.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
