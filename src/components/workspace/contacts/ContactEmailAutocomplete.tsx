"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Mail } from "lucide-react";
import { ContactRecord } from "@/types/workspace";

interface ContactEmailAutocompleteProps {
  value: string;
  onChange: (val: string) => void;
  onSelectContact?: (contact: ContactRecord) => void;
  placeholder?: string;
  className?: string;
}

export function ContactEmailAutocomplete({
  value,
  onChange,
  onSelectContact,
  placeholder = "Enter name or email...",
  className = "",
}: ContactEmailAutocompleteProps) {
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/contacts?activeOnly=1")
      .then((r) => (r.ok ? r.json() : { contacts: [] }))
      .then((data) => {
        if (Array.isArray(data.contacts)) {
          setContacts(data.contacts.filter((c: ContactRecord) => Boolean(c.email)));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return contacts.slice(0, 6);
    return contacts
      .filter((c) => {
        const full = `${c.firstName} ${c.lastName}`.toLowerCase();
        return (
          full.includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (c.company || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [contacts, value]);

  const choose = (c: ContactRecord) => {
    onChange(c.email);
    onSelectContact?.(c);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative flex-1">
      <input
        type="text"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setHighlightIdx(0);
        }}
        onKeyDown={(e) => {
          if (!open || suggestions.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlightIdx((i) => (i + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlightIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
          } else if (e.key === "Enter" && suggestions[highlightIdx] && !value.includes("@")) {
            e.preventDefault();
            choose(suggestions[highlightIdx]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        className={
          className ||
          "w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
        }
      />

      <AnimatePresence>
        {open && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.1 }}
            className="absolute left-0 right-0 top-full mt-1.5 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl"
          >
            {suggestions.map((c, idx) => {
              const name = `${c.firstName} ${c.lastName}`.trim();
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => choose(c)}
                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    idx === highlightIdx ? "bg-blue-50/70" : "hover:bg-slate-50"
                  }`}
                >
                  <span
                    style={{ backgroundColor: c.avatarColor || "#2563EB" }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold uppercase text-white"
                  >
                    {c.firstName[0] || "C"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{name}</p>
                    <p className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                      <Mail className="h-2.5 w-2.5 shrink-0 text-slate-400" />
                      {c.email}
                    </p>
                  </div>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
