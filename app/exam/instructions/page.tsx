"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { siteConfig } from "@/config/site";
import {
  Users,
  Layers,
  Trophy,
  Code2,
  Terminal,
  FileCheck2,
  ShieldAlert,
  ArrowRight,
  CheckSquare,
  Square,
  Sparkles,
} from "lucide-react";

interface RuleSection {
  id: number;
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  points: string[];
}

const OFFICIAL_CONTEST_RULES: RuleSection[] = [
  {
    id: 1,
    title: "Programming Languages & Compiler",
    icon: Code2,
    points: [
      "Permitted languages for this event are Java (OpenJDK 25) and C++ (GCC 15).",
      "Candidates must choose their preferred language from the editor language switch.",
    ],
  },
  {
    id: 2,
    title: "Bug Fixing Mission",
    icon: Terminal,
    points: [
      "Each problem presents pre-loaded buggy source code containing syntax, logical, or boundary errors.",
      "The candidate's primary objective is to locate, debug, and fix the specific errors so the program produces correct outputs for all valid inputs.",
    ],
  },
  {
    id: 3,
    title: "Input / Output Standards",
    icon: Layers,
    points: [
      "All solutions must read input strictly from Standard Input (STDIN) and print output strictly to Standard Output (STDOUT).",
      "Do not print extraneous debugging prompts such as 'Enter a number:' or decorative text unless explicitly specified.",
    ],
  },
  {
    id: 4,
    title: "Minimal & Targeted Code Edits",
    icon: Sparkles,
    points: [
      "Candidates should keep fixes precise and targeted to the buggy sections.",
      "Avoid deleting the entire template or introducing excessive unnecessary code.",
    ],
  },
  {
    id: 5,
    title: "Run Code & Testing",
    icon: Terminal,
    points: [
      "Use the 'RUN CODE' button to compile and execute your code against the provided sample test case or custom input in the console.",
      "Review compiler diagnostics, standard error, and output before making your final submission.",
    ],
  },
  {
    id: 6,
    title: "Saving Code",
    icon: FileCheck2,
    points: [
      "Candidates must manually click the 'SAVE CODE' button to save their progress to the server.",
      "The platform will only auto-save and record your code upon Final Submission or when the Question Timer expires.",
    ],
  },
  {
    id: 7,
    title: "Question Timer & Auto-Submission",
    icon: ShieldAlert,
    points: [
      "Each mission is governed by a synchronized countdown timer.",
      "When the question timer reaches 00:00, the platform automatically saves your latest typed code and submits it for evaluation before advancing to the next problem.",
    ],
  },
  {
    id: 8,
    title: "Final Submission",
    icon: Trophy,
    points: [
      "Once all bugs in the current mission are resolved and sample tests succeed, click 'SUBMIT SOLUTION' to record your final answer.",
      "Solutions will be evaluated against hidden test cases.",
    ],
  },
  {
    id: 9,
    title: "Fullscreen & Workspace Discipline",
    icon: ShieldAlert,
    points: [
      "The competition workspace must remain in fullscreen mode throughout the contest.",
      "Do not switch tabs, minimize the browser window, or open external desktop applications during the examination.",
    ],
  },
  {
    id: 10,
    title: "One Workstation Per Team",
    icon: Users,
    points: [
      "Each team is authorized to work strictly from a single laptop/workstation.",
      "Concurrent logins from multiple devices under the same team credentials are strictly blocked by the platform.",
    ],
  },
];

const RULE_ICONS: Record<number, React.ComponentType<{ className?: string }>> = {
  1: Code2,
  2: Terminal,
  3: Layers,
  4: Sparkles,
  5: Terminal,
  6: FileCheck2,
  7: ShieldAlert,
  8: Trophy,
  9: ShieldAlert,
  10: Users,
};

export default function InstructionsPage() {
  const router = useRouter();
  const [acknowledged, setAcknowledged] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState<number>(0);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isExamGateOpen, setIsExamGateOpen] = useState(true);
  const [rulesBadge, setRulesBadge] = useState("DEBUGGING EXAMINATION DECREES");
  const [rulesTitle, setRulesTitle] = useState("Rules & Protocols");
  const [eventName, setEventName] = useState("ONE DAY INTRACODATHON 2k26");
  const [ruleSections, setRuleSections] = useState<RuleSection[]>([]);

  useEffect(() => {
    const teamId = sessionStorage.getItem("debugging_team_id") || localStorage.getItem("debugging_team_id");
    const token = sessionStorage.getItem("debugging_session_token") || localStorage.getItem("debugging_session_token");

    if (!teamId || !token) {
      router.push("/login");
      return;
    }

    // 1. Fetch live exam status
    fetch("/api/exam/status")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          if (data.durationMinutes) {
            setDurationMinutes(data.durationMinutes);
          }
          if (data.isExamGateOpen === false) {
            setIsExamGateOpen(false);
          }
        }
      })
      .catch(() => { });

    // 2. Fetch decree configuration from Firebase Firestore
    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.config?.general) {
          const g = data.config.general;
          if (g.rulesBadge) {
            setRulesBadge(
              g.rulesBadge.includes("CHAMPIONSHIP") || g.rulesBadge === "RULES & PROTOCOLS" || g.rulesBadge.includes("RULES & PROTOCOLS")
                ? "DEBUGGING EXAMINATION DECREES"
                : g.rulesBadge
            );
          }
          if (g.rulesTitle) {
            setRulesTitle(g.rulesTitle.includes("Championship") ? "Rules & Protocols" : g.rulesTitle);
          }
          if (g.eventName) {
            setEventName(
              g.eventName
                .replace(/\bNL\s*-\s*/gi, "ONE DAY INTRACODATHON ")
                .replace(/\bNL\s+/gi, "ONE DAY INTRACODATHON ")
                .replace(/NATIONAL\s+LEVEL\s+(?:DEBUGGING|CODATHON|CODATHAN)/gi, "ONE DAY INTRACODATHON")
            );
          }
          if (Array.isArray(g.rulesSections) && g.rulesSections.length > 0) {
            setRuleSections(g.rulesSections);
          }
        }
      })
      .catch(() => { });

    // 3. Fetch contest rules directly from Firebase Firestore rules collection
    fetch("/api/exam/rules")
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.rules) && data.rules.length > 0) {
          setRuleSections(data.rules);
        }
      })
      .catch(() => { });
  }, [router]);

  const handleProceed = async () => {
    setIsNavigating(true);
    try {
      const res = await fetch("/api/exam/status");
      const data = await res.json();
      if (data.success) {
        if (data.isExamGateOpen === false) {
          setIsExamGateOpen(false);
          setIsNavigating(false);
          return;
        }
        if (data.isEnded) {
          router.push("/exam/ended");
          return;
        }
        if (!data.isLive && !data.isPaused) {
          router.push("/exam/waiting");
          return;
        }
      }
    } catch (e) { }
    router.push("/exam");
  };

  return (
    <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full space-y-8 bg-transparent text-slate-200">
      {/* Header */}
      <div className="text-center space-y-2.5">
        <div className="ww-category-badge">
          <span>{rulesBadge || "DEBUGGING EXAMINATION DECREES"}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-cinzel font-extrabold text-[#ffd700] drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] tracking-wider">
          {rulesTitle || "Rules & Protocols"}
        </h1>
      </div>

      {/* Contest Rules Sections - Split Left and Right Design */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
        {(ruleSections.length > 0 ? ruleSections : OFFICIAL_CONTEST_RULES).map((section) => {
          const Icon = section.icon || RULE_ICONS[section.id] || Sparkles;
          return (
            <div
              key={section.id}
              className="p-5 sm:p-6 ww-card flex flex-col justify-between border border-[#c5a059]/30 hover:border-[#ffd700]/70 transition-all duration-300 shadow-lg hover:shadow-[#ffd700]/10 rounded-xl bg-[#0c0e15]/80 backdrop-blur-sm"
            >
              <div className="space-y-3.5">
                {/* Section Header */}
                <div className="flex items-center gap-3 pb-3 border-b border-[#c5a059]/25">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#c5a059]/30 to-[#ffd700]/10 border border-[#ffd700]/60 text-[#ffd700] flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(255,215,0,0.25)]">
                    <Icon className="w-4 h-4 text-[#ffd700]" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-cinzel font-bold text-[#ffd700] text-sm tracking-wider">
                      {section.id}.
                    </span>
                    <h3 className="font-cinzel text-sm sm:text-base font-bold text-white tracking-wide">
                      {section.title}
                    </h3>
                  </div>
                </div>

                {/* Points */}
                <ul className="space-y-2.5 pl-1">
                  {section.points.map((point, pIdx) => (
                    <li
                      key={pIdx}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed font-sans"
                    >
                      <span className="text-[#ffd700] mt-1 shrink-0 text-xs">✦</span>
                      <span className="flex-1 font-normal">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* Acknowledgment Agreement */}
      <div className="ww-card p-6 sm:p-8 space-y-5">
        <label
          onClick={() => setAcknowledged(!acknowledged)}
          className="flex items-start gap-3 cursor-pointer select-none"
        >
          <div className="mt-0.5 text-[#ffd700]">
            {acknowledged ? (
              <CheckSquare className="w-5 h-5 fill-[#ffd700]/20 text-[#ffd700]" />
            ) : (
              <Square className="w-5 h-5 text-slate-500" />
            )}
          </div>
          <span className="text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
            Both team members agree to follow all rules of <strong className="text-[#ffd700]">{eventName || "ONE DAY INTRACODATHON 2k26"}</strong>.
          </span>
        </label>

        <div className="flex flex-col sm:flex-row items-center justify-end gap-4 pt-4 border-t border-[#c5a059]/20">
          <button
            type="button"
            disabled={!acknowledged || isNavigating || !isExamGateOpen}
            onClick={handleProceed}
            className={`btn-ww-primary w-full sm:w-auto !py-3.5 !px-8 rounded-lg !text-xs font-cinzel tracking-wider disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${!isExamGateOpen ? "!bg-rose-950/60 !border-rose-500/50 !text-rose-300" : ""
              }`}
          >
            <span>
              {!isExamGateOpen
                ? "EXAMINATION ARENA LOCKED"
                : isNavigating
                  ? "VERIFYING HALL STATE..."
                  : "ENTER EXAMINATION HALL"}
            </span>
            <ArrowRight className="w-4 h-4 ml-1" />
          </button>
        </div>
      </div>
    </div>
  );
}
