"use client";

import React from "react";
import { Layers } from "lucide-react";

export function AuthShell({
  heading,
  subtitle,
  loading = false,
  leftSlot,
  children,
}: {
  heading: string;
  subtitle?: string;
  loading?: boolean;
  leftSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F0F4F9] px-4 py-10">
      <div className="relative w-full max-w-[920px] overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
        {/* Google-style indeterminate top progress line */}
        {loading && (
          <div className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-blue-100">
            <div className="h-full w-1/3 animate-pulse bg-blue-600" />
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 p-7 sm:p-10 md:grid-cols-12 md:gap-12">
          {/* Left Identity Column */}
          <div className="md:col-span-5 flex flex-col justify-between">
            <div>
              <div className="mb-6 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-xs">
                <Layers className="h-5 w-5" />
              </div>

              <h1 className="text-[28px] font-semibold tracking-tight text-slate-900 leading-tight">
                {heading}
              </h1>

              {subtitle && (
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{subtitle}</p>
              )}

              {leftSlot && <div className="mt-5">{leftSlot}</div>}
            </div>

            <div className="mt-8 hidden md:flex items-center gap-2 text-[11px] font-medium text-slate-400">
              <span>Docs</span>
              <span>•</span>
              <span>Sheets</span>
              <span>•</span>
              <span>Calendar</span>
              <span>•</span>
              <span>Tasks</span>
              <span>•</span>
              <span>Meet</span>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="md:col-span-7 flex flex-col justify-center">{children}</div>
        </div>
      </div>

      <footer className="mt-5 flex w-full max-w-[920px] items-center justify-between px-3 text-xs text-slate-500">
        <span>Worksuite Account</span>
        <div className="flex items-center gap-5">
          <span>Privacy</span>
          <span>Terms</span>
        </div>
      </footer>
    </div>
  );
}
