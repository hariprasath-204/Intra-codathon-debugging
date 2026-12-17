import { NextResponse } from "next/server";
import {
  appStore,
  getAllSubmissionsAsync,
  getAllTestCaseRunsAsync,
  getTeamCopyPasteCount,
  getTeamTabSwitchCount,
  getTeamAsync,
  getAllQuestionsAsync,
} from "@/lib/db-store";
import { Submission, LeaderboardEntry, QuestionTiming } from "@/types";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("teamId");
    const type = searchParams.get("type"); // "testcases" or undefined

    // Dynamically retrieve all questions from Firebase Firestore
    const allQuestions = await getAllQuestionsAsync();
    const publishedQuestions = allQuestions.filter((q) => q.published !== false);
    const activeQuestions = publishedQuestions.length > 0 ? publishedQuestions : allQuestions;

    // Build question map and calculate total test cases dynamically across active event questions in Firebase
    const questionTestsMap = new Map<string, { title: string; hiddenCount: number; totalErrors: number; roundName?: string; difficulty?: string }>();
    const roundTotalTestsMap = new Map<string, number>();
    let totalEventTestCases = 0;

    for (const q of activeQuestions) {
      const hiddenCount = Array.isArray(q.hiddenTestCases) ? q.hiddenTestCases.length : 0;
      const rName = q.roundName || "Round 1";
      questionTestsMap.set(q.id, {
        title: q.title,
        hiddenCount,
        totalErrors: q.totalErrors || 2,
        roundName: rName,
        difficulty: q.difficulty || "Easy",
      });
      roundTotalTestsMap.set(rName, (roundTotalTestsMap.get(rName) || 0) + hiddenCount);
      totalEventTestCases += hiddenCount;
    }

    if (totalEventTestCases === 0) {
      totalEventTestCases = Math.max(1, activeQuestions.length * 3);
    }

    // Retrieve all testcase runs (Run Code + Submissions)
    const allRuns = await getAllTestCaseRunsAsync();
    for (const run of allRuns) {
      if (!run.totalHiddenTests || run.totalHiddenTests === 0) {
        const qInfo = questionTestsMap.get(run.questionId || "");
        if (qInfo && qInfo.hiddenCount > 0) {
          run.totalHiddenTests = qInfo.hiddenCount;
        }
      }
    }

    // Map testcase runs by teamId
    const runsByTeam = new Map<string, Submission[]>();
    for (const r of allRuns) {
      const list = runsByTeam.get(r.teamId) || [];
      list.push(r);
      runsByTeam.set(r.teamId, list);
    }

    // 1. If fetching for Test Case & Code Results menu (Menu 15), return all testcase runs
    if (type === "testcases") {
      if (teamId) {
        const teamRuns = allRuns.filter((s) => s.teamId === teamId);
        return NextResponse.json({
          success: true,
          submission: teamRuns[0] || null,
          submissions: teamRuns,
          totalEventTestCases,
        });
      }
      return NextResponse.json({
        success: true,
        submission: allRuns[0] || null,
        submissions: allRuns,
        totalEventTestCases,
      });
    }

    // 2. Official submissions where code was submitted
    const submissions = await getAllSubmissionsAsync(false);

    for (const sub of submissions) {
      if (!sub.totalHiddenTests || sub.totalHiddenTests === 0) {
        const qInfo = questionTestsMap.get(sub.questionId || "");
        if (qInfo && qInfo.hiddenCount > 0) {
          sub.totalHiddenTests = qInfo.hiddenCount;
        }
      }
    }

    // List of registered teams for quick selection in the admin UI
    const registeredTeams = Array.from(appStore.teams.values()).map((t) => ({
      id: t.id,
      teamName: t.teamName,
      collegeName: t.collegeName,
      examStatus: t.examStatus || "not_started",
      totalFinishTimeFormatted: t.totalFinishTimeFormatted,
    }));

    // If teamId is passed, build comprehensive question-by-question drilldown for this single team
    if (teamId) {
      const team = (await getTeamAsync(teamId)) || appStore.teams.get(teamId);
      const teamSubs = submissions.filter((s) => s.teamId === teamId);
      const teamRuns = runsByTeam.get(teamId) || [];

      // Per-question aggregation for this team
      const questionBreakdown = activeQuestions.map((q) => {
        const qRuns = teamRuns.filter((r) => r.questionId === q.id);
        const qSub = teamSubs.find((s) => s.questionId === q.id);
        const qTiming = team?.questionSolveTimes ? team.questionSolveTimes[q.id] : undefined;

        const hiddenCount = Array.isArray(q.hiddenTestCases) ? q.hiddenTestCases.length : 3;
        const passedCount = qTiming?.passedCount !== undefined
          ? qTiming.passedCount
          : qSub?.passedCount !== undefined
          ? qSub.passedCount
          : qRuns.length > 0
          ? Math.max(...qRuns.map((r) => r.passedCount || 0))
          : 0;

        const errorClearCount = qTiming?.errorClearCount !== undefined
          ? qTiming.errorClearCount
          : qSub?.errorClearCount !== undefined
          ? qSub.errorClearCount
          : qRuns.length > 0
          ? Math.max(...qRuns.map((r) => r.errorClearCount || 0))
          : 0;

        const executionCount = qRuns.length;
        const timeTakenSeconds = qTiming?.timeTakenSeconds || qSub?.questionSolveTimeSeconds || 0;
        const timeTakenFormatted = qTiming?.timeTakenFormatted || qSub?.questionSolveTimeFormatted || (timeTakenSeconds > 0 ? `${Math.floor(timeTakenSeconds / 60)}m ${timeTakenSeconds % 60}s` : "0s");
        const linesChanged = qTiming?.linesChanged !== undefined ? qTiming.linesChanged : (qSub?.linesChanged || 0);

        const isCompleted = (qSub && qSub.allPassed) || (passedCount >= hiddenCount && hiddenCount > 0);
        const isAttempted = executionCount > 0 || (qSub !== undefined);

        return {
          questionId: q.id,
          questionTitle: q.title,
          roundName: q.roundName || "Round 1",
          difficulty: q.difficulty || "Easy",
          totalTests: hiddenCount,
          passedCount,
          totalErrors: q.totalErrors || 2,
          errorClearCount,
          executionCount,
          timeTakenSeconds,
          timeTakenFormatted,
          linesChanged,
          status: isCompleted ? ("completed" as const) : isAttempted ? ("attempted" as const) : ("unattempted" as const),
          latestSubmission: qSub || qRuns[qRuns.length - 1] || null,
        };
      });

      return NextResponse.json({
        success: true,
        team,
        submission: teamSubs[0] || null,
        submissions: teamSubs,
        questionBreakdown,
        totalEventTestCases,
        teams: registeredTeams,
      });
    }

    // Group submissions by team to aggregate tournament data
    const teamSubmissionsMap = new Map<string, Submission[]>();
    for (const sub of submissions) {
      const list = teamSubmissionsMap.get(sub.teamId) || [];
      list.push(sub);
      teamSubmissionsMap.set(sub.teamId, list);
    }

    const allTeamIds = new Set<string>([
      ...Array.from(teamSubmissionsMap.keys()),
      ...Array.from(appStore.teams.keys()),
    ]);

    const leaderboardRaw: (LeaderboardEntry & { effectiveTimeSeconds: number })[] = [];

    for (const tId of allTeamIds) {
      const team = appStore.teams.get(tId);
      const subs = teamSubmissionsMap.get(tId) || [];
      const teamRuns = runsByTeam.get(tId) || [];

      // If team has no submissions, no runs, and hasn't started the exam, skip unstarted teams
      if (subs.length === 0 && teamRuns.length === 0 && (!team || team.examStatus === "not_started")) {
        continue;
      }

      const teamName = team?.teamName || subs[0]?.teamName || `Team ${tId}`;
      const collegeName = team?.collegeName || subs[0]?.collegeName || "Collegiate Arena";
      const language = subs[0]?.language?.toUpperCase() || teamRuns[0]?.language?.toUpperCase() || "JAVA";

      // Group passed submissions by unique questionId
      const uniqueSolvedQuestions = new Map<string, Submission>();
      for (const s of subs) {
        if (!s.allPassed && (s.passedCount || 0) === 0) continue;
        const qKey = s.questionId || s.id;
        const existing = uniqueSolvedQuestions.get(qKey);
        if (!existing || (s.passedCount || 0) > (existing.passedCount || 0) || s.submittedAt > existing.submittedAt) {
          uniqueSolvedQuestions.set(qKey, s);
        }
      }

      const solvedList = Array.from(uniqueSolvedQuestions.values());
      const totalQuestionsCount = activeQuestions.length;

      let totalPassed = 0;
      let totalLOC = 0;
      let totalLinesChanged = 0;
      let totalErrorsCleared = 0;
      let totalErrorsCount = 0;
      let questionsCompleted = 0;

      // Extract individual question solve times and executions
      const questionTimings: QuestionTiming[] = [];
      if (team?.questionSolveTimes && Object.keys(team.questionSolveTimes).length > 0) {
        Object.values(team.questionSolveTimes).forEach((qt) => {
          const qRunsCount = teamRuns.filter((r) => r.questionId === qt.questionId).length;
          const qPassed = typeof qt.passedCount === "number" ? qt.passedCount : (qt.totalTests || 3);
          const qTotalTests = qt.totalTests || 3;
          if (qPassed >= qTotalTests) {
            questionsCompleted++;
          }

          questionTimings.push({
            ...qt,
            executionCount: qRunsCount,
          });
          totalPassed += qPassed;
          totalLinesChanged += qt.linesChanged || 0;
          totalErrorsCleared += qt.errorClearCount !== undefined ? qt.errorClearCount : (qPassed > 0 ? 1 : 0);
          totalErrorsCount += qt.totalErrors || 2;
        });
      } else {
        solvedList.forEach((s) => {
          const qInfo = questionTestsMap.get(s.questionId || s.id);
          const qTotal = qInfo?.hiddenCount || s.totalHiddenTests || 3;
          const pCount = typeof s.passedCount === "number" ? s.passedCount : qTotal;
          const qRunsCount = teamRuns.filter((r) => r.questionId === (s.questionId || s.id)).length;

          if (s.allPassed || pCount >= qTotal) {
            questionsCompleted++;
          }

          totalPassed += pCount;
          totalLinesChanged += s.linesChanged || 0;
          totalErrorsCleared += s.errorClearCount !== undefined ? s.errorClearCount : (s.allPassed ? 2 : pCount > 0 ? 1 : 0);
          totalErrorsCount += s.totalErrors || (qInfo?.totalErrors || 2);

          questionTimings.push({
            questionId: s.questionId || s.id,
            questionTitle: s.questionTitle || qInfo?.title || "Mission Challenge",
            startedAt: s.startTime || s.submittedAt - 60000,
            submittedAt: s.submittedAt,
            timeTakenSeconds: s.questionSolveTimeSeconds || (s.timeTakenMinutes || 1) * 60,
            timeTakenFormatted: s.questionSolveTimeFormatted || s.timeTakenFormatted || "1m",
            passedCount: pCount,
            totalTests: s.totalHiddenTests || qTotal,
            score: s.score || 100,
            linesChanged: s.linesChanged || 0,
            errorClearCount: s.errorClearCount,
            totalErrors: s.totalErrors || qInfo?.totalErrors || 2,
            executionCount: qRunsCount,
          });
        });
      }

      // Compute total lines of code from submissions
      for (const sq of solvedList) {
        totalLOC += sq.linesOfCode || (sq.sourceCode ? sq.sourceCode.split("\n").length : 0);
      }

      if (totalPassed > totalEventTestCases) {
        totalPassed = totalEventTestCases;
      }

      const totalTests = totalEventTestCases;
      const isAllSolved = questionsCompleted >= totalQuestionsCount && totalPassed >= totalEventTestCases;
      const avgScore = isAllSolved ? 100 : Math.round((totalPassed / (totalTests || 1)) * 100);
      const finalPoint = Number((avgScore / 10).toFixed(2));

      // Compute per-round points (/10)
      const roundPassedMap = new Map<string, number>();
      for (const qt of questionTimings) {
        const rName = questionTestsMap.get(qt.questionId)?.roundName || "Round 1";
        roundPassedMap.set(rName, (roundPassedMap.get(rName) || 0) + (qt.passedCount || 0));
      }
      const roundPoints = Array.from(roundTotalTestsMap.entries()).map(([roundName, rTotal]) => {
        const rPassed = Math.min(rTotal, roundPassedMap.get(roundName) || 0);
        const rScore = rTotal > 0 ? Math.round((rPassed / rTotal) * 100) : 0;
        return {
          roundName,
          point: Number((rScore / 10).toFixed(2)),
        };
      });

      // Timing calculations
      const firstSubTime = subs.length > 0 ? Math.min(...subs.map((s) => s.submittedAt)) : Date.now();
      const lastSubTime = subs.length > 0 ? Math.max(...subs.map((s) => s.submittedAt)) : Date.now();
      const startTime = team?.startedAt || (firstSubTime - 1000 * 60 * 45);
      const endTime = team?.finishedAt || lastSubTime;

      const rawElapsedSec = Math.max(1, Math.floor((endTime - startTime) / 1000));
      const totalFinishTimeSeconds = team?.totalFinishTimeSeconds || rawElapsedSec;

      const fMins = Math.floor(totalFinishTimeSeconds / 60);
      const fSecs = totalFinishTimeSeconds % 60;
      const totalFinishTimeFormatted =
        team?.totalFinishTimeFormatted || `${fMins}m ${fSecs.toString().padStart(2, "0")}s`;

      // Proctoring metrics
      const cpCount =
        subs[0]?.copyPasteCount !== undefined
          ? subs[0].copyPasteCount
          : getTeamCopyPasteCount(tId);
      const tsCount =
        subs[0]?.tabSwitchCount !== undefined
          ? subs[0].tabSwitchCount
          : getTeamTabSwitchCount(tId);

      const netScore = avgScore;
      const effectiveTimeSeconds = totalFinishTimeSeconds;
      const isDisqualified = false; // Monitoring-only: never disqualify teams based on tab switch count
      const totalExecutions = teamRuns.length;

      leaderboardRaw.push({
        rank: 0,
        teamId: tId,
        teamName,
        collegeName,
        solved: isAllSolved,
        score: avgScore,
        finalPoint,
        roundPoints,
        netScore,
        questionsCompleted,
        totalQuestions: totalQuestionsCount,
        testCasesPassed: totalPassed,
        totalTestCases: totalTests,
        linesOfCode: totalLOC,
        linesChanged: totalLinesChanged,
        errorsCleared: totalErrorsCleared,
        totalErrors: totalErrorsCount || (activeQuestions.length * 2),
        totalExecutions,
        startTime,
        endTime,
        timeTakenMinutes: Math.max(1, Math.floor(effectiveTimeSeconds / 60)),
        timeTakenFormatted: totalFinishTimeFormatted,
        totalFinishTimeSeconds,
        totalFinishTimeFormatted,
        questionTimings,
        copyPasteCount: cpCount,
        tabSwitchCount: tsCount,
        submittedAt: lastSubTime,
        language,
        isDisqualified,
        effectiveTimeSeconds,
      });
    }

    // Deterministic 6-Tier Ranking Hierarchy strictly adhering to requirements:
    // 1st Priority: No. of questions completed (descending)
    // 2nd Priority: No. of testcases passed (descending)
    // 3rd Priority: No. of error clear count (descending)
    // 4th Priority: Time taken per question & total time taken (ascending - lower is better)
    // 5th Priority: Lines changed / added (ascending - fewer lines changed ranks first)
    // 6th Priority: Total number of execution count per team (ascending - fewer runs ranks first)
    // 7th Priority: Overall lines of code brevity (ascending)
    leaderboardRaw.sort((a, b) => {
      // Disqualified teams always rank at the bottom
      if (a.isDisqualified !== b.isDisqualified) {
        return a.isDisqualified ? 1 : -1;
      }

      // Priority 1: Questions Completed
      const qCompA = a.questionsCompleted || 0;
      const qCompB = b.questionsCompleted || 0;
      if (qCompA !== qCompB) {
        return qCompB - qCompA;
      }

      // Priority 2: Test Cases Passed
      if (a.testCasesPassed !== b.testCasesPassed) {
        return b.testCasesPassed - a.testCasesPassed;
      }

      // Priority 3: Error Clear Count (3rd Priority)
      const errorsA = a.errorsCleared || 0;
      const errorsB = b.errorsCleared || 0;
      if (errorsA !== errorsB) {
        return errorsB - errorsA;
      }

      // Priority 4: Total Time Taken / Finish Time (faster is better)
      const timeA = a.totalFinishTimeSeconds || 0;
      const timeB = b.totalFinishTimeSeconds || 0;
      if (timeA !== timeB) {
        return timeA - timeB;
      }

      // Priority 5: Lines Changed / Added (fewer lines changed ranks first)
      const linesA = a.linesChanged !== undefined ? a.linesChanged : 99999;
      const linesB = b.linesChanged !== undefined ? b.linesChanged : 99999;
      if (linesA !== linesB) {
        return linesA - linesB;
      }

      // Priority 6: Total Execution Count per Team (fewer runs ranks first)
      const execA = a.totalExecutions || 0;
      const execB = b.totalExecutions || 0;
      if (execA !== execB) {
        return execA - execB;
      }

      // Tie-breaker 7: Lines of Code brevity
      return (a.linesOfCode || 0) - (b.linesOfCode || 0);
    });

    const leaderboard: LeaderboardEntry[] = leaderboardRaw.map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));

    return NextResponse.json({
      success: true,
      submissions,
      leaderboard,
      questions: activeQuestions.map((q, idx) => ({
        id: q.id,
        title: q.title,
        label: `Q${idx + 1}`,
      })),
      totalEventTestCases,
      teams: registeredTeams,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to load submissions." },
      { status: 500 }
    );
  }
}
