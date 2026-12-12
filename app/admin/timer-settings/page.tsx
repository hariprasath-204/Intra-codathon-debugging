"use client";

import React, { useEffect, useState } from "react";
import {
  Clock,
  Timer,
  Lock,
  Unlock,
  Save,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Layers,
  HelpCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { modalAlert } from "@/components/ui/modal-popup";
import { TimerSettingsConfig } from "@/types";

export default function TimerSettingsPage() {
  const [timerSettings, setTimerSettings] = useState<TimerSettingsConfig>({
    totalEventMinutes: 0,
    perQuestionMinutes: 0,
    enablePerQuestionTimer: true,
    strictRoundLocking: true,
    strictQuestionLocking: true,
    autoSubmitOnQuestionExpiry: true,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const fetchConfig = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/config");
      const data = await res.json();
      if (data.success && data.config) {
        if (data.config.timerSettings) {
          setTimerSettings({
            ...data.config.timerSettings,
            totalEventMinutes: Number(data.config.timerSettings.totalEventMinutes || data.config.event?.durationMinutes || 0),
            perQuestionMinutes: Number(data.config.timerSettings.perQuestionMinutes || 0),
            enablePerQuestionTimer: true,
            autoSubmitOnQuestionExpiry: true,
          });
        } else if (data.config.event?.durationMinutes) {
          setTimerSettings((prev) => ({
            ...prev,
            totalEventMinutes: Number(data.config.event.durationMinutes || 0),
            perQuestionMinutes: Number(data.config.event.perQuestionMinutes || 0),
          }));
        }
      }
    } catch (e) {
      console.error("Failed to load timer settings:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "timerSettings",
          data: {
            ...timerSettings,
            totalEventMinutes: Number(timerSettings.totalEventMinutes || 0),
            perQuestionMinutes: Number(timerSettings.perQuestionMinutes || 0),
            enablePerQuestionTimer: true,
            autoSubmitOnQuestionExpiry: true,
          },
          reason: `Admin updated Timer Rules: Question Timer = ${timerSettings.perQuestionMinutes}m, Total Event = ${timerSettings.totalEventMinutes}m`,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSaveSuccess("Timer & progression rules successfully saved to Firebase!");
        setTimeout(() => setSaveSuccess(null), 3500);
      } else {
        modalAlert(data.error || "Failed to update timer settings.", "Error", "error");
      }
    } catch (err: any) {
      modalAlert(err.message || "Network error updating timer settings.", "Error", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const totalPresets = [60, 90, 100, 120, 180];
  const questionPresets = [10, 15, 20, 25, 30, 45, 60];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ffd700]" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto font-sans text-slate-200">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#ffd700] font-cinzel tracking-wider flex items-center gap-2.5">
            <Timer className="w-7 h-7 text-[#ffd700]" />
            <span>Timer &amp; Duration Policies</span>
          </h1>
          <p className="text-xs text-[#e7ca7a]/70 font-sans mt-1">
            Authoritative control center for tournament countdowns and strict round/question progression gating.
          </p>
        </div>

        <Button
          variant="cyan"
          size="sm"
          loading={isSaving}
          onClick={handleSave}
          className="shrink-0 shadow-lg shadow-[#ffd700]/25"
        >
          <Save className="w-3.5 h-3.5 mr-1" /> Save Timer Settings
        </Button>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-200 text-xs flex items-center gap-2.5 animate-fadeIn shadow-[0_0_15px_rgba(16,185,129,0.2)]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-semibold">{saveSuccess}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Total Event Timer */}
        <div className="p-6 sm:p-7 rounded-2xl bg-[#0c0e15] border border-[#c5a059]/40 shadow-[0_0_25px_rgba(197,160,89,0.15)] space-y-5 transition-all duration-300">
          <div className="flex items-center gap-2.5 text-[#ffd700] font-cinzel font-bold text-sm tracking-wider uppercase border-b border-[#c5a059]/30 pb-3">
            <Clock className="w-5 h-5 text-[#ffd700]" />
            <span>1. Total Event Duration (Overall Tournament Countdown)</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed font-sans">
            The global server-authoritative countdown for ONE DAY INTRACODATHON 2k26. When this timer reaches 0, the entire competition is sealed and all participant terminals redirect to Timeout.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
            <div>
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-2 uppercase tracking-wider">
                Total Event Time (Minutes)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={10}
                  max={480}
                  value={timerSettings.totalEventMinutes}
                  onChange={(e) =>
                    setTimerSettings({
                      ...timerSettings,
                      totalEventMinutes: Math.max(1, parseInt(e.target.value) || 0),
                    })
                  }
                  className="w-36 px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-[#ffd700] font-mono font-bold text-base focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
                />
                <span className="text-xs text-slate-400 font-cinzel font-bold">Minutes</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-2 uppercase tracking-wider">
                Quick Presets
              </label>
              <div className="flex flex-wrap gap-2">
                {totalPresets.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      setTimerSettings({
                        ...timerSettings,
                        totalEventMinutes: mins,
                      })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      timerSettings.totalEventMinutes === mins
                        ? "bg-gradient-to-r from-[#9e7832] via-[#c5a059] to-[#ffd700] text-[#06070a] shadow-md shadow-[#ffd700]/25 border border-[#ffe89e]"
                        : "bg-[#06070a] text-slate-300 border border-[#c5a059]/40 hover:border-[#ffd700] hover:text-[#ffd700]"
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Individual Question Countdown Timer */}
        <div className="p-6 sm:p-7 rounded-2xl bg-[#0c0e15] border border-[#c5a059]/40 shadow-[0_0_25px_rgba(197,160,89,0.15)] space-y-5 transition-all duration-300">
          <div className="flex items-center gap-2.5 text-[#ffd700] font-cinzel font-bold text-sm tracking-wider uppercase border-b border-[#c5a059]/30 pb-3">
            <Timer className="w-5 h-5 text-[#ffd700]" />
            <span>2. Individual Question Countdown Timer (Participant Panel)</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed font-sans">
            Configures the countdown duration for each individual problem. In the participant terminal, the overall event timer is hidden and only this question countdown runs. When it reaches 0, the code is auto-saved and auto-submitted with proportional marks awarded for any passed testcases.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
            <div>
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-2 uppercase tracking-wider">
                Question Duration (Minutes)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={timerSettings.perQuestionMinutes ?? 0}
                  onChange={(e) =>
                    setTimerSettings({
                      ...timerSettings,
                      perQuestionMinutes: Math.max(1, parseInt(e.target.value) || 0),
                    })
                  }
                  className="w-36 px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-[#ffd700] font-mono font-bold text-base focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
                />
                <span className="text-xs text-slate-400 font-cinzel font-bold">Minutes per Question</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-2 uppercase tracking-wider">
                Quick Presets
              </label>
              <div className="flex flex-wrap gap-2">
                {questionPresets.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      setTimerSettings({
                        ...timerSettings,
                        perQuestionMinutes: mins,
                      })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      timerSettings.perQuestionMinutes === mins
                        ? "bg-gradient-to-r from-[#9e7832] via-[#c5a059] to-[#ffd700] text-[#06070a] shadow-md shadow-[#ffd700]/25 border border-[#ffe89e]"
                        : "bg-[#06070a] text-slate-300 border border-[#c5a059]/40 hover:border-[#ffd700] hover:text-[#ffd700]"
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Strict Round & Question Progression Decrees */}
        <div className="p-6 sm:p-7 rounded-2xl bg-[#0c0e15] border border-[#c5a059]/40 shadow-[0_0_25px_rgba(197,160,89,0.15)] space-y-5 transition-all duration-300">
          <div className="flex items-center gap-2.5 text-[#ffd700] font-cinzel font-bold text-sm tracking-wider uppercase border-b border-[#c5a059]/30 pb-3">
            <Lock className="w-5 h-5 text-[#ffd700]" />
            <span>3. Strict Progression Decrees</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed font-sans">
            Enforces strict competitive sequence gating. Round 1 locks all subsequent rounds until completed, and question selection locks the editor terminal until finalized.
          </p>

          <div className="p-5 rounded-xl bg-[#06070a] border border-[#c5a059]/30 space-y-4 shadow-inner">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={timerSettings.strictRoundLocking}
                onChange={(e) =>
                  setTimerSettings({
                    ...timerSettings,
                    strictRoundLocking: e.target.checked,
                  })
                }
                className="w-4 h-4 mt-0.5 rounded accent-[#ffd700]"
              />
              <div>
                <span className="text-xs font-bold text-[#ffd700] font-cinzel block">
                  Strict Round Locking (Round 1 is active &rarr; Round 2 locked)
                </span>
                <span className="text-[11px] text-slate-400 font-sans block mt-0.5">
                  When enabled, participants cannot view or open problems in Round 2 until all assigned problems in Round 1 are submitted and solved.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer select-none pt-3 border-t border-[#c5a059]/20">
              <input
                type="checkbox"
                checked={timerSettings.strictQuestionLocking}
                onChange={(e) =>
                  setTimerSettings({
                    ...timerSettings,
                    strictQuestionLocking: e.target.checked,
                  })
                }
                className="w-4 h-4 mt-0.5 rounded accent-[#ffd700]"
              />
              <div>
                <span className="text-xs font-bold text-[#ffd700] font-cinzel block">
                  Strict Question Locking (Cannot change questions once selected)
                </span>
                <span className="text-[11px] text-slate-400 font-sans block mt-0.5">
                  When enabled, once a team clicks &quot;Start Mission&quot; on any question, they cannot switch to any other question until they finalize and submit that question or its timer expires.
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="cyan"
            size="lg"
            loading={isSaving}
            className="px-8 shadow-xl shadow-[#ffd700]/30 font-cinzel"
          >
            <Save className="w-4 h-4 mr-2" /> Save Timer &amp; Progression Rules
          </Button>
        </div>
      </form>
    </div>
  );
}
