"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { Character, CharacterCategory } from "@/types/roleplay";
import { AVATAR_PRESETS, CATEGORIES } from "@/data/characters";

interface CreateCharacterModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (character: Character) => void;
}

export default function CreateCharacterModal({
  open,
  onClose,
  onCreate,
}: CreateCharacterModalProps) {
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [category, setCategory] =
    useState<Exclude<CharacterCategory, "All">>("Fantasy");
  const [tagsInput, setTagsInput] = useState("Original, Story");
  const [greeting, setGreeting] = useState("");
  const [scenario, setScenario] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [presetIdx, setPresetIdx] = useState(0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !greeting.trim()) return;

    const initials = name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");

    const preset = AVATAR_PRESETS[presetIdx];
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 4);

    const newChar: Character = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      tagline: tagline.trim() || "Custom AI roleplay character.",
      category,
      avatarInitials: initials || "AI",
      avatarBg: preset.bg,
      avatarText: preset.text,
      tags: tags.length > 0 ? tags : ["Roleplay"],
      chatsCount: "New",
      greeting: greeting.trim(),
      scenario:
        scenario.trim() || "An open-ended interactive roleplay scenario.",
      systemPrompt:
        systemPrompt.trim() ||
        `You are ${name.trim()}. Stay completely in character, use *italics* for actions, and respond naturally.`,
      suggestedReplies: [
        "*Step closer and introduce myself*",
        "\"Tell me what's going on here.\"",
      ],
      isCustom: true,
    };

    onCreate(newChar);
    setName("");
    setTagline("");
    setGreeting("");
    setScenario("");
    setSystemPrompt("");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#1f1f1f]/30 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-xl border border-[#e3e7ed] p-6 sm:p-7"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#0b57d0]" />
                <h2 className="text-lg font-semibold text-[#1f1f1f]">
                  Create Roleplay Character
                </h2>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-[#f0f4f9] text-[#444746] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#444746] mb-1.5">
                    Character Name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Elena Frost"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e3e7ed] text-sm focus:bg-white focus:outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#444746] mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value as Exclude<CharacterCategory, "All">
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e3e7ed] text-sm focus:bg-white focus:outline-none focus:border-[#0b57d0]"
                  >
                    {CATEGORIES.filter((c) => c !== "All").map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#444746] mb-1.5">
                  Short Tagline
                </label>
                <input
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="A one-sentence hook shown on the character card..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e3e7ed] text-sm focus:bg-white focus:outline-none focus:border-[#0b57d0]"
                />
              </div>

              {/* Avatar Color Theme */}
              <div>
                <label className="block text-xs font-semibold text-[#444746] mb-2">
                  Avatar Theme
                </label>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_PRESETS.map((preset, i) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPresetIdx(i)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all ${
                        preset.bg
                      } ${preset.text} ${
                        presetIdx === i
                          ? "ring-2 ring-[#0b57d0] ring-offset-1"
                          : "opacity-80 hover:opacity-100"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#444746] mb-1.5">
                  Opening Greeting *
                </label>
                <textarea
                  required
                  rows={3}
                  value={greeting}
                  onChange={(e) => setGreeting(e.target.value)}
                  placeholder='*She looks up from the ancient map.* "You finally made it."'
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e3e7ed] text-sm focus:bg-white focus:outline-none focus:border-[#0b57d0] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#444746] mb-1.5">
                  World / Scenario
                </label>
                <input
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                  placeholder="Where the scene takes place and what's at stake..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e3e7ed] text-sm focus:bg-white focus:outline-none focus:border-[#0b57d0]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#444746] mb-1.5">
                  Personality & System Prompt (for Hugging Face)
                </label>
                <textarea
                  rows={3}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  placeholder="Describe tone, speech quirks, boundaries, and roleplay instructions..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e3e7ed] text-sm focus:bg-white focus:outline-none focus:border-[#0b57d0] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#444746] mb-1.5">
                  Tags (comma-separated)
                </label>
                <input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Mystery, Slow Burn, Witty"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e3e7ed] text-sm focus:bg-white focus:outline-none focus:border-[#0b57d0]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-full hover:bg-[#f0f4f9] text-sm font-medium text-[#444746] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-[#0b57d0] hover:bg-[#0842a0] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  Create & Start Chat
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
