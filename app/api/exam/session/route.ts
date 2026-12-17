import { NextResponse } from "next/server";
import {
  getTeamAsync,
  saveTeamAsync,
  getPublishedQuestionsAsync,
  getAllRoundsAsync,
  getQuestionForParticipant,
  getCodeDraft,
  getMasterConfigAsync,
  appStore,
} from "@/lib/db-store";
import { validateSessionAsync } from "@/lib/session-lock";
import { generateTrackingId } from "@/lib/utils";
import { siteConfig } from "@/config/site";

export async function POST(req: Request) {
  try {
    const config = await getMasterConfigAsync();

    // 1. Check feature toggle
    if (!config.features.examination) {
      return NextResponse.json(
        { success: false, error: "The examination hall is currently closed by event administration." },
        { status: 403 }
      );
    }

    // 2. Check Event Lifecycle Status Gating
    const eventStatus = config.event.status;
    if (eventStatus === "ended") {
      return NextResponse.json(
        {
          success: false,
          code: "EVENT_ENDED",
          error: "The competition has officially concluded by event administration.",
        },
        { status: 403 }
      );
    }

    if (eventStatus !== "live" && eventStatus !== "paused") {
      return NextResponse.json(
        {
          success: false,
          code: "EVENT_NOT_STARTED",
          error: "The competition has not started yet. Please wait for the event administrator to start.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { teamId, token, activeQuestionId: requestedQId } = body;

    if (!teamId || !token) {
      return NextResponse.json(
        { success: false, error: "Authentication credentials required." },
        { status: 401 }
      );
    }

    const sessionCheck = await validateSessionAsync(teamId, token);
    if (!sessionCheck.allowed) {
      return NextResponse.json(
        { success: false, code: "ALREADY_LOGGED_IN", error: sessionCheck.message },
        { status: 409 }
      );
    }

    const team = await getTeamAsync(teamId);
    if (!team) {
      return NextResponse.json(
        { success: false, error: "Team not found." },
        { status: 404 }
      );
    }

    const now = Date.now();
    const durationMinutes = Number(
      config.timerSettings?.totalEventMinutes ||
      config.event?.durationMinutes ||
      config.examination?.durationMinutes ||
      0
    );
    const DURATION_MS = durationMinutes * 60 * 1000;

    // Synchronized Global Event Timer Calculation (never reset existing team deadline on refresh)
    let deadlineAt = 0;
    if (config.event.examEndAt) {
      deadlineAt = new Date(config.event.examEndAt).getTime();
    } else if (config.event.eventStartAt) {
      deadlineAt = new Date(config.event.eventStartAt).getTime() + DURATION_MS;
    } else if (team.deadlineAt && team.deadlineAt > 0) {
      deadlineAt = team.deadlineAt;
    } else {
      deadlineAt = now + DURATION_MS;
    }

    const remainingMs = Math.max(0, deadlineAt - now);
    const isExpired = remainingMs <= 0;

    if (isExpired) {
      if (team.examStatus !== "completed" && team.examStatus !== "submitted") {
        team.examStatus = "timed_out";
        team.deadlineAt = deadlineAt;
        await saveTeamAsync(team);
      }

      return NextResponse.json(
        {
          success: false,
          code: "EVENT_TIMEOUT",
          error: "The examination time has concluded.",
          remainingMs: 0,
        },
        { status: 403 }
      );
    }

    // Update team examination record with synchronized timer (preserve original startedAt on refresh)
    if (team.examStatus !== "completed" && team.examStatus !== "submitted") {
      if (!team.startedAt || team.startedAt <= 0) {
        team.startedAt = config.event.examStartAt
          ? new Date(config.event.examStartAt).getTime()
          : (config.event.eventStartAt ? new Date(config.event.eventStartAt).getTime() : now);
      }
      team.deadlineAt = deadlineAt;
      team.examStatus = "in_progress";
      await saveTeamAsync(team);
    }

    const publishedQuestions = await getPublishedQuestionsAsync();
    const safeQuestions = publishedQuestions.map(getQuestionForParticipant);
    const allRounds = await getAllRoundsAsync();

    // Determine active question (skip already-completed questions so refresh stays on the current uncompleted question)
    const completedIds = Array.isArray(team.completedQuestionIds) ? team.completedQuestionIds : [];
    const activeQuestion =
      (requestedQId && safeQuestions.find((q) => q.id === requestedQId)) ||
      (team.activeQuestionId &&
        !completedIds.includes(team.activeQuestionId) &&
        safeQuestions.find((q) => q.id === team.activeQuestionId)) ||
      safeQuestions.find((q) => !completedIds.includes(q.id)) ||
      safeQuestions[0];

    // Authoritative Server-side Question Start Time & Progress Tracking
    let teamUpdated = false;
    if (activeQuestion) {
      if (team.activeQuestionId !== activeQuestion.id) {
        team.activeQuestionId = activeQuestion.id;
        team.activeQuestionStartedAt = now;
        teamUpdated = true;
      } else if (!team.activeQuestionStartedAt || team.activeQuestionStartedAt <= 0) {
        team.activeQuestionStartedAt = now;
        teamUpdated = true;
      }
    }
    if (teamUpdated) {
      await saveTeamAsync(team);
    }

    const existingDraft = getCodeDraft(teamId, activeQuestion?.id || undefined);

    // Dynamic tracking ID based on admin watermark settings
    const leader = team.members.find((m) => m.isLeader) || team.members[0];
    const trackingId = generateTrackingId(team.id, leader?.registerNumber || "CANDIDATE", token);

    const timerSettings = config.timerSettings || {
      totalEventMinutes: durationMinutes,
      perQuestionMinutes: 0,
      enablePerQuestionTimer: true,
      strictRoundLocking: true,
      strictQuestionLocking: true,
      autoSubmitOnQuestionExpiry: true,
    };

    const perQuestionMinutes = Number(timerSettings.perQuestionMinutes || 0);
    let questionRemainingSeconds = 0;
    if (perQuestionMinutes > 0 && team.activeQuestionStartedAt) {
      const elapsedSeconds = Math.max(0, Math.floor((now - team.activeQuestionStartedAt) / 1000));
      questionRemainingSeconds = Math.max(0, perQuestionMinutes * 60 - elapsedSeconds);
    }

    return NextResponse.json({
      success: true,
      serverTime: now,
      serverNow: now,
      team,
      exam: {
        serverTime: now,
        serverNow: now,
        teamId: team.id,
        teamName: team.teamName,
        collegeName: team.collegeName,
        status: team.examStatus,
        startedAt: team.startedAt,
        deadlineAt,
        remainingMs,
        remainingSeconds: Math.floor(remainingMs / 1000),
        isExpired,
        trackingId,
        question: activeQuestion,
        questions: safeQuestions,
        rounds: allRounds,
        activeQuestionId: team.activeQuestionId || null,
        activeQuestionStartedAt: team.activeQuestionStartedAt || now,
        activeQuestionDeadlineAt: 0,
        questionRemainingSeconds,
        completedQuestionIds: team.completedQuestionIds || [],
        timerSettings,
        perQuestionMinutes,
        latestDraft: existingDraft || {
          questionId: activeQuestion?.id,
          language: (config.features?.javaCompiler !== false ? "java" : (config.features?.cppCompiler !== false ? "cpp" : "java")),
          sourceCode:
            (config.features?.javaCompiler !== false
              ? (activeQuestion?.starterCode?.java || siteConfig.starterCode.java)
              : (activeQuestion?.starterCode?.cpp || siteConfig.starterCode.cpp)),
          version: 1,
        },
        durationMinutes,
        features: config.features,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to retrieve examination session." },
      { status: 500 }
    );
  }
}
