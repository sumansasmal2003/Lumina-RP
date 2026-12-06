"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bell,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  Command,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  LayoutGrid,
  Lock,
  Presentation,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";
import { LandingPreview } from "@/components/landing/LandingPreview";

const SUITE_APPS = [
  {
    name: "Worksuite Docs",
    tag: "Rich Editor",
    desc: "Draft proposals, specs, and notes with instant autosave, version snapshots, inline comments, print-ready PDF export, and live Meet docking.",
    icon: FileText,
    iconWrap: "bg-blue-50 text-blue-600",
    highlights: ["Inline comment threads", "Revision history", "Role-based share links"],
  },
  {
    name: "Worksuite Sheets",
    tag: "Formulas & Tabs",
    desc: "Analyze budgets, forecasts, and trackers across multi-tab spreadsheets with live formula evaluation, formatting controls, and shared access.",
    icon: FileSpreadsheet,
    iconWrap: "bg-emerald-50 text-emerald-600",
    highlights: ["Multi-tab workbooks", "Formula engine", "Real-time team sharing"],
  },
  {
    name: "Worksuite Slides",
    tag: "23 Themes + Motion",
    desc: "Design crisp 16:9 decks with 23 classic themes, 11 slide layouts, 8 transitions, 15 object animations, speaker notes, and a fullscreen laser presenter.",
    icon: Presentation,
    iconWrap: "bg-amber-50 text-amber-600",
    highlights: ["23 themes & 11 layouts", "8 transitions & 15 animations", "Fullscreen presenter mode"],
  },
  {
    name: "Worksuite Calendar",
    tag: "Scheduling",
    desc: "Plan your week across Day, Week, Month, and Schedule views with guest email invites, custom reminders, and automatic Meet links.",
    icon: CalendarIcon,
    iconWrap: "bg-indigo-50 text-indigo-600",
    highlights: ["Automated email invites", "Synced Meet rooms", "Live desktop reminders"],
  },
  {
    name: "Worksuite Tasks",
    tag: "Multi-List Boards",
    desc: "Stay ahead of deliverables with custom task lists, subtasks, recurring schedules, deadlines, starred priorities, and attached Docs or Sheets.",
    icon: CheckSquare,
    iconWrap: "bg-amber-50 text-amber-700",
    highlights: ["Nested subtasks", "Attached Docs & Sheets", "One-click undo toast"],
  },
  {
    name: "Worksuite Meet",
    tag: "WebRTC Video",
    desc: "Launch instant video rooms or join today's scheduled calls with screen sharing, polls, recording, attached Docs, and searchable chat transcripts.",
    icon: Video,
    iconWrap: "bg-sky-50 text-sky-600",
    highlights: ["One-click instant rooms", "Green room preview", "Saved chat transcripts"],
  },
];

const PLATFORM_PILLARS = [
  {
    icon: FolderKanban,
    title: "Google Drive–style Hub & 30-Day Trash",
    desc: "Nest color-coded folders with breadcrumb navigation, move files safely, filter by Shared with me or Starred, and recover soft-deleted items for 30 days.",
  },
  {
    icon: Command,
    title: "Global Ctrl+K Palette & Live Alerts",
    desc: "Jump to any Doc, Sheet, Calendar event, or Task from anywhere with two keystrokes. Complete overdue tasks or join imminent meetings straight from the Notification Center.",
  },
  {
    icon: ShieldCheck,
    title: "Multi-User Isolation & Two-Step Auth",
    desc: "Google-style Email → Password login with 6-digit email OTP verification, HTTP-only Edge JWT sessions, strict per-user data isolation, and Owner/Editor/Commenter/Viewer roles.",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <LayoutGrid className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              Worksuite
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-600">
            <a href="#apps" className="hover:text-slate-900 transition-colors">
              Apps
            </a>
            <a href="#workflow" className="hover:text-slate-900 transition-colors">
              Unified Workflow
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Security & Sharing
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700 transition-colors"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#F8FAFC] pt-16 pb-20 sm:pt-24 sm:pb-28 border-b border-slate-200/70">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mx-auto max-w-3xl"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/80 px-3.5 py-1 text-[11px] font-semibold text-blue-700">
              Docs • Sheets • Slides • Calendar • Tasks • Meet
            </span>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              One calm workspace for everything your team creates.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Write documents, model spreadsheets, animate slide decks, schedule meetings, track
              tasks, and host WebRTC video calls — all connected by a fast Drive hub and
              role-based sharing.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
              >
                Create free account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Sign in to your workspace
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Free personal workspace
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Email OTP verified accounts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Public share & Meet guest links
              </span>
            </div>
          </motion.div>

          {/* Interactive Suite Preview */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
          >
            <LandingPreview />
          </motion.div>
        </div>
      </section>

      {/* 6 Core Apps Grid */}
      <section id="apps" className="py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              The Complete Suite
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Six focused apps built to work seamlessly together.
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Attach Docs to Tasks, schedule Meet calls straight from Calendar, and manage every
              file from a single Drive explorer.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SUITE_APPS.map((app) => {
              const Icon = app.icon;
              return (
                <div
                  key={app.name}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 transition-all hover:border-slate-300 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${app.iconWrap}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {app.tag}
                      </span>
                    </div>

                    <h3 className="mt-4 text-base font-semibold text-slate-900">{app.name}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{app.desc}</p>
                  </div>

                  <ul className="mt-5 space-y-1.5 border-t border-slate-100 pt-4">
                    {app.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-center gap-2 text-[11px] font-medium text-slate-700"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Unified Workflow & Security Section */}
      <section
        id="workflow"
        className="border-y border-slate-200/70 bg-[#F8FAFC] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Built for Real Teams
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Organized by default. Private by architecture.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {PLATFORM_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-slate-900">{pillar.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{pillar.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Security & Collaboration Detail Strip */}
          <div
            id="security"
            className="mt-10 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 sm:grid-cols-3"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Granular Share Roles</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  Invite teammates as Viewer, Commenter, or Editor — or toggle public link access
                  anytime.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Strict Owner Isolation</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  Every document, sheet, deck, event, and task list is scoped to its verified
                  account owner.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Real-Time Alerts</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  Browser reminders for upcoming calls, overdue task badges, and shared file
                  updates.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="rounded-[28px] border border-blue-200/80 bg-[#EDF2FA] px-6 py-12 text-center sm:px-12">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Ready to open your workspace?
            </h2>
            <p className="mx-auto mt-2.5 max-w-lg text-xs sm:text-sm text-slate-600">
              Create your Worksuite Account in under a minute and start collaborating across
              Docs, Sheets, Slides, Calendar, Tasks, and Meet.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
              >
                Create free account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="rounded-full border border-slate-300/90 bg-white px-6 py-3 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-white">
              <LayoutGrid className="h-3.5 w-3.5" />
            </div>
            <span className="font-semibold text-slate-800">Worksuite</span>
            <span>•</span>
            <span>All-in-one Cloud Productivity</span>
          </div>

          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-slate-900 transition-colors">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-slate-900 transition-colors">
              Create account
            </Link>
            <Link href="/forgot-password" className="hover:text-slate-900 transition-colors">
              Account recovery
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
