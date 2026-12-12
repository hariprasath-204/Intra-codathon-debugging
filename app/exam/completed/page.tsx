"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { siteConfig } from "@/config/site";
import { CheckCircle2, Home, ShieldCheck } from "lucide-react";
import { TeamHeaderCard } from "@/components/exam/team-header-card";

export default function ExamCompletedPage() {
  const [completionData, setCompletionData] = useState<any>(null);
  const [team, setTeam] = useState<any>(null);

  useEffect(() => {
    // 1. Release all proctoring & keyboard locks upon arriving at completed screen
    if (typeof document !== "undefined" && document.fullscreenElement) {
      try {
        document.exitFullscreen().catch(() => {});
      } catch (_) {}
    }
    const nav = typeof navigator !== "undefined" ? (navigator as any) : null;
    if (nav?.keyboard && typeof nav.keyboard.unlock === "function") {
      try {
        nav.keyboard.unlock();
      } catch (_) {}
    }

    // 2. Load team details for Top Header Card
    const teamId = sessionStorage.getItem("debugging_team_id") || localStorage.getItem("debugging_team_id");
    const token = sessionStorage.getItem("debugging_session_token") || localStorage.getItem("debugging_session_token");
    if (teamId && token) {
      fetch("/api/auth/verify-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId, token }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.success && data.team) {
            setTeam(data.team);
          }
        })
        .catch(() => {});
    }

    // 3. Parse completion payload (codathan_completion or fallback debugging_completion)
    const raw =
      sessionStorage.getItem("codathan_completion") ||
      sessionStorage.getItem("debugging_completion");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        setCompletionData(parsed);
      } catch (e) {}
    }

    // 4. Fire celebratory golden confetti burst upon arrival
    confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.6 },
      colors: ["#ffd700", "#c5a059", "#ffffff", "#e7ca7a"],
    });
  }, []);

  const heading = completionData?.participantHeading || "TASK COMPLETED SUCCESSFULLY!";
  const message =
    completionData?.participantMessage ||
    "Congratulations! All test cases have passed and your final submission has been securely recorded in the ONE DAY INTRACODATHON 2k26 tournament archives.";

  return (
    <div className="min-h-screen bg-[#06070a] text-slate-200 flex flex-col justify-center items-center py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Ambient background gold aura */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#ffd700]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-4xl mx-auto w-full space-y-6 relative z-10">
        {/* 1. Top Header Card (Team & Members) */}
        <TeamHeaderCard team={team} />

        {/* 2. Central Unified Card */}
        <div className="ww-card p-6 sm:p-10 text-center space-y-6 border-2 border-[#c5a059]/40 shadow-[0_0_40px_rgba(255,215,0,0.12)] rounded-2xl bg-[#0b0e17]/85 backdrop-blur-sm">
          {/* Emerald CheckCircle2 Icon */}
          <div className="w-16 h-16 rounded-full bg-[#1a472a]/40 border-2 border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(16,185,129,0.3)]">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          {/* Heading */}
          <div className="space-y-2">
            <div className="ww-category-badge">
              <span>✦ TOURNAMENT SUBMISSION SEALED ✦</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-cinzel font-extrabold text-[#ffd700] tracking-wider uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
              {heading}
            </h1>
          </div>

          {/* Notice Box */}
          <div className="p-5 sm:p-6 rounded-xl bg-[#0c0e15] border border-[#c5a059]/30 text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
            {message}
          </div>

          {/* Metrics Bar (3 columns) */}
          <div className="p-4 rounded-xl bg-[#0c0e15] border border-[#c5a059]/30 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
            <div className="space-y-1">
              <span className="text-[#e7ca7a] block font-cinzel text-[10px] font-bold tracking-wider">
                FINAL STATUS
              </span>
              <span className="text-emerald-400 font-bold">SEALED &amp; SUBMITTED</span>
            </div>
            <div className="space-y-1 sm:border-x sm:border-[#c5a059]/20">
              <span className="text-[#e7ca7a] block font-cinzel text-[10px] font-bold tracking-wider">
                SUBMISSION REF
              </span>
              <span className="text-[#ffd700] font-bold">
                {completionData?.submissionId || "SUB-94821"}
              </span>
            </div>
            <div className="space-y-1">
              <span className="text-[#e7ca7a] block font-cinzel text-[10px] font-bold tracking-wider">
                RECORDED TIMESTAMP
              </span>
              <span className="text-white font-bold">
                {new Date(completionData?.submittedAt || Date.now()).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hour12: true,
                })}
              </span>
            </div>
          </div>

          {/* Security Release Banner */}
          <div className="p-4 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-xs sm:text-sm flex items-center justify-center gap-3 shadow-[0_0_20px_rgba(16,185,129,0.15)] text-center font-cinzel font-bold">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>TOURNAMENT CONCLUDED • ALL SECURITY RESTRICTIONS &amp; SHORTCUTS RELEASED</span>
          </div>

          {/* Institutional Signature */}
          <div className="pt-1 text-xs text-slate-400 space-y-1 font-sans">
            <p className="font-cinzel font-bold text-[#e7ca7a]">{siteConfig.institution}</p>
            <p>{siteConfig.department}</p>
          </div>

          {/* Action */}
          <div className="pt-2 flex items-center justify-center">
            <Link href="/">
              <button className="btn-ww-primary !py-3 !px-8 rounded-lg text-xs font-cinzel inline-flex items-center gap-2">
                <Home className="w-4 h-4" />
                <span>RETURN TO HOME</span>
              </button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
