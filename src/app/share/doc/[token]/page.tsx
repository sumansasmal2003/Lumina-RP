"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Image from "@tiptap/extension-image";
import {
  Download,
  FileText,
  Loader2,
  Lock,
  MessageSquare,
  Send,
} from "lucide-react";
import { DocRecord, ShareRole } from "@/types/workspace";

export default function SharedDocPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [doc, setDoc] = useState<DocRecord | null>(null);
  const [role, setRole] = useState<ShareRole>("viewer");
  const [restricted, setRestricted] = useState(false);
  const [restrictedTitle, setRestrictedTitle] = useState("");
  const [emailCheck, setEmailCheck] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<"Saved" | "Saving...">("Saved");
  const [commentText, setCommentText] = useState("");

  const fetchShared = useCallback(
    async (email?: string) => {
      setLoading(true);
      setError("");
      try {
        const qs = email ? `?email=${encodeURIComponent(email)}` : "";
        const res = await fetch(`/api/share/doc/${token}${qs}`);
        const data = await res.json();
        if (res.status === 403 && data.restricted) {
          setRestricted(true);
          setRestrictedTitle(data.title || "Private Document");
          setDoc(null);
        } else if (!res.ok) {
          setError(data.error || "Document link not found");
        } else {
          setRestricted(false);
          setDoc(data.doc);
          setRole(data.role);
          if (email) setVerifiedEmail(email);
        }
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    fetchShared();
  }, [fetchShared]);

  const editor = useEditor({
    immediatelyRender: false,
    editable: role === "editor",
    content: doc?.contentJson || doc?.content || "",
    extensions: [
      StarterKit,
      TextStyleKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: true }),
      TableKit,
      TaskList,
      TaskItem,
      Image,
    ],
    onUpdate: ({ editor: ed }) => {
      if (role !== "editor") return;
      setSaving("Saving...");
      fetch(`/api/share/doc/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: verifiedEmail || undefined,
          content: ed.getHTML(),
          contentJson: ed.getJSON(),
        }),
      }).then(() => setSaving("Saved"));
    },
  });

  useEffect(() => {
    if (editor && doc) {
      editor.setEditable(role === "editor");
      editor.commands.setContent(doc.contentJson || doc.content || "");
    }
  }, [editor, doc?._id, role]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !doc) return;
    const newComment = {
      id: crypto.randomUUID(),
      author: verifiedEmail || "Shared Guest",
      quote: "",
      text: commentText.trim(),
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    const res = await fetch(`/api/share/doc/${token}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: verifiedEmail || undefined, newComment }),
    });
    if (res.ok) {
      const data = await res.json();
      setDoc(data.doc);
      setCommentText("");
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center gap-2 bg-[#F8FAFC] text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Opening shared document...
      </div>
    );
  }

  if (restricted) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC] p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-900">Access Restricted</h1>
            <p className="mt-1 text-xs text-slate-500">
              &ldquo;{restrictedTitle}&rdquo; is private. Enter your invited email address to open.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchShared(emailCheck);
            }}
            className="space-y-2.5"
          >
            <input
              type="email"
              required
              value={emailCheck}
              onChange={(e) => setEmailCheck(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Verify Email & Open
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        {error || "Document unavailable."}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F9FBFD]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white px-6 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-900">{doc.title}</h1>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span className="capitalize rounded-full bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                {role} access
              </span>
              {role === "editor" && <span>• {saving}</span>}
            </div>
          </div>
        </div>

        <a
          href={`/api/docs/${doc._id}/export/pdf`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" /> Download PDF
        </a>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 p-6">
        <div className="flex-1 rounded-xl border border-slate-200/90 bg-white px-12 py-12 shadow-xs">
          <EditorContent
            editor={editor}
            className="text-[14px] leading-relaxed text-slate-800 focus:outline-none [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-50 [&_th]:p-2 [&_td]:border [&_td]:border-slate-200 [&_td]:p-2"
          />
        </div>

        {(role === "commenter" || role === "editor") && (
          <aside className="hidden w-80 shrink-0 flex-col rounded-xl border border-slate-200/80 bg-white p-4 lg:flex">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <MessageSquare className="h-4 w-4 text-blue-600" /> Comments ({doc.comments?.length ?? 0})
            </p>
            <form onSubmit={handleAddComment} className="mb-4 flex gap-1.5">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 p-2 text-white hover:bg-blue-700 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
            <div className="space-y-2 overflow-y-auto">
              {(doc.comments ?? []).map((c) => (
                <div key={c.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                  <p className="text-[11px] font-semibold text-slate-700">{c.author}</p>
                  <p className="mt-1 text-xs text-slate-600">{c.text}</p>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
