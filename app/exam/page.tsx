"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { siteConfig } from "@/config/site";
import { MonacoEditor } from "@/components/monaco-editor";
import { normalizeCodeNewlines, computeLineDiff } from "@/lib/utils";
import { ConsolePanel } from "@/components/console-panel";
import { ExamTimer } from "@/components/exam-timer";
import { syncWithServerTime, getSyncedNow } from "@/lib/time-sync";
import { ExecutionResult, Question, Round, TimerSettingsConfig, Announcement } from "@/types";
import {
  Terminal,
  Maximize2,
  Minimize2,
  Send,
  Eye,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Layers,
  Copy,
  Check,
  Loader2,
  Lock,
  Unlock,
  Timer,
  Sparkles,
  Bell,
  X,
  Wand2,
  Save,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFullscreenGate } from "@/hooks/useFullscreenGate";
import { modalAlert } from "@/components/ui/modal-popup";
import { RoundCharacterGuide } from "@/components/round-character-guide";

const MAX_ALLOWED_VIOLATIONS = 3;

export default function ExamPage() {
  const router = useRouter();

  // Session state
  const [teamId, setTeamId] = useState<string>("");
  const [sessionToken, setSessionToken] = useState<string>("");
  const [teamData, setTeamData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [initError, setInitError] = useState<string | null>(null);

  // Exam session details
  const [deadlineAt, setDeadlineAt] = useState<number>(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [questionsList, setQuestionsList] = useState<Question[]>([]);

  // Rounds, Question Locks & Dual Timers
  const [roundsList, setRoundsList] = useState<Round[]>([]);
  const [currentRoundIndex, setCurrentRoundIndex] = useState<number>(0);
  const [pendingQuestionToConfirm, setPendingQuestionToConfirm] = useState<Question | null>(null);
  const [showQuestionConfirmModal, setShowQuestionConfirmModal] = useState<boolean>(false);
  const [isHarryDismissed, setIsHarryDismissed] = useState<boolean>(false);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [activeQuestionDeadlineAt, setActiveQuestionDeadlineAt] = useState<number>(0);
  const [completedQuestionIds, setCompletedQuestionIds] = useState<string[]>([]);
  const [timerSettings, setTimerSettings] = useState<TimerSettingsConfig | null>(null);
  const [durationMinutes, setDurationMinutes] = useState<number>(0);
  const [isSelectingMission, setIsSelectingMission] = useState<boolean>(false);

  // Per-Question timer & 5-minute warning state (fetched from Firebase)
  const [perQuestionMinutes, setPerQuestionMinutes] = useState<number>(0);
  const [questionSecondsRemaining, setQuestionSecondsRemaining] = useState<number>(0);
  const hasWarned5MinRef = useRef<boolean>(false);
  const [show5MinWarningToast, setShow5MinWarningToast] = useState<boolean>(false);

  // Admin Stopped Event 1-Minute Grace Period State
  const [adminGraceSecondsRemaining, setAdminGraceSecondsRemaining] = useState<number | null>(null);
  const adminGraceStartedAtRef = useRef<number | null>(null);

  // Auto-Submission Modal State (Marks and testcase counts are hidden from participant)
  const [autoSubmitModal, setAutoSubmitModal] = useState<{
    isOpen: boolean;
    isEvaluating: boolean;
    title: string;
    message: string;
    nextQuestionId?: string;
    isFinalQuestion: boolean;
  } | null>(null);

  // Editor and console state
  const [language, setLanguage] = useState<"cpp" | "java">("java");
  const [sourceCode, setSourceCode] = useState<string>("");
  const [autosaveStatus, setAutosaveStatus] = useState<"saved" | "saving" | "offline" | "error" | "unsaved">("saved");
  const [consoleResult, setConsoleResult] = useState<ExecutionResult | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [sampleToast, setSampleToast] = useState<{
    type: "success" | "error";
    title: string;
    message: string;
    expected: string;
    actual: string;
  } | null>(null);

  // Console tab & custom stdin state
  const [consoleTab, setConsoleTab] = useState<"input" | "output">("output");
  const [customStdin, setCustomStdin] = useState<string>("");

  // Auto-dismiss sample test case toast after 6 seconds
  useEffect(() => {
    if (sampleToast) {
      const timer = setTimeout(() => setSampleToast(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [sampleToast]);

  // Focus Editor Mode & Feature flags
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  const [features, setFeatures] = useState<any>(null);

  // Submission dialog
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [isSubmittingFinal, setIsSubmittingFinal] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Auto-submission loader during timeout
  const [autoSubmitLoading, setAutoSubmitLoading] = useState<{
    title: string;
    message: string;
  } | null>(null);

  // Real-time Proctoring Metrics (Copy-paste & Tab-switching)
  const [copyPasteCount, setCopyPasteCount] = useState<number>(0);
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);

  // Copy sample test case state
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Autosave debounce timer ref
  const autosaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Real-time Proctor Toast Broadcasts & Audio Chimes
  const [activeToasts, setActiveToasts] = useState<Announcement[]>([]);
  const [dismissedToastIds, setDismissedToastIds] = useState<string[]>([]);
  const chimedToastIdsRef = useRef<Set<string>>(new Set());

  // Web Audio alert chime
  const playAlertChime = useCallback((priority: string) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      if (priority === "critical") {
        // Urgent 3-tone saw alert
        [880, 659.25, 880].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, now + idx * 0.12);
          gain.gain.setValueAtTime(0.2, now + idx * 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.2);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.12);
          osc.stop(now + idx * 0.12 + 0.2);
        });
      } else {
        // Pleasant bell chime
        [587.33, 880].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.15);
          gain.gain.setValueAtTime(0.15, now + idx * 0.15);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.15);
          osc.stop(now + idx * 0.15 + 0.35);
        });
      }
    } catch (e) { }
  }, []);

  const dismissToast = (id: string) => {
    setDismissedToastIds((prev) => [...prev, id]);
    setActiveToasts((prev) => prev.filter((a) => a.id !== id));
  };

  // 1. Initialize Exam Session from Server
  useEffect(() => {
    const tId = sessionStorage.getItem("debugging_team_id") || localStorage.getItem("debugging_team_id");
    const token = sessionStorage.getItem("debugging_session_token") || localStorage.getItem("debugging_session_token");

    if (!tId || !token) {
      router.push("/login");
      return;
    }

    setTeamId(tId);
    setSessionToken(token);

    const initExam = async () => {
      try {
        const reqStart = Date.now();
        const res = await fetch("/api/exam/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamId: tId, token, action: "start" }),
        });

        const data = await res.json();

        if (data.serverTime || data.serverNow || data.exam?.serverTime || data.exam?.serverNow) {
          syncWithServerTime(data.serverTime || data.serverNow || data.exam?.serverTime || data.exam?.serverNow, reqStart);
        }

        if (!res.ok || !data.success) {
          if (data.code === "EVENT_NOT_STARTED") {
            router.push("/exam/waiting");
            return;
          }
          if (data.code === "EVENT_ENDED") {
            router.push("/exam/ended");
            return;
          }
          if (data.code === "EVENT_TIMEOUT") {
            router.push("/exam/timeout");
            return;
          }
          if (data.code === "ALREADY_LOGGED_IN") {
            setInitError(data.error);
          } else {
            setInitError(data.error || "Failed to initialize examination session.");
          }
          setIsLoading(false);
          return;
        }

        if (data.team) {
          setTeamData(data.team);
        }

        const exam = data.exam;
        setDeadlineAt(exam.deadlineAt);
        // Reset and track exam state
        // Dynamic Rounds & Timer Settings Loading
        if (Array.isArray(exam.rounds)) {
          setRoundsList(exam.rounds);
          const sRounds = [...exam.rounds].sort((a: Round, b: Round) => (a.order || 0) - (b.order || 0));
          let activeIdx = 0;
          if (data.team?.currentRoundId) {
            const found = sRounds.findIndex((r) => r.id === data.team.currentRoundId);
            if (found >= 0) activeIdx = found;
          } else {
            const completed = Array.isArray(exam.completedQuestionIds) ? exam.completedQuestionIds : [];
            for (let i = 0; i < sRounds.length; i++) {
              const r = sRounds[i];
              const rQs = (exam.questions || []).filter(
                (q: Question) => q.roundId === r.id || (!q.roundId && i === 0)
              );
              const rDone =
                rQs.length > 0 &&
                rQs.every((q: Question) => completed.includes(q.id));
              if (!rDone) {
                activeIdx = i;
                break;
              }
            }
          }
          setCurrentRoundIndex(activeIdx);
        }
        if (Array.isArray(exam.completedQuestionIds)) {
          setCompletedQuestionIds(exam.completedQuestionIds);
        }
        if (exam.timerSettings) {
          setTimerSettings(exam.timerSettings);
          if (exam.timerSettings.totalEventMinutes) {
            setDurationMinutes(Number(exam.timerSettings.totalEventMinutes));
          }
          if (exam.timerSettings.perQuestionMinutes) {
            setPerQuestionMinutes(Number(exam.timerSettings.perQuestionMinutes));
          }
        }
        if (exam.durationMinutes) {
          setDurationMinutes(Number(exam.durationMinutes));
        }

        // Question Loading & Automatic Linear Question Selection
        const completed = Array.isArray(exam.completedQuestionIds) ? exam.completedQuestionIds : [];
        let loadedQuestions: Question[] = [];
        if (Array.isArray(exam.questions) && exam.questions.length > 0) {
          loadedQuestions = exam.questions;
        } else if (exam.question) {
          loadedQuestions = [exam.question];
        }
        setQuestionsList(loadedQuestions);

        // Find active question: uncompleted question in order
        let targetQ: Question | null = null;
        if (loadedQuestions.length > 0) {
          targetQ = loadedQuestions.find((q: Question) => !completed.includes(q.id)) || loadedQuestions[0];
          setQuestion(targetQ);
          setActiveQuestionId(targetQ.id);

          // Initialize Question Timer with Server-Authoritative Synchronization
          const perQMin = Number(
            exam.timerSettings?.perQuestionMinutes ||
            exam.perQuestionMinutes ||
            0
          );
          setPerQuestionMinutes(perQMin);

          if (typeof exam.questionRemainingSeconds === "number") {
            setQuestionSecondsRemaining(exam.questionRemainingSeconds);
          } else {
            const qStartedAt = exam.activeQuestionStartedAt || getSyncedNow();
            const elapsedSec = Math.floor((getSyncedNow() - qStartedAt) / 1000);
            const remainingSec = perQMin > 0 ? Math.max(0, perQMin * 60 - elapsedSec) : 0;
            setQuestionSecondsRemaining(remainingSec);
          }
        }

        // Source code is loaded directly from draft only if matching this question
        const activeQ = targetQ;
        const isDraftForThisQ =
          Boolean(exam.latestDraft?.questionId && activeQ?.id && exam.latestDraft.questionId === activeQ.id);

        const isCppOn = exam.features?.cppCompiler !== false;
        const isJavaOn = exam.features?.javaCompiler !== false;
        let preferredLang: "cpp" | "java" = isJavaOn ? "java" : (isCppOn ? "cpp" : "java");

        if (isDraftForThisQ && exam.latestDraft?.sourceCode && exam.latestDraft.sourceCode.trim().length > 0) {
          const draftLang = exam.latestDraft.language || preferredLang;
          setLanguage(draftLang);
          setSourceCode(normalizeCodeNewlines(exam.latestDraft.sourceCode));
        } else {
          setLanguage(preferredLang);
          setSourceCode(normalizeCodeNewlines(getStarterTemplate(preferredLang, activeQ)));
        }

        if (exam.features) {
          setFeatures(exam.features);
        }

        setIsLoading(false);
      } catch (err: any) {
        setInitError(err.message || "Failed to connect to examination server.");
        setIsLoading(false);
      }
    };

    initExam();
  }, [router]);

  // Periodic session heartbeat (every 30s) to keep workstation session active and alive
  useEffect(() => {
    if (!teamId || !sessionToken) return;

    const interval = setInterval(() => {
      fetch("/api/auth/verify-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId, token: sessionToken }),
      }).catch(() => { });
    }, 30000);

    return () => clearInterval(interval);
  }, [teamId, sessionToken]);

  // Single debounced violation handler for fullscreen exits, window blurs, and tab switching
  const lastViolationTimeRef = useRef<number>(0);
  const isExamFinishingRef = useRef<boolean>(false);

  const handleProctorViolation = useCallback(
    (eventType: string) => {
      if (isExamFinishingRef.current) return;
      const now = Date.now();
      // Debounce window blur, visibility change, and fullscreen exit within 1200ms
      if (now - lastViolationTimeRef.current < 1200) {
        return;
      }
      lastViolationTimeRef.current = now;

      setTabSwitchCount((prev) => prev + 1);

      if (!teamId || !sessionToken) return;

      fetch("/api/exam/proctor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "tab_switch",
          teamId,
          token: sessionToken,
          eventType,
        }),
      }).catch(() => { });
    },
    [teamId, sessionToken]
  );

  // Fullscreen gate hook managing two stages and browser security listeners
  const {
    stage,
    errorMessage: fullscreenError,
    showOverlay,
    enterFullscreen,
    releaseAll,
  } = useFullscreenGate({
    onViolation: handleProctorViolation,
    enabled: !isLoading && !initError,
  });

  // Real-time Proctoring Listener: Tab Switching and Window Focus Tracking
  useEffect(() => {
    if (!teamId || !sessionToken || stage !== 2) return;

    let blurTimestamp = 0;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        blurTimestamp = Date.now();
        handleProctorViolation("tab_blur");
      } else {
        const awaySecs = blurTimestamp ? Math.round((Date.now() - blurTimestamp) / 1000) : 0;
        fetch("/api/exam/proctor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "tab_switch",
            teamId,
            token: sessionToken,
            eventType: "tab_focus",
            durationAwaySeconds: awaySecs,
          }),
        }).catch(() => { });
      }
    };

    const handleWindowBlur = () => {
      // Ignore blur if it occurred due to PrintScreen / Fn+PrtScr
      if (typeof window !== "undefined" && (window as any).__lastPrtScrTime && Date.now() - (window as any).__lastPrtScrTime < 3500) {
        return;
      }
      // If the candidate is still actively in fullscreen, do not report violation
      if (document.fullscreenElement && !document.hidden) {
        return;
      }
      blurTimestamp = Date.now();
      handleProctorViolation("window_blur");
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [teamId, sessionToken, stage, handleProctorViolation]);

  // Real-time Proctoring: Code Copy-Paste Detection
  const handlePasteCode = useCallback(
    (pastedText: string) => {
      if (!teamId || !sessionToken || !pastedText) return;
      setCopyPasteCount((prev) => prev + 1);
      const lines = pastedText.split("\n").length;
      const chars = pastedText.length;

      fetch("/api/exam/proctor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "paste",
          teamId,
          token: sessionToken,
          pastedText,
          linesCount: lines,
          charCount: chars,
        }),
      }).catch(() => { });
    },
    [teamId, sessionToken]
  );

  // 2. Manual Save Code Draft
  const handleManualSaveCode = useCallback(
    async (showNotification = false): Promise<boolean> => {
      if (!teamId || !sessionToken) return false;
      setAutosaveStatus("saving");

      try {
        const res = await fetch("/api/exam/autosave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            teamId,
            token: sessionToken,
            questionId: activeQuestionId,
            language,
            sourceCode,
          }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setAutosaveStatus("saved");
          return true;
        } else {
          setAutosaveStatus("error");
          if (showNotification) {
            modalAlert(data.error || "Failed to save code. Please try again.", "Save Failed", "error");
          }
          return false;
        }
      } catch (err: any) {
        setAutosaveStatus("error");
        if (showNotification) {
          modalAlert("Network error saving code to server.", "Save Failed", "error");
        }
        return false;
      }
    },
    [teamId, sessionToken, activeQuestionId, language, sourceCode]
  );

  const DEFAULT_STARTER_CODES: Record<"cpp" | "java", string> = {
    cpp: `#include <iostream>
#include <vector>
#include <string>
#include <algorithm>

using namespace std;

int main() {
    // Fast I/O for competitive programming
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);

    // Enter your code here. Read input from STDIN. Print output to STDOUT
    

    return 0;
}
`,
    java: `import java.util.*;
import java.io.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        // Enter your code here. Read input from STDIN. Print output to STDOUT
        

        sc.close();
    }
}
`,
  };

  const getStarterTemplate = useCallback((lang: "cpp" | "java", q: Question | null): string => {
    let raw = "";
    if (q?.starterCode?.[lang] && q.starterCode[lang].trim().length > 0) {
      raw = q.starterCode[lang];
    } else {
      raw = DEFAULT_STARTER_CODES[lang] || "";
    }
    return normalizeCodeNewlines(raw);
  }, []);

  const currentDiff = React.useMemo(() => {
    const starter = getStarterTemplate(language, question);
    return computeLineDiff(starter, sourceCode);
  }, [language, question, sourceCode, getStarterTemplate]);

  const handleCodeChange = (newCode: string) => {
    setSourceCode(newCode);
    setAutosaveStatus("unsaved");
  };

  const handleLanguageChange = (newLang: "cpp" | "java") => {
    if (newLang !== language) {
      setLanguage(newLang);
      const template = normalizeCodeNewlines(getStarterTemplate(newLang, question));
      setSourceCode(template);
      setAutosaveStatus("unsaved");
    }
  };

  // 3. Run Code with Custom or Sample Input
  const handleRunCode = async (stdin: string) => {
    setIsRunning(true);
    setConsoleResult(null);
    setSampleToast(null);

    // If custom stdin is empty, automatically feed current question's sample input
    const sampleInput = question?.sampleTestCases?.[0]?.input || "";
    const effectiveStdin = typeof stdin === "string" && stdin.trim().length > 0 ? stdin : (customStdin || sampleInput);

    try {
      const res = await fetch("/api/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          language,
          sourceCode,
          stdin: effectiveStdin,
        }),
      });

      const data = await res.json();

      if (data.result) {
        setConsoleResult(data.result);

        // Verify if output matches current question's sample test case output
        const sampleExpected = (question?.sampleTestCases?.[0]?.expectedOutput || "").trim();
        const actualOut = (data.result.stdout || "").trim();
        const isMatched = data.result.status === "success" && actualOut === sampleExpected;

        if (isMatched) {
          setSampleToast({
            type: "success",
            title: "OUTPUT MATCH",
            message: `Sample test case passed! Program output exactly matches expected result: "${sampleExpected}".`,
            expected: sampleExpected,
            actual: actualOut,
          });
        } else {
          setSampleToast({
            type: "error",
            title: "OUTPUT NOT MATCH",
            message:
              data.result.status !== "success"
                ? (data.result.stderr || "Runtime or compilation error during execution.")
                : `Output mismatch. Expected: "${sampleExpected}", but received: "${actualOut || '[Empty]'}"`,
            expected: sampleExpected,
            actual: actualOut || data.result.stderr || "[Empty / Error]",
          });
        }
      } else {
        setConsoleResult({
          stdout: "",
          stderr: data.error || "Compilation failed.",
          exitCode: 1,
          status: "runtime_error",
        });
        setSampleToast({
          type: "error",
          title: "OUTPUT NOT MATCH",
          message: data.error || "Execution failed. Check your logic and code.",
          expected: (question?.sampleTestCases?.[0]?.expectedOutput || "").trim(),
          actual: data.error || "Error",
        });
      }
    } catch (err: any) {
      setConsoleResult({
        stdout: "",
        stderr: err.message || "Failed to reach execution service.",
        exitCode: 500,
        status: "provider_unavailable",
      });
      setSampleToast({
        type: "error",
        title: "OUTPUT NOT MATCH",
        message: err.message || "Execution service error.",
        expected: (question?.sampleTestCases?.[0]?.expectedOutput || "").trim(),
        actual: err.message || "Error",
      });
    } finally {
      setIsRunning(false);
    }
  };

  // 4. Toggle Focus Editor Mode
  const toggleFocusMode = () => {
    setIsFocusMode((prev) => !prev);
  };

  // Trigger Confirmation Modal before locking question
  const handleInitiateMissionSelection = (selectedQ: Question) => {
    setPendingQuestionToConfirm(selectedQ);
    setShowQuestionConfirmModal(true);
  };

  // Advance to Next Round (triggers when Hermione popup button is clicked)
  const handleAdvanceToNextRound = async () => {
    const sorted =
      roundsList.length > 0
        ? [...roundsList].sort((a, b) => (a.order || 0) - (b.order || 0))
        : [{ id: "round-1", name: "Round 1", order: 1, questionsTarget: 1, createdAt: 0, updatedAt: 0 }];

    const nextIdx = currentRoundIndex + 1;
    if (nextIdx >= sorted.length) {
      isExamFinishingRef.current = true;
      releaseAll();
      router.push("/exam/completed");
      return;
    }

    const nextRnd = sorted[nextIdx];
    setCurrentRoundIndex(nextIdx);
    setIsHarryDismissed(false); // Reset Harry so he dynamically introduces next round!

    try {
      await fetch("/api/exam/advance-round", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          roundId: nextRnd.id,
        }),
      });
    } catch (e) {
      console.error("Failed to advance round on server:", e);
    }
  };

  // Select Mission & Lock Question (called after confirmation)
  const handleSelectMission = async (selectedQ: Question) => {
    setIsSelectingMission(true);
    try {
      const res = await fetch("/api/exam/select-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          questionId: selectedQ.id,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        modalAlert(data.error || "Failed to select question.", "Mission Lock Error", "error");
        return;
      }

      setQuestion(selectedQ);
      setActiveQuestionId(selectedQ.id);
      setActiveQuestionDeadlineAt(0);
      setConsoleResult(null);
      setSampleToast(null);

      const chosenLang = language || "java";
      const template = getStarterTemplate(chosenLang, selectedQ);
      setSourceCode(normalizeCodeNewlines(template));
    } catch (e: any) {
      modalAlert("Network error selecting mission.", "Connection Error", "error");
    } finally {
      setIsSelectingMission(false);
    }
  };

  // Refs to prevent double-advance and status-polling race conditions during question transitions
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioningQuestionRef = useRef<boolean>(false);
  const isQuestionExpiringRef = useRef<boolean>(false);

  // Advance to Next Question: clears console, resets timer, loads starter code
  const advanceToNextQuestion = useCallback(
    (nextQId: string) => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
      if (!nextQId || nextQId === activeQuestionId || isTransitioningQuestionRef.current) {
        return;
      }
      isTransitioningQuestionRef.current = true;

      // 1. Clear output console, stdin and toasts
      setConsoleResult(null);
      setCustomStdin("");
      setSampleToast(null);
      setIsRunning(false);

      // 2. Close auto-submission modal
      setAutoSubmitModal(null);

      // 3. Mark previous question as completed
      if (activeQuestionId) {
        setCompletedQuestionIds((prev) =>
          prev.includes(activeQuestionId) ? prev : [...prev, activeQuestionId]
        );
      }

      // 4. Reset 5-minute warning
      hasWarned5MinRef.current = false;
      setShow5MinWarningToast(false);

      // 5. Load next question
      const nextQ = questionsList.find((q) => q.id === nextQId);
      if (!nextQ) {
        isTransitioningQuestionRef.current = false;
        isQuestionExpiringRef.current = false;
        releaseAll();
        router.push("/exam/completed");
        return;
      }

      setQuestion(nextQ);
      setActiveQuestionId(nextQ.id);

      // 6. Reset question timer for new question from dynamic Firebase perQuestionMinutes
      const tId = teamId || sessionStorage.getItem("debugging_team_id") || "";
      const activeMinutes = perQuestionMinutes || Number(timerSettings?.perQuestionMinutes || 0);
      setQuestionSecondsRemaining(activeMinutes > 0 ? activeMinutes * 60 : 0);

      // 7. Load starter code for next question
      const chosenLang = language || "java";
      const template = getStarterTemplate(chosenLang, nextQ);
      setSourceCode(normalizeCodeNewlines(template));
      setAutosaveStatus("saved");

      // Register active question transition with server for synchronized timer across all team laptops
      const transReqStart = Date.now();
      fetch("/api/exam/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId: tId,
          token: sessionToken,
          activeQuestionId: nextQ.id,
        }),
      })
        .then((r) => r.json())
        .then((sData) => {
          if (sData.success && sData.exam) {
            syncWithServerTime(sData.exam.serverTime || sData.serverTime || sData.exam.serverNow, transReqStart);
            if (typeof sData.exam.questionRemainingSeconds === "number" && sData.exam.questionRemainingSeconds > 0) {
              setQuestionSecondsRemaining(sData.exam.questionRemainingSeconds);
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          isTransitioningQuestionRef.current = false;
          isQuestionExpiringRef.current = false;
        });
    },
    [activeQuestionId, questionsList, releaseAll, router, teamId, sessionToken, perQuestionMinutes, timerSettings, language, getStarterTemplate]
  );

  // Question Timer Expire Handler: Autosave last typed code & autosubmit, then automatically move to next question
  const handleQuestionExpire = useCallback(async () => {
    if (isQuestionExpiringRef.current || isTransitioningQuestionRef.current || !activeQuestionId) return;
    isQuestionExpiringRef.current = true;

    // Show Auto-Submission Notice Modal (No marks or testcase counts shown)
    setAutoSubmitModal({
      isOpen: true,
      isEvaluating: true,
      title: "Question Timer Expired",
      message: "Time has expired for this question. Saving your code draft and recording submission...",
      isFinalQuestion: false,
    });

    try {
      // 1. Autosave last typed code
      await fetch("/api/exam/autosave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          questionId: activeQuestionId,
          language,
          sourceCode,
        }),
      }).catch(() => {});
      setAutosaveStatus("saved");

      // 2. Submit for auto-evaluation
      const leader = teamData?.members?.find((m: any) => m.isLeader) || teamData?.members?.[0];
      await fetch("/api/exam/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          questionId: activeQuestionId,
          memberId: leader?.id,
          language,
          sourceCode,
          copyPasteCount,
          tabSwitchCount,
          isTimeout: true,
          isAutoSubmit: true,
        }),
      });

      // Find next question
      const currentIdx = questionsList.findIndex((q) => q.id === activeQuestionId);
      const nextQ = questionsList[currentIdx + 1];
      const isFinal = !nextQ;

      // Update modal message (Hides all marks and testcase numbers)
      setAutoSubmitModal({
        isOpen: true,
        isEvaluating: false,
        title: isFinal ? "Championship Concluded" : "Code Saved & Submitted",
        message: isFinal
          ? "Your final code has been safely saved. Redirecting to tournament completion..."
          : "Your solution has been automatically saved. Moving to the next question...",
        nextQuestionId: nextQ?.id,
        isFinalQuestion: isFinal,
      });

      // Automatically move to the next question after brief 1.5s delay
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
      autoAdvanceTimerRef.current = setTimeout(() => {
        autoAdvanceTimerRef.current = null;
        if (isFinal) {
          isExamFinishingRef.current = true;
          isQuestionExpiringRef.current = false;
          releaseAll();
          router.push("/exam/completed");
        } else if (nextQ) {
          advanceToNextQuestion(nextQ.id);
        }
      }, 1500);
    } catch (e) {
      console.error("Auto-submit error:", e);
      const currentIdx = questionsList.findIndex((q) => q.id === activeQuestionId);
      const nextQ = questionsList[currentIdx + 1];
      const isFinal = !nextQ;

      setAutoSubmitModal({
        isOpen: true,
        isEvaluating: false,
        title: "Code Saved",
        message: "Moving to next question...",
        nextQuestionId: nextQ?.id,
        isFinalQuestion: isFinal,
      });

      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
      autoAdvanceTimerRef.current = setTimeout(() => {
        autoAdvanceTimerRef.current = null;
        if (isFinal) {
          isExamFinishingRef.current = true;
          isQuestionExpiringRef.current = false;
          releaseAll();
          router.push("/exam/completed");
        } else if (nextQ) {
          advanceToNextQuestion(nextQ.id);
        }
      }, 1500);
    }
  }, [activeQuestionId, teamId, sessionToken, language, sourceCode, copyPasteCount, tabSwitchCount, teamData, questionsList, releaseAll, router, advanceToNextQuestion]);

  // Per-Question Countdown Interval and 5-Minute Warning Toast
  const isPerQuestionTimerActive =
    perQuestionMinutes > 0 && timerSettings?.enablePerQuestionTimer !== false;

  useEffect(() => {
    if (!activeQuestionId || !isPerQuestionTimerActive || isLoading || initError || autoSubmitModal?.isOpen) return;

    // If admin triggered 1-minute grace period, pause the question timer
    if (adminGraceSecondsRemaining !== null) return;

    const interval = setInterval(() => {
      setQuestionSecondsRemaining((prev) => {
        if (prev <= 1) {
          return 0;
        }

        // Show 5-minute warning toast when 300s remaining
        if (prev <= 300 && !hasWarned5MinRef.current) {
          hasWarned5MinRef.current = true;
          setShow5MinWarningToast(true);
          playAlertChime("critical");
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [activeQuestionId, isPerQuestionTimerActive, isLoading, initError, autoSubmitModal?.isOpen, adminGraceSecondsRemaining, playAlertChime]);

  // Trigger question expiry cleanly outside state updater when countdown hits 0
  useEffect(() => {
    if (
      isPerQuestionTimerActive &&
      activeQuestionId &&
      !isLoading &&
      !initError &&
      !autoSubmitModal?.isOpen &&
      adminGraceSecondsRemaining === null &&
      !isTransitioningQuestionRef.current &&
      !isQuestionExpiringRef.current &&
      questionSecondsRemaining <= 0
    ) {
      handleQuestionExpire();
    }
  }, [
    questionSecondsRemaining,
    isPerQuestionTimerActive,
    activeQuestionId,
    isLoading,
    initError,
    autoSubmitModal?.isOpen,
    adminGraceSecondsRemaining,
    handleQuestionExpire,
  ]);

  // Grace Period Expired: Autosubmit current code and go strictly to END PAGE (/exam/ended)
  const isGraceExpiringRef = useRef<boolean>(false);
  const handleGraceExpireTimeout = useCallback(async () => {
    if (isGraceExpiringRef.current) return;
    isGraceExpiringRef.current = true;

    // Show Auto-submission Loading Screen for Grace Time Expiry
    setAutoSubmitLoading({
      title: "1-Minute Grace Period Expired",
      message: "The event administrator has concluded the event. Saving your code and redirecting to the concluded page...",
    });

    try {
      // Stagger requests across 0-3000ms so 200+ terminals don't spike /api/exam/submit at the exact same ms
      const jitterMs = Math.floor(Math.random() * 3000);
      await new Promise((resolve) => setTimeout(resolve, jitterMs));

      // 1. Autosave last typed code
      await fetch("/api/exam/autosave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          questionId: activeQuestionId,
          language,
          sourceCode,
        }),
      }).catch(() => {});

      // 2. Submit code
      const leader = teamData?.members?.find((m: any) => m.isLeader) || teamData?.members?.[0];
      await fetch("/api/exam/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          questionId: activeQuestionId,
          memberId: leader?.id,
          language,
          sourceCode,
          copyPasteCount,
          tabSwitchCount,
          isTimeout: true,
          isAutoSubmit: true,
        }),
      }).catch(() => {});
    } catch (e) {
      console.warn("Grace period expire autosubmit error:", e);
    }

    // Brief delay then unlock and redirect to ended page
    await new Promise((r) => setTimeout(r, 1200));
    releaseAll();
    router.push("/exam/ended");
  }, [teamId, sessionToken, activeQuestionId, language, sourceCode, teamData, copyPasteCount, tabSwitchCount, releaseAll, router]);

  // Admin Stopped Event 1-Minute Grace Timer Effect: at 00:00, triggers handleGraceExpireTimeout -> /exam/ended
  useEffect(() => {
    if (adminGraceSecondsRemaining === null) return;

    const interval = setInterval(() => {
      setAdminGraceSecondsRemaining((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(interval);
          handleGraceExpireTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [adminGraceSecondsRemaining, handleGraceExpireTimeout]);

  // 5. Final Submission (Manual Submission by Candidate)
  const handleFinalSubmit = async () => {
    if (!activeQuestionId) return;
    setIsSubmittingFinal(true);
    setSubmitError(null);

    try {
      // Save current editor code draft to server for this specific question
      await fetch("/api/exam/autosave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          questionId: activeQuestionId,
          language,
          sourceCode,
        }),
      }).catch(() => { });
      setAutosaveStatus("saved");

      const leader = teamData?.members?.find((m: any) => m.isLeader);

      const res = await fetch("/api/exam/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          questionId: activeQuestionId,
          memberId: leader?.id,
          language,
          sourceCode,
          copyPasteCount,
          tabSwitchCount,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setSubmitError(data.error || "Failed to submit solution.");
        setIsSubmittingFinal(false);
        return;
      }

      setShowSubmitModal(false);
      setIsSubmittingFinal(false);

      // ONLY ADVANCE IF ALL TEST CASES PASSED!
      if (!data.allPassed || data.canMoveToNext === false) {
        await modalAlert(
          data.participantMessage || "Testcases not match! Check your logic and code. All testcases must pass for manual submission, or wait for question time to expire.",
          "Testcases Not Match",
          "error"
        );
        return;
      }

      // Record individual question solve timing and cumulative finish time into local teamData
      if (data.questionId && data.questionSolveTimeFormatted) {
        setTeamData((prev: any) => {
          if (!prev) return prev;
          const qSolveTimes = { ...(prev.questionSolveTimes || {}) };
          qSolveTimes[data.questionId] = {
            questionId: data.questionId,
            questionTitle: question?.title || "Mission",
            timeTakenFormatted: data.questionSolveTimeFormatted,
            timeTakenSeconds: data.questionSolveTimeSeconds,
          };
          return {
            ...prev,
            questionSolveTimes: qSolveTimes,
            totalFinishTimeFormatted: data.totalFinishTimeFormatted || prev.totalFinishTimeFormatted,
            totalFinishTimeSeconds: data.totalFinishTimeSeconds || prev.totalFinishTimeSeconds,
          };
        });
      }

      // Check if next question exists
      const currentIdx = questionsList.findIndex((q) => q.id === activeQuestionId);
      const nextQ = questionsList[currentIdx + 1];

      if (!nextQ) {
        isExamFinishingRef.current = true;
        sessionStorage.setItem("debugging_completion", JSON.stringify(data));
        releaseAll();
        router.push("/exam/completed");
      } else {
        await modalAlert(
          "All test cases passed! Proceeding to the next question.",
          "All Testcases Passed!",
          "success"
        );
        advanceToNextQuestion(nextQ.id);
      }
    } catch (err: any) {
      setSubmitError(err.message || "Network error submitting solution.");
      setIsSubmittingFinal(false);
    }
  };

  // 6. Handle timer expiry / timeout auto-flush (NO ALERT BOX - shows saving loading screen then navigates to ended)
  const isExpiringRef = useRef<boolean>(false);
  const handleExpireTimeout = useCallback(async () => {
    if (isExpiringRef.current) return;
    isExpiringRef.current = true;

    // Show Auto-submission Loading Modal (NO ALERT BOX)
    setAutoSubmitLoading({
      title: "Championship Duration Expired",
      message: "Total event time has reached zero. Saving and sealing your final mission code to the server archives... Please wait.",
    });

    try {
      const leader = teamData?.members?.find((m: any) => m.isLeader) || teamData?.members?.[0];
      await fetch("/api/exam/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          token: sessionToken,
          questionId: activeQuestionId,
          memberId: leader?.id,
          language,
          sourceCode,
          copyPasteCount,
          tabSwitchCount,
          isTimeout: true,
        }),
      });
    } catch (e) {
      console.warn("Auto-submit on timeout warning:", e);
    }

    // Brief delay so saving progress is visible to the candidate
    await new Promise((r) => setTimeout(r, 1500));

    // Release all keys, unlock keyboard, and exit fullscreen
    releaseAll();

    // Automatically navigate to ended page (NO ALERT POPUP)
    router.push("/exam/ended");
  }, [teamId, sessionToken, teamData, language, sourceCode, copyPasteCount, tabSwitchCount, router, activeQuestionId, releaseAll]);

  // Handle Event Ended by Admin (starts 1-min grace or concludes)
  const isEndingRef = useRef<boolean>(false);
  const handleEventEnded = useCallback(async () => {
    if (adminGraceStartedAtRef.current === null) {
      adminGraceStartedAtRef.current = getSyncedNow();
      setAdminGraceSecondsRemaining(60);
      playAlertChime("critical");
      return;
    }
  }, [playAlertChime]);

  // 7. Background Event State Polling (checks for admin END EVENT, TIMEOUT, or PAUSE)
  useEffect(() => {
    if (!teamId || !sessionToken || isLoading || initError) return;

    const checkEventLifecycle = async () => {
      try {
        const reqStart = Date.now();
        const res = await fetch(`/api/exam/status?teamId=${teamId}`);
        const data = await res.json();
        if (data.success) {
          if (data.serverNow || data.serverTime) {
            syncWithServerTime(data.serverNow || data.serverTime, reqStart);
          }
          if (data.features) {
            setFeatures(data.features);
          }
          if (data.durationMinutes) {
            setDurationMinutes(Number(data.durationMinutes));
          }
          if (data.timerSettings) {
            setTimerSettings(data.timerSettings);
            if (data.timerSettings.perQuestionMinutes) {
              setPerQuestionMinutes(Number(data.timerSettings.perQuestionMinutes));
            }
          }
          if (data.perQuestionMinutes) {
            setPerQuestionMinutes(Number(data.perQuestionMinutes));
          }
          if (data.isExamGateOpen === false) {
            setInitError("The examination arena is currently locked by event administrators.");
            return;
          }
          if (data.isEnded) {
            if (typeof data.graceSecondsRemaining === "number") {
              if (adminGraceStartedAtRef.current === null) {
                adminGraceStartedAtRef.current = getSyncedNow();
                playAlertChime("critical");
              }
              if (data.graceSecondsRemaining <= 0) {
                handleGraceExpireTimeout();
              } else {
                setAdminGraceSecondsRemaining(data.graceSecondsRemaining);
              }
            } else {
              handleEventEnded();
            }
            return;
          }
          // Note: When overall timer reaches 00:00 (isExpired / remainingMs <= 0) while isEnded is still false,
          // participants remain on /exam awaiting Admin Confirmation -> 1-Minute Grace Period.
          if (!data.isLive && !data.isPaused) {
            router.push("/exam/waiting");
            return;
          }

          // Authoritative Question Timer Recalibration (skip while transitioning between questions)
          if (
            typeof data.questionRemainingSeconds === "number" &&
            !isTransitioningQuestionRef.current &&
            !isQuestionExpiringRef.current
          ) {
            setQuestionSecondsRemaining((prev) => {
              if (Math.abs(prev - data.questionRemainingSeconds) > 2) {
                return data.questionRemainingSeconds;
              }
              return prev;
            });
          }

          // Handle incoming live toast announcements
          if (data.announcements && Array.isArray(data.announcements)) {
            const unDismissed = data.announcements.filter(
              (a: Announcement) => !dismissedToastIds.includes(a.id)
            );
            setActiveToasts(unDismissed);

            unDismissed.forEach((a: Announcement) => {
              if (!chimedToastIdsRef.current.has(a.id)) {
                chimedToastIdsRef.current.add(a.id);
                playAlertChime(a.priority);
              }
            });
          }
        }
      } catch (e) { }
    };

    const interval = setInterval(checkEventLifecycle, 3500);
    return () => clearInterval(interval);
  }, [teamId, sessionToken, isLoading, initError, router, handleEventEnded, handleGraceExpireTimeout, dismissedToastIds, playAlertChime]);

  // Copy sample case
  const copyTestCase = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 1500);
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[70vh] gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-cyan-400" />
        <span className="text-xs font-mono tracking-wider text-slate-400">
          INITIALIZING SECURE COMPETITION ENVIRONMENT...
        </span>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 min-h-screen bg-[#06070a]">
        <div className="max-w-md w-full ww-card border border-[#c5a059]/40 rounded-2xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-rose-500/10 border-2 border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="font-cinzel text-xl font-bold text-white">Access Prohibited</h2>
          <p className="text-xs text-slate-300 leading-relaxed font-sans">{initError}</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="btn-ww-secondary !py-3 !px-6 text-xs font-cinzel tracking-wider rounded"
            >
              Return to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STAGE 1: Information Page (Pre-Fullscreen Briefing)
  // Fills the entire viewport (100vh / 100vw). Only ONE button: "Go to Fullscreen Mode".
  // =========================================================================
  if (stage === 1) {
    return (
      <div className="min-h-screen w-screen fixed inset-0 z-50 bg-[#06070a] text-slate-200 overflow-y-auto flex flex-col justify-between p-6 sm:p-10 select-none">
        {/* Background Ambience */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="ember-particle w-1.5 h-1.5 left-[15%] [animation:emberRise_7s_linear_infinite]" />
          <div className="ember-particle w-2 h-2 left-[80%] [animation:emberRise_10s_linear_infinite_1s]" />
        </div>

        {/* Top Header & Branding */}
        <div className="max-w-4xl mx-auto w-full text-center space-y-3 relative z-10 pt-4">
          <div className="ww-category-badge">✦ STAGE 1: EXAMINATION BRIEFING &amp; PROTOCOLS ✦</div>
          <h1 className="text-3xl sm:text-5xl font-cinzel font-extrabold text-[#ffd700] drop-shadow-[0_2px_15px_rgba(255,215,0,0.7)]">
            ONE DAY INTRACODATHON 2k26 Terminal Access
          </h1>
          <div className="text-xs sm:text-sm font-sans max-w-2xl mx-auto space-y-0.5 pt-1">
            <div className="text-[#ffd700] font-cinzel font-bold">
              Ayya Nadar Janaki Ammal College (Autonomous)
            </div>
            <div className="text-amber-200/90 font-cinzel font-semibold text-xs">
              Department of Computer Applications (UG and PG)
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <span className="px-3 py-1 rounded bg-[#c5a059]/15 border border-[#ffd700]/40 text-[#ffd700] font-mono font-bold text-xs">
              TEAM: {teamId}
            </span>
            {teamData?.teamName && (
              <span className="text-slate-300 font-cinzel text-xs font-semibold">
                ({teamData.teamName})
              </span>
            )}
          </div>
        </div>

        {/* Core Instructions & Rules Box */}
        <div className="max-w-4xl mx-auto w-full space-y-6 my-6 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="ww-card p-5 space-y-2">
              <h3 className="font-cinzel text-sm font-bold text-[#ffd700] flex items-center gap-2">
                <span>✦</span> Duo Squad Collaboration &amp; Single PC
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                Both 2 registered teammates must collaborate exclusively on this authorized workstation. Logging into another computer triggers an immediate session lock.
              </p>
            </div>

            <div className="ww-card p-5 space-y-2">
              <h3 className="font-cinzel text-sm font-bold text-[#ffd700] flex items-center gap-2">
                <span>✦</span> {durationMinutes > 0 ? `${durationMinutes}-Minute ` : ""}Server Countdown
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                The timer is server-authoritative. Use the SAVE CODE button to save your code drafts manually. Final submission will save and evaluate your solution.
              </p>
            </div>
          </div>

          {/* Strict Anti-Cheating & Violation Warnings */}
          <div className="p-6 rounded-xl bg-amber-950/40 border-2 border-amber-500/60 shadow-[0_0_30px_rgba(245,158,11,0.2)] space-y-3">
            <div className="flex items-center gap-2.5 text-amber-300 font-cinzel font-bold text-sm tracking-wide">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
              <span>STRICT ENVIRONMENT PROCTORING ACTIVE</span>
            </div>
            <p className="text-xs text-amber-100/90 leading-relaxed font-sans font-medium">
              Do not switch tabs or apps. Violations are recorded.
            </p>
            <div className="p-3.5 rounded-lg bg-[#0c0e15]/90 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 font-sans">
                Tab Switch Monitoring: <strong className="text-amber-400 font-mono font-bold">Active</strong>
              </span>
              <span className="text-[11px] text-amber-300/80 font-sans">
                All tab switches &amp; fullscreen exits are logged for proctor monitoring
              </span>
            </div>
          </div>

          {/* Browser Error Notice */}
          {fullscreenError && (
            <div className="p-4 rounded-xl bg-rose-950/80 border border-rose-500 text-rose-300 text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-lg text-center font-sans">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{fullscreenError}</span>
            </div>
          )}
        </div>

        {/* Bottom Action Area: ONLY ONE BUTTON */}
        <div className="max-w-md mx-auto w-full text-center space-y-3 relative z-10 pb-4">
          <button
            type="button"
            onClick={enterFullscreen}
            className="btn-ww-primary w-full !py-4 !px-8 rounded-xl !text-sm font-cinzel font-bold tracking-widest uppercase flex items-center justify-center gap-3 shadow-[0_0_25px_rgba(255,215,0,0.5)] transition-all transform hover:scale-[1.02]"
          >
            <Maximize2 className="w-5 h-5" />
            <span>Go to Fullscreen Mode</span>
          </button>
          <p className="text-[11px] text-slate-400 font-sans">
            Entering fullscreen enables the secure examination terminal and locks unauthorized shortcuts.
          </p>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STAGE 2: Protected Content (Active Only in Fullscreen)
  // When fullscreen is exited, content is hidden and full-page overlay is shown.
  // =========================================================================
  return (
    <>
      {/* Anti-Screen Capture Print Blocker */}
      <style jsx global>{`
        @media print {
          html, body {
            display: none !important;
            visibility: hidden !important;
          }
        }
      `}</style>

      {/* Auto-Submission Loading Overlay (shown when countdown finishes) */}
      {autoSubmitLoading && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0c0e15] border-2 border-[#ffd700]/70 p-8 rounded-2xl max-w-md w-full mx-4 shadow-[0_0_50px_rgba(255,215,0,0.3)] text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-[#ffd700]/10 border border-[#ffd700]/50 flex items-center justify-center mx-auto relative">
              <Loader2 className="w-8 h-8 text-[#ffd700] animate-spin" />
              <Clock className="w-4 h-4 text-amber-300 absolute inset-0 m-auto" />
            </div>
            <div className="space-y-2">
              <div className="text-[11px] font-cinzel tracking-widest text-[#c5a059] uppercase font-bold">
                Time Limit Reached
              </div>
              <h3 className="text-xl font-cinzel font-bold text-[#ffd700]">
                {autoSubmitLoading.title}
              </h3>
              <p className="text-sm font-cinzel text-slate-300 leading-relaxed">
                {autoSubmitLoading.message}
              </p>
            </div>
            <div className="w-full bg-[#161922] rounded-full h-2 overflow-hidden border border-[#c5a059]/30">
              <div className="bg-gradient-to-r from-amber-500 via-[#ffd700] to-yellow-300 h-full w-full animate-pulse" />
            </div>
            <p className="text-[11px] font-mono text-[#c5a059]/90 uppercase tracking-wider">
              Autosubmission in progress... Please do not close this window
            </p>
          </div>
        </div>
      )}


      {/* Full-Page Overlay when candidate exits fullscreen in Stage 2 */}
      {showOverlay && (
        <div className="fixed inset-0 z-50 bg-[#06070a]/98 backdrop-blur-2xl flex items-center justify-center p-6 text-center select-none animate-fadeIn">
          <div className="max-w-md w-full ww-card p-8 space-y-6 border-2 border-rose-500/80 shadow-[0_0_50px_rgba(244,63,94,0.3)]">
            <div className="w-16 h-16 rounded-full bg-rose-500/15 border-2 border-rose-500/50 text-rose-400 flex items-center justify-center mx-auto animate-bounce">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-rose-400">
                Fullscreen exited. Click to return
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                Examination workspace is paused. Exiting fullscreen mode has been recorded as a proctoring violation.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0c0e15] border border-[#c5a059]/30 flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Tab Switch Count:</span>
              <span className="font-bold text-[#ffd700]">
                {tabSwitchCount}
              </span>
            </div>

            {fullscreenError && (
              <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-700 text-xs text-rose-300 font-sans">
                {fullscreenError}
              </div>
            )}

            <button
              type="button"
              onClick={enterFullscreen}
              className="btn-ww-primary w-full py-3.5 px-6 rounded-lg text-xs font-cinzel font-bold tracking-widest uppercase flex items-center justify-center gap-2"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Return to Fullscreen Mode</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Examination Workspace: Hidden if Fullscreen is Exited */}
      <div className={`${showOverlay ? "hidden" : "flex flex-col h-screen w-full bg-[#06070a] overflow-hidden select-none"}`}>
        {/* Admin 1-Minute Grace Period Alert Banner */}
        {adminGraceSecondsRemaining !== null && (
          <div className="bg-gradient-to-r from-rose-950 via-rose-900 to-rose-950 border-b-2 border-rose-500 px-4 py-2 text-center text-xs font-cinzel font-bold text-rose-200 flex items-center justify-center gap-2 animate-pulse shrink-0">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <span>
              ADMIN STOPPED EVENT — 1-MINUTE GRACE PERIOD REMAINING: 00:
              {String(adminGraceSecondsRemaining).padStart(2, "0")}. FINISH TYPING YOUR CODE. IT WILL BE AUTO-SUBMITTED AT 00:00.
            </span>
          </div>
        )}

        {/* Top Examination Control Ribbon */}
        <div className="h-14 bg-[#0c0e15] border-b border-[#c5a059]/30 px-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#ffd700]" />
              <span className="font-cinzel font-bold text-sm tracking-wider text-[#ffd700] hidden sm:inline">
                {siteConfig.name}
              </span>
            </div>

            <span className="text-[#c5a059]/40">|</span>

            <div className="flex items-center gap-1.5 font-mono text-xs">
              <span className="text-[#ffd700] font-bold bg-[#c5a059]/15 px-2 py-0.5 rounded border border-[#ffd700]/30">{teamId}</span>
              <span className="text-slate-400 hidden md:inline font-sans">({teamData?.teamName})</span>
            </div>
          </div>

          {/* Center: Question Timer (or Admin 1-Minute Grace Timer) & Question Progress */}
          <div className="flex items-center gap-3">
            {/* Current Question Progress */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#c5a059]/15 border border-[#ffd700]/30 text-[#ffd700] font-cinzel text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-[#ffd700]" />
              <span>
                Question{" "}
                {questionsList.findIndex((q) => q.id === activeQuestionId) >= 0
                  ? questionsList.findIndex((q) => q.id === activeQuestionId) + 1
                  : 1}{" "}
                of {questionsList.length || 1}
              </span>
            </div>

            {/* Question Timer (or Admin 1-Minute Grace Timer) */}
            {adminGraceSecondsRemaining !== null ? (
              <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-rose-950/80 border-2 border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.4)] animate-pulse">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span className="font-cinzel text-[11px] font-bold text-rose-200 uppercase tracking-wider">
                  GRACE TIMER:
                </span>
                <span className="font-mono text-sm font-extrabold text-rose-400">
                  00:{String(adminGraceSecondsRemaining).padStart(2, "0")}
                </span>
              </div>
            ) : (
              <div
                className={`flex items-center gap-2 px-3 py-1 rounded-lg border transition-all ${
                  questionSecondsRemaining <= 300
                    ? "bg-rose-950/70 border-rose-500/80 shadow-[0_0_15px_rgba(244,63,94,0.3)] animate-pulse"
                    : "bg-[#06070a] border-[#ffd700]/50 shadow-[0_0_10px_rgba(255,215,0,0.15)]"
                }`}
              >
                <Clock
                  className={`w-4 h-4 ${
                    questionSecondsRemaining <= 300 ? "text-rose-400" : "text-[#ffd700]"
                  }`}
                />
                <span
                  className={`font-cinzel text-[11px] font-bold tracking-wider uppercase ${
                    questionSecondsRemaining <= 300 ? "text-rose-300" : "text-[#e7ca7a]"
                  }`}
                >
                  QUESTION TIMER:
                </span>
                <span
                  className={`font-mono text-sm font-bold ${
                    questionSecondsRemaining <= 300 ? "text-rose-400" : "text-[#ffd700]"
                  }`}
                >
                  {String(Math.floor(questionSecondsRemaining / 60)).padStart(2, "0")}:
                  {String(questionSecondsRemaining % 60).padStart(2, "0")}
                </span>
              </div>
            )}

            {/* Question Lock Status */}
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 font-mono text-[11px] font-bold">
              <Lock className="w-3 h-3 text-amber-400" />
              <span>LOCKED</span>
            </span>
          </div>

          {/* Right: Submit Question Solution Button */}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="cyan"
              size="sm"
              disabled={features?.finalSubmission === false}
              onClick={() => setShowSubmitModal(true)}
              title={
                features?.finalSubmission === false
                  ? "Final submissions are currently locked by administrators."
                  : "Submit Question Solution"
              }
              className={`shadow-[#ffd700]/20 font-bold ${features?.finalSubmission === false ? "opacity-50 cursor-not-allowed" : ""
                }`}
            >
              <Send className="w-3.5 h-3.5 mr-1.5" />
              {features?.finalSubmission === false ? "Submissions Locked" : "Submit Solution"}
            </Button>
          </div>
        </div>

        {/* Main Workspace (Side-by-Side: Left Sample Testcases, Right Editor & Console) */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Left Panel: Sample Test Cases Only */}
          <div
            className="relative h-full overflow-y-auto border-r border-[#c5a059]/30 bg-[#0c0e15]/95 text-slate-200 p-6 space-y-6 select-text w-full md:w-[45%] lg:w-[42%]"
          >
            {/* Question Header */}
            <div className="space-y-2 relative z-10 border-b border-[#c5a059]/20 pb-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-cinzel font-bold uppercase px-2.5 py-0.5 rounded bg-[#c5a059]/15 text-[#ffd700] border border-[#ffd700]/30">
                  {roundsList.find((r) => r.id === question?.roundId)?.name || "Competition"} Mission
                </span>
              </div>

              <h1 className="text-xl font-cinzel font-bold text-[#ffd700] tracking-tight">
                {question?.title}
              </h1>
            </div>

            {/* Sample Test Cases Only */}
            <div className="space-y-4 relative z-10">
              <h3 className="font-cinzel text-xs uppercase font-bold text-[#e7ca7a] tracking-wider">
                Sample Test Cases
              </h3>

              {question?.sampleTestCases?.map((tc, idx) => (
                <div
                  key={tc.id || idx}
                  className="p-4 rounded-xl bg-[#06070a] border border-[#c5a059]/30 space-y-3 shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-cinzel font-bold text-[#ffd700]">
                      Sample Case {idx + 1}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-[#e7ca7a] font-cinzel font-bold block mb-1">Input:</span>
                    <pre className="p-2.5 rounded bg-[#0c0e15] border border-[#c5a059]/20 font-mono text-xs text-slate-200 whitespace-pre-wrap">
                      {tc.input}
                    </pre>
                  </div>

                  <div>
                    <span className="text-[11px] text-[#e7ca7a] font-cinzel font-bold block mb-1">Expected Output:</span>
                    <pre className="p-2 rounded bg-[#0c0e15] border border-[#c5a059]/20 font-mono text-xs text-emerald-400 whitespace-pre-wrap">
                      {tc.expectedOutput}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Panel: Code Editor & Console */}
          <div
            className="flex flex-col h-full w-full md:w-[55%] lg:w-[58%] transition-all duration-300"
          >
                {/* Top Half: Monaco Editor */}
                <div className="flex-1 h-[62%] w-full min-h-[300px]">
                  <MonacoEditor
                    language={language}
                    onLanguageChange={handleLanguageChange}
                    sourceCode={sourceCode}
                    onChange={handleCodeChange}
                    autosaveStatus={autosaveStatus}
                    onSave={() => handleManualSaveCode(false)}
                    onPasteCode={handlePasteCode}
                    defaultTemplate={getStarterTemplate(language, question)}
                    cppDisabled={features?.cppCompiler === false}
                    javaDisabled={features?.javaCompiler === false}
                    onRun={() => handleRunCode(customStdin || question?.sampleTestCases?.[0]?.input || "")}
                    isRunning={isRunning}
                    linesChanged={currentDiff.totalLinesChanged}
                    runDisabled={
                      features?.customRun === false ||
                      (language === "cpp" && features?.cppCompiler === false) ||
                      (language === "java" && features?.javaCompiler === false)
                    }
                  />
                </div>

                {/* Bottom Half: Console & Execution Output */}
                <div className="h-[38%] w-full min-h-[220px]">
                  <ConsolePanel
                    onRun={handleRunCode}
                    isRunning={isRunning}
                    result={consoleResult}
                    onClear={() => {
                      setConsoleResult(null);
                      setSampleToast(null);
                      setCustomStdin("");
                    }}
                    sampleTestCase={question?.sampleTestCases?.[0]}
                    sampleMatch={sampleToast}
                    activeTab={consoleTab}
                    onTabChange={setConsoleTab}
                    customInput={customStdin}
                    onCustomInputChange={setCustomStdin}
                    disabled={
                      features?.customRun === false ||
                      (language === "cpp" && features?.cppCompiler === false) ||
                      (language === "java" && features?.javaCompiler === false)
                    }
                    disabledReason={
                      (language === "cpp" && features?.cppCompiler === false) ||
                        (language === "java" && features?.javaCompiler === false)
                        ? `${language.toUpperCase()} compiler is disabled by administrator`
                        : "Custom run execution is disabled by event administrator"
                    }
                  />
                </div>
              </div>
            </div>

            {/* Output Matched / Not Matched Floating Notification Toast */}
            {sampleToast && (
              <div
                className={`fixed top-16 right-6 z-50 p-4 rounded-xl shadow-2xl border flex items-start gap-3 max-w-md transition-all animate-in fade-in slide-in-from-top-4 backdrop-blur-md ${sampleToast.type === "success"
                  ? "bg-emerald-950/95 border-emerald-500/70 text-emerald-200 shadow-emerald-900/40"
                  : "bg-rose-950/95 border-rose-500/70 text-rose-200 shadow-rose-900/40"
                  }`}
              >
                {sampleToast.type === "success" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 mt-0.5 flex-shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-400 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1">
                  <div className="font-bold text-xs uppercase tracking-wider font-cinzel">
                    {sampleToast.title}
                  </div>
                  <div className="text-xs mt-0.5 font-mono">
                    {sampleToast.message}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSampleToast(null)}
                  className="text-slate-400 hover:text-white text-xs font-bold ml-2 p-1"
                  title="Close Toast"
                >
                  ✕
                </button>
              </div>
            )}

            {/* FINAL SUBMIT CONFIRMATION MODAL (Styled in Second Image Style) */}
            {showSubmitModal && (
              <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none">
                <div className="flex flex-col items-center w-full max-w-lg space-y-0 relative animate-modal-pop">
                  {/* 1. Speech Bubble on Top with Yellow Border */}
                  <div className="relative w-full p-5 sm:p-6 rounded-2xl bg-[#0b101d]/98 backdrop-blur-xl border-2 border-[#ffd700] shadow-[0_0_40px_rgba(255,215,0,0.35)] text-left space-y-4">
                    {/* Close Button */}
                    <button
                      onClick={() => setShowSubmitModal(false)}
                      className="absolute top-3.5 right-3.5 p-1 rounded-full text-slate-400 hover:text-[#ffd700] hover:bg-white/10 transition-colors"
                      aria-label="Dismiss Modal"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    {/* Character Header Pill */}
                    <div className="flex items-center gap-2 border-b border-[#ffd700]/25 pb-2.5">
                      <Wand2 className="w-4 h-4 text-[#ffd700]" />
                      <span className="font-cinzel font-bold text-xs sm:text-sm tracking-widest text-[#ffd700] uppercase">
                        Submission Decree
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-cinzel text-lg sm:text-xl font-bold text-white tracking-wide">
                        Final Solution Submission
                      </h3>
                      <p className="text-xs text-slate-300 font-sans">
                        Only the registered Team Leader can submit the final solution for <strong>{teamId}</strong>. Once submitted, further edits are locked.
                      </p>
                    </div>

                    {submitError && (
                      <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div className="p-3.5 rounded-xl bg-[#0c0e15] border border-[#c5a059]/30 space-y-2 text-xs">
                      <div className="flex justify-between text-slate-300">
                        <span className="font-cinzel text-[#e7ca7a]">Selected Language:</span>
                        <span className="font-mono text-[#ffd700] font-bold uppercase">{language}</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span className="font-cinzel text-[#e7ca7a]">Evaluation Suite:</span>
                        <span className="text-emerald-400 font-semibold">Hidden Test Suite</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#c5a059]/20">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isSubmittingFinal}
                        onClick={() => setShowSubmitModal(false)}
                        className="border-slate-700 text-slate-300 hover:bg-slate-800 font-cinzel !py-2 !px-4 text-xs"
                      >
                        Continue Coding
                      </Button>

                      <Button
                        type="button"
                        variant="cyan"
                        loading={isSubmittingFinal}
                        onClick={handleFinalSubmit}
                        className="font-cinzel tracking-wider uppercase shadow-[0_0_20px_rgba(255,215,0,0.3)] !bg-gradient-to-r !from-[#c5a059] !to-[#ffd700] !text-black font-bold !py-2 !px-5 text-xs"
                      >
                        Confirm &amp; Submit Solution
                      </Button>
                    </div>
                  </div>

                  {/* 2. Downward Speech Bubble Triangular Notch pointing to Character */}
                  <div className="relative flex justify-center -mt-[2px] z-10 pointer-events-none">
                    <div className="w-0 h-0 border-l-[11px] border-l-transparent border-r-[11px] border-r-transparent border-t-[11px] border-t-[#ffd700]" />
                  </div>

                  {/* 3. Chibi Character in Center */}
                  <div className="relative w-28 h-36 sm:w-32 sm:h-40 flex items-center justify-center my-1 pointer-events-none">
                    <div className="absolute inset-0 rounded-full bg-[#ffd700]/25 blur-2xl animate-pulse" />
                    <Image
                      src="/hp-assets/harry-chibi.png"
                      alt="Guide Avatar"
                      fill
                      sizes="128px"
                      className="object-contain drop-shadow-[0_10px_25px_rgba(0,0,0,0.95)]"
                      priority
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Real-Time Floating Proctor Toast Notifications */}
            {activeToasts.length > 0 && (
              <div className="fixed top-16 right-6 z-[9999] flex flex-col gap-3 max-w-md w-full pointer-events-none">
                {activeToasts.map((toast) => {
                  const isCritical = toast.priority === "critical";
                  const isHigh = toast.priority === "high";

                  return (
                    <div
                      key={toast.id}
                      className={`pointer-events-auto p-4 rounded-2xl bg-[#0c0e15]/95 backdrop-blur-xl border-2 transition-all transform animate-in fade-in slide-in-from-top-4 duration-300 ${isCritical
                        ? "border-rose-500 shadow-[0_0_30px_rgba(244,63,94,0.45)]"
                        : isHigh
                          ? "border-[#ffd700] shadow-[0_0_25px_rgba(255,215,0,0.3)]"
                          : "border-[#c5a059]/60 shadow-[0_0_15px_rgba(197,160,89,0.2)]"
                        }`}
                    >
                      {/* Toast Header */}
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isCritical
                              ? "bg-rose-500/20 text-rose-400 border border-rose-500/50 animate-pulse"
                              : "bg-[#c5a059]/20 text-[#ffd700] border border-[#c5a059]/50"
                              }`}
                          >
                            <Bell className="w-4 h-4" />
                          </div>
                          <div>
                            <span
                              className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${isCritical
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                : isHigh
                                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                  : "bg-[#c5a059]/20 text-[#ffd700] border border-[#c5a059]/40"
                                }`}
                            >
                              {toast.priority.toUpperCase()} PROCTOR NOTICE
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => dismissToast(toast.id)}
                          className="text-slate-400 hover:text-white p-1 rounded transition-colors"
                          title="Dismiss alert"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Toast Title */}
                      <div className="font-cinzel font-bold text-white text-xs mb-1">
                        {toast.title}
                      </div>

                      {/* Toast Body */}
                      <div className="text-[11px] text-slate-200 font-sans leading-relaxed mb-3">
                        {toast.message}
                      </div>

                      {/* Toast Footer Action */}
                      <div className="flex items-center justify-between pt-2 border-t border-white/10">
                        <span className="text-[9px] text-slate-400 font-mono">
                          {new Date(toast.createdAt).toLocaleTimeString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => dismissToast(toast.id)}
                          className="px-3 py-1 rounded-lg bg-[#c5a059] hover:bg-[#ffd700] text-black font-bold text-[10px] transition-all flex items-center gap-1 shadow-md"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Acknowledge
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Auto-Submission Evaluation Modal Popup */}
            {autoSubmitModal?.isOpen && (
              <div className="fixed inset-0 z-[110] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 select-none animate-fadeIn">
                <div className="flex flex-col items-center w-full max-w-lg space-y-0 relative animate-modal-pop">
                  {/* Speech Bubble */}
                  <div className="relative w-full p-6 sm:p-7 rounded-2xl bg-[#0b101d]/98 backdrop-blur-xl border-2 border-[#ffd700] shadow-[0_0_50px_rgba(255,215,0,0.35)] text-left space-y-5">
                    <div className="flex items-center gap-2 border-b border-[#ffd700]/25 pb-3">
                      <Clock className="w-5 h-5 text-[#ffd700]" />
                      <span className="font-cinzel font-bold text-sm tracking-widest text-[#ffd700] uppercase">
                        Autosubmission Report
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-cinzel text-xl font-bold text-white tracking-wide">
                        {autoSubmitModal.title}
                      </h3>
                      <p className="text-xs text-slate-300 font-sans leading-relaxed">
                        {autoSubmitModal.message}
                      </p>
                    </div>

                    {/* Saving and Transition Progress Indicator (Marks and Testcases Hidden) */}
                    <div className="p-4 rounded-xl bg-[#0c0e15] border border-[#c5a059]/30 flex items-center justify-center gap-3">
                      <Loader2 className="w-5 h-5 text-[#ffd700] animate-spin" />
                      <span className="font-mono text-xs text-[#ffd700] tracking-wider uppercase">
                        {autoSubmitModal.isEvaluating
                          ? "Saving & Submitting Code..."
                          : autoSubmitModal.isFinalQuestion
                          ? "Finalizing tournament results..."
                          : "Advancing to next question..."}
                      </span>
                    </div>

                    {/* Action Button */}
                    {!autoSubmitModal.isEvaluating && (
                      <div className="pt-2">
                        {autoSubmitModal.isFinalQuestion ? (
                          <button
                            type="button"
                            onClick={() => {
                              isExamFinishingRef.current = true;
                              releaseAll();
                              router.push("/exam/completed");
                            }}
                            className="btn-ww-primary w-full py-3.5 px-6 rounded-xl font-cinzel font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,215,0,0.4)]"
                          >
                            <span>Tournament Finished — View Final Results</span>
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (autoSubmitModal.nextQuestionId) {
                                advanceToNextQuestion(autoSubmitModal.nextQuestionId);
                              }
                            }}
                            className="btn-ww-primary w-full py-3.5 px-6 rounded-xl font-cinzel font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,215,0,0.4)]"
                          >
                            <span>Proceed to Next Question</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Downward Speech Bubble Triangular Notch */}
                  <div className="relative flex justify-center -mt-[2px] z-10 pointer-events-none">
                    <div className="w-0 h-0 border-l-[11px] border-l-transparent border-r-[11px] border-r-transparent border-t-[11px] border-t-[#ffd700]" />
                  </div>

                  {/* Chibi Character in Center */}
                  <div className="relative w-28 h-36 sm:w-32 sm:h-40 flex items-center justify-center my-1 pointer-events-none">
                    <div className="absolute inset-0 rounded-full bg-[#ffd700]/25 blur-2xl animate-pulse" />
                    <Image
                      src="/hp-assets/harry-chibi.png"
                      alt="Guide Avatar"
                      fill
                      sizes="128px"
                      className="object-contain drop-shadow-[0_10px_25px_rgba(0,0,0,0.95)]"
                      priority
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 5-Minute Warning Floating Toast Alert */}
            {show5MinWarningToast && (
              <div className="fixed top-16 right-6 z-[9999] max-w-md w-full p-4 rounded-2xl bg-amber-950/95 backdrop-blur-xl border-2 border-amber-500 shadow-[0_0_30px_rgba(245,158,11,0.5)] animate-in fade-in slide-in-from-top-4 duration-300 select-none">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-amber-500/20 text-amber-300 border border-amber-500/50 animate-bounce">
                      <Clock className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40">
                      TIME WARNING
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShow5MinWarningToast(false)}
                    className="text-slate-400 hover:text-white p-1 rounded"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="font-cinzel font-bold text-amber-300 text-sm mb-1">
                  5 Minutes Remaining!
                </div>
                <p className="text-xs text-amber-100/90 font-sans leading-relaxed">
                  You have less than 5 minutes left for this question! Complete your code logic now. When the timer reaches 00:00, your code will be automatically submitted and evaluated for marks.
                </p>
              </div>
            )}
      </div>
    </>
  );
}
