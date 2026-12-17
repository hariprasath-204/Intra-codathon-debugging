"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Trophy,
  Medal,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Code2,
  Award,
  ChevronDown,
  ChevronUp,
  Bug,
  Cpu,
  Layers,
  ArrowUpDown,
  Search,
} from "lucide-react";
import { LeaderboardEntry } from "@/types";

export default function AdminLeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [questionsMeta, setQuestionsMeta] = useState<{ id: string; title: string; label: string }[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [expandedTimings, setExpandedTimings] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState<string>("");

  const fetchLeaderboard = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/submissions");
      const json = await res.json();
      if (json.success) {
        setLeaderboard(json.leaderboard || []);
        setQuestionsMeta(Array.isArray(json.questions) ? json.questions : []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const toggleExpand = (teamId: string) => {
    setExpandedTimings((prev) => ({
      ...prev,
      [teamId]: !prev[teamId],
    }));
  };

  const exportCSV = () => {
    if (leaderboard.length === 0) return;

    const headers = [
      "Rank",
      "Team ID",
      "Team Name",
      "College Name",
      "Final Point (/10)",
      "Questions Completed (1st Priority)",
      "Total Questions",
      "Test Cases Passed (2nd Priority)",
      "Total Test Cases",
      "Errors Cleared (3rd Priority)",
      "Total Errors",
      "Total Finish Time (4th Priority)",
      "Lines Changed / Added (5th Priority)",
      "Total Executions (6th Priority)",
      "Question Solve Times",
      "Tab Switches",
      "Copy Pastes",
      "Lines of Code (LOC)",
      "Language",
    ];

    const rows = leaderboard.map((entry) => {
      const qTimingsStr = (entry.questionTimings || [])
        .map((qt, idx) => `Q${idx + 1}: ${qt.timeTakenFormatted} (${qt.executionCount || 0} runs)`)
        .join("; ");

      return [
        entry.rank,
        `"${entry.teamId}"`,
        `"${entry.teamName.replace(/"/g, '""')}"`,
        `"${entry.collegeName.replace(/"/g, '""')}"`,
        (entry.finalPoint ?? entry.score / 10).toFixed(2),
        entry.questionsCompleted || 0,
        entry.totalQuestions || 9,
        entry.testCasesPassed,
        entry.totalTestCases,
        entry.errorsCleared !== undefined ? entry.errorsCleared : 0,
        entry.totalErrors || 18,
        `"${entry.totalFinishTimeFormatted || entry.timeTakenFormatted}"`,
        entry.linesChanged !== undefined ? entry.linesChanged : 0,
        entry.totalExecutions || 0,
        `"${qTimingsStr}"`,
        entry.tabSwitchCount,
        entry.copyPasteCount,
        entry.linesOfCode,
        entry.language,
      ].join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `intracodathon_2k26_leaderboard_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const createPdfHelpers = (pageW: number, pageH: number, margin: number) => {
    const pages: string[] = [];
    let ops: string[] = [];
    let y = pageH - margin;

    const esc = (str: string) =>
      String(str)
        .replace(/\\/g, "\\\\")
        .replace(/\(/g, "\\(")
        .replace(/\)/g, "\\)")
        .replace(/[^\x20-\x7E]/g, "-");

    const rect = (
      x: number,
      topY: number,
      w: number,
      h: number,
      fill: [number, number, number] | null,
      stroke: [number, number, number] | null,
      lw = 0.6
    ) => {
      ops.push("q");
      ops.push(`${lw} w`);
      if (fill) ops.push(`${(fill[0] / 255).toFixed(3)} ${(fill[1] / 255).toFixed(3)} ${(fill[2] / 255).toFixed(3)} rg`);
      if (stroke) ops.push(`${(stroke[0] / 255).toFixed(3)} ${(stroke[1] / 255).toFixed(3)} ${(stroke[2] / 255).toFixed(3)} RG`);
      ops.push(`${x.toFixed(2)} ${(topY - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
      ops.push(fill && stroke ? "B" : fill ? "f" : "S");
      ops.push("Q");
    };

    const drawText = (
      str: string,
      x: number,
      baseY: number,
      font: "F1" | "F2",
      size: number,
      color: [number, number, number]
    ) => {
      ops.push("BT");
      ops.push(`${(color[0] / 255).toFixed(3)} ${(color[1] / 255).toFixed(3)} ${(color[2] / 255).toFixed(3)} rg`);
      ops.push(`/${font} ${size} Tf`);
      ops.push(`1 0 0 1 ${x.toFixed(2)} ${baseY.toFixed(2)} Tm`);
      ops.push(`(${esc(str)}) Tj`);
      ops.push("ET");
    };

    const flushPage = () => {
      pages.push(ops.join("\n"));
      ops = [];
      y = pageH - margin;
    };

    const download = (filename: string) => {
      if (ops.length > 0) pages.push(ops.join("\n"));

      const objects: string[] = [];
      const addObj = (body: string) => {
        objects.push(body);
        return objects.length;
      };
      const f1 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
      const f2 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
      const pagesObjPlaceholder = addObj("");
      const pageIds: number[] = [];

      for (const content of pages) {
        const contentId = addObj(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
        const pageId = addObj(
          `<< /Type /Page /Parent ${pagesObjPlaceholder} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${contentId} 0 R >>`
        );
        pageIds.push(pageId);
      }

      objects[pagesObjPlaceholder - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
      const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesObjPlaceholder} 0 R >>`);

      let pdf = "%PDF-1.4\n";
      const offsets: number[] = [0];
      for (let i = 0; i < objects.length; i++) {
        offsets.push(pdf.length);
        pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
      }
      const xrefStart = pdf.length;
      pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
      for (let i = 1; i <= objects.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
      }
      pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

      const blob = new Blob([pdf], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    };

    return {
      rect,
      drawText,
      flushPage,
      download,
      getY: () => y,
      setY: (nextY: number) => {
        y = nextY;
      },
    };
  };

  const exportPDF = () => {
    if (leaderboard.length === 0) return;

    const roundNames =
      leaderboard[0]?.roundPoints && leaderboard[0].roundPoints.length > 0
        ? leaderboard[0].roundPoints.map((rp) => rp.roundName)
        : ["Round 1"];

    const PAGE_W = 595.28;
    const PAGE_H = 841.89;
    const MARGIN = 40;
    const CONTENT_W = PAGE_W - MARGIN * 2;
    const doc = createPdfHelpers(PAGE_W, PAGE_H, MARGIN);

    const teamColW = 130;
    const finalColW = 120;
    const roundColW = (CONTENT_W - teamColW - finalColW) / roundNames.length;
    const colWidths = [teamColW, ...roundNames.map(() => roundColW), finalColW];
    const headers = ["Team ID", ...roundNames.map((r) => `${r} (/10)`), "Final Score (/10)"];
    const rowH = 22;

    const drawHeader = () => {
      let y = doc.getY();
      doc.rect(MARGIN, y, CONTENT_W, 54, [12, 14, 21], [197, 160, 89], 1.4);
      doc.drawText("ONE DAY INTRACODATHON 2k26", MARGIN + 14, y - 20, "F2", 9, [231, 202, 122]);
      doc.drawText("Official Leaderboard Scores", MARGIN + 14, y - 40, "F2", 15, [255, 215, 0]);
      y -= 68;

      let x = MARGIN;
      headers.forEach((h, i) => {
        doc.rect(x, y, colWidths[i], rowH, [15, 23, 42], [51, 65, 85], 0.6);
        doc.drawText(h, x + 8, y - 15, "F2", 9, [255, 215, 0]);
        x += colWidths[i];
      });
      doc.setY(y - rowH);
    };

    drawHeader();

    leaderboard.forEach((entry, idx) => {
      if (doc.getY() - rowH < MARGIN + 16) {
        doc.flushPage();
        drawHeader();
      }

      const y = doc.getY();
      const bg: [number, number, number] = idx % 2 === 1 ? [248, 250, 252] : [255, 255, 255];
      const roundVals = roundNames.map((rName) => {
        const found = entry.roundPoints?.find((rp) => rp.roundName === rName);
        return found ? found.point.toFixed(2) : "0.00";
      });
      const finalVal = `${(entry.finalPoint ?? entry.score / 10).toFixed(2)} / 10`;
      const rowCells = [entry.teamId, ...roundVals, finalVal];

      let x = MARGIN;
      rowCells.forEach((val, cIdx) => {
        const isFinal = cIdx === rowCells.length - 1;
        doc.rect(x, y, colWidths[cIdx], rowH, isFinal ? [254, 243, 199] : bg, [203, 213, 225], 0.5);
        doc.drawText(
          val,
          x + 8,
          y - 15,
          cIdx === 0 || isFinal ? "F2" : "F1",
          9,
          isFinal ? [146, 64, 14] : [30, 41, 59]
        );
        x += colWidths[cIdx];
      });
      doc.setY(y - rowH);
    });

    doc.download(`intracodathon_2k26_leaderboard_${Date.now()}.pdf`);
  };

  const exportTeamMatrixPDF = () => {
    if (leaderboard.length === 0) return;

    const sortedTeams = [...leaderboard].sort((a, b) =>
      a.teamId.localeCompare(b.teamId, undefined, { numeric: true, sensitivity: "base" })
    );

    const maxTimingsLen = sortedTeams.reduce(
      (max, entry) => Math.max(max, entry.questionTimings?.length || 0),
      0
    );
    const questionCount =
      questionsMeta.length > 0
        ? questionsMeta.length
        : Math.max(1, sortedTeams[0]?.totalQuestions || maxTimingsLen || 1);

    const questionLabels =
      questionsMeta.length > 0
        ? questionsMeta.map((q) => q.label)
        : Array.from({ length: questionCount }, (_, i) => `Q${i + 1}`);

    // Landscape A4 so Team ID, Q1..Qn times, Testcases, Bug Clear, and Total Score fit cleanly
    const PAGE_W = 841.89;
    const PAGE_H = 595.28;
    const MARGIN = 28;
    const CONTENT_W = PAGE_W - MARGIN * 2;
    const doc = createPdfHelpers(PAGE_W, PAGE_H, MARGIN);

    const teamColW = 78;
    const tcColW = 68;
    const bugColW = 68;
    const scoreColW = 74;
    const qColW = Math.max(
      36,
      (CONTENT_W - teamColW - tcColW - bugColW - scoreColW) / questionCount
    );
    const colWidths = [
      teamColW,
      ...questionLabels.map(() => qColW),
      tcColW,
      bugColW,
      scoreColW,
    ];
    const headers = [
      "Team ID",
      ...questionLabels.map((l) => `${l} Time`),
      "TC Passed",
      "Bug Cleared",
      "Total Score",
    ];
    const rowH = 20;
    const fontSize = questionCount > 10 ? 7 : 8;

    const drawHeader = () => {
      let y = doc.getY();
      doc.rect(MARGIN, y, CONTENT_W, 48, [12, 14, 21], [197, 160, 89], 1.4);
      doc.drawText("ONE DAY INTRACODATHON 2k26", MARGIN + 12, y - 17, "F2", 9, [231, 202, 122]);
      doc.drawText("Team-Wise Question Time & Score Report (Sorted by Team ID)", MARGIN + 12, y - 35, "F2", 13, [255, 215, 0]);
      y -= 58;

      let x = MARGIN;
      headers.forEach((h, i) => {
        doc.rect(x, y, colWidths[i], rowH, [15, 23, 42], [51, 65, 85], 0.6);
        doc.drawText(h, x + 4, y - 13, "F2", fontSize, [255, 215, 0]);
        x += colWidths[i];
      });
      doc.setY(y - rowH);
    };

    drawHeader();

    sortedTeams.forEach((entry, idx) => {
      if (doc.getY() - rowH < MARGIN + 14) {
        doc.flushPage();
        drawHeader();
      }

      const y = doc.getY();
      const bg: [number, number, number] = idx % 2 === 1 ? [248, 250, 252] : [255, 255, 255];

      const qTimes = Array.from({ length: questionCount }, (_, qIdx) => {
        const meta = questionsMeta[qIdx];
        const qt = meta
          ? entry.questionTimings?.find((t) => t.questionId === meta.id)
          : entry.questionTimings?.[qIdx];
        return qt?.timeTakenFormatted || "-";
      });

      const tcVal = `${entry.testCasesPassed || 0} / ${entry.totalTestCases || 0}`;
      const bugVal = `${entry.errorsCleared ?? 0} / ${entry.totalErrors ?? 0}`;
      const scoreVal = `${(entry.finalPoint ?? entry.score / 10).toFixed(2)} / 10`;
      const rowCells = [entry.teamId, ...qTimes, tcVal, bugVal, scoreVal];

      let x = MARGIN;
      rowCells.forEach((val, cIdx) => {
        const isFinal = cIdx === rowCells.length - 1;
        doc.rect(x, y, colWidths[cIdx], rowH, isFinal ? [254, 243, 199] : bg, [203, 213, 225], 0.5);
        doc.drawText(
          val,
          x + 4,
          y - 13,
          cIdx === 0 || isFinal ? "F2" : "F1",
          fontSize,
          isFinal ? [146, 64, 14] : [30, 41, 59]
        );
        x += colWidths[cIdx];
      });
      doc.setY(y - rowH);
    });

    doc.download(`intracodathon_2k26_team_matrix_${Date.now()}.pdf`);
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-cinzel font-extrabold flex items-center justify-center text-xs shadow-lg shadow-amber-400/40 border border-amber-300">
          🥇 1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-r from-slate-200 via-slate-300 to-slate-400 text-slate-950 font-cinzel font-extrabold flex items-center justify-center text-xs shadow-lg border border-slate-100">
          🥈 2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-r from-amber-700 via-amber-800 to-amber-900 text-amber-100 font-cinzel font-extrabold flex items-center justify-center text-xs shadow-lg border border-amber-600">
          🥉 3
        </span>
      );
    }
    return (
      <span className="w-7 h-7 rounded-full bg-[#131722] text-[#ffd700] font-mono font-bold flex items-center justify-center text-xs border border-[#c5a059]/40">
        {rank}
      </span>
    );
  };

  const filteredLeaderboard = leaderboard.filter(
    (e) =>
      e.teamName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.teamId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.collegeName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const top1 = leaderboard[0];
  const top2 = leaderboard[1];
  const top3 = leaderboard[2];

  return (
    <div className="space-y-8 max-w-7xl mx-auto text-slate-200 pb-12">
      {/* Top Banner & Actions */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="ww-category-badge flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-[#ffd700]" />
            <span>STAFF-ONLY CONFIDENTIAL CHAMPIONSHIP STANDINGS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#ffd700]">
            Official Debugging Tournament Leaderboard
          </h1>
          <p className="text-xs text-slate-400 font-sans mt-1">
            Strict Priority Hierarchy: <strong className="text-amber-300">1. Missions Completed</strong> &bull; <strong className="text-amber-300">2. Test Cases Passed</strong> &bull; <strong className="text-emerald-400">3. Errors Cleared</strong> &bull; <strong className="text-amber-300">4. Time Taken</strong> &bull; <strong className="text-cyan-300">5. Fewer Lines Added (Δ)</strong> &bull; <strong className="text-indigo-300">6. Fewer Executions</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCSV}
            disabled={leaderboard.length === 0}
            className="btn-ww-secondary !py-2 !px-3.5 text-xs flex items-center gap-1.5 disabled:opacity-50"
            title="Download verified official rankings as CSV"
          >
            <Download className="w-3.5 h-3.5 text-[#ffd700]" />
            <span>EXPORT CSV</span>
          </button>

          <button
            onClick={exportPDF}
            disabled={leaderboard.length === 0}
            className="btn-ww-secondary !py-2 !px-3.5 text-xs flex items-center gap-1.5 disabled:opacity-50"
            title="Download Team ID, Rounds Point, and Final Score (/10) as PDF"
          >
            <Download className="w-3.5 h-3.5 text-[#ffd700]" />
            <span>EXPORT PDF</span>
          </button>

          <button
            onClick={exportTeamMatrixPDF}
            disabled={leaderboard.length === 0}
            className="btn-ww-secondary !py-2 !px-3.5 text-xs flex items-center gap-1.5 disabled:opacity-50"
            title="Download Team ID sorted PDF with Q1-Qn time taken, testcases passed, bug clear count & total score"
          >
            <Download className="w-3.5 h-3.5 text-[#ffd700]" />
            <span>EXPORT TEAM PDF</span>
          </button>

          <Link
            href="/admin/submissions"
            className="btn-ww-secondary !py-2 !px-3.5 text-xs flex items-center gap-1.5"
          >
            <Code2 className="w-3.5 h-3.5 text-[#ffd700]" />
            <span>INSPECT SUBMISSIONS</span>
          </Link>

          <button
            onClick={fetchLeaderboard}
            className="btn-ww-primary !py-2 !px-3.5 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>REFRESH RANKINGS</span>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* PRIORITY HIERARCHY PILL BANNER */}
      {/* ------------------------------------------------------------- */}
      <div className="p-3.5 rounded-xl bg-navy-950/70 border border-[#c5a059]/30 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#ffd700]" />
          <span className="font-cinzel font-bold text-[#ffd700]">Ranking Logic Sequence:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold">
            1º Questions Solved
          </span>
          <span className="text-slate-600">→</span>
          <span className="px-2 py-0.5 rounded bg-blue-500/15 border border-blue-500/40 text-blue-300 font-bold">
            2º Tests Passed
          </span>
          <span className="text-slate-600">→</span>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 font-extrabold shadow-sm shadow-emerald-500/20">
            ★ 3º Errors Cleared
          </span>
          <span className="text-slate-600">→</span>
          <span className="px-2 py-0.5 rounded bg-yellow-500/15 border border-yellow-500/40 text-yellow-300 font-bold">
            4º Time Taken (Low)
          </span>
          <span className="text-slate-600">→</span>
          <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-bold">
            5º Lines Changed (Low Δ)
          </span>
          <span className="text-slate-600">→</span>
          <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/40 text-purple-300 font-bold">
            6º Executions Count (Low)
          </span>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TOP 3 WINNER PODIUM */}
      {/* ------------------------------------------------------------- */}
      {leaderboard.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {/* Rank 1: Grand Champion */}
          <div className="order-1 md:order-2 p-6 rounded-2xl bg-gradient-to-b from-[#241c08] via-[#14120a] to-[#0c0e15] border-2 border-[#ffd700] shadow-[0_10px_35px_rgba(255,215,0,0.35)] relative overflow-hidden transform md:-translate-y-2">
            <div className="absolute -top-6 -right-6 w-24 h-24 bg-[#ffd700]/15 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-center justify-between pb-3 border-b border-[#ffd700]/30">
              <span className="px-3 py-1 rounded-full bg-[#ffd700]/20 border border-[#ffd700]/50 text-[#ffd700] font-cinzel text-xs font-extrabold flex items-center gap-1.5 shadow-sm">
                <Trophy className="w-3.5 h-3.5 text-[#ffd700]" />
                GRAND CHAMPION (1ST)
              </span>
              <span className="text-xs font-mono font-bold text-[#ffd700] px-2 py-0.5 rounded bg-[#ffd700]/10 border border-[#ffd700]/30">
                {top1.teamId}
              </span>
            </div>

            <div className="mt-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-cinzel font-extrabold text-white truncate">
                  {top1.teamName}
                </h3>
                <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#ffd700]/20 border border-[#ffd700]/60 text-[#ffd700] font-mono text-xs font-extrabold">
                  {(top1.finalPoint ?? top1.score / 10).toFixed(2)} / 10
                </span>
              </div>
              <p className="text-xs text-slate-300 font-sans truncate">{top1.collegeName}</p>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-[#ffd700]/20 text-xs font-mono">
              <div className="p-2 rounded bg-[#0c0e15] border border-[#c5a059]/30 text-center">
                <span className="text-[10px] text-slate-400 font-sans block">Solved</span>
                <span className="text-[#ffd700] font-bold text-sm">
                  {top1.questionsCompleted || 0} / {top1.totalQuestions || 9}
                </span>
                <span className="text-[9px] text-amber-400 block font-bold">1st Priority</span>
              </div>
              <div className="p-2 rounded bg-[#0c0e15] border border-[#c5a059]/30 text-center">
                <span className="text-[10px] text-slate-400 font-sans block">Tests</span>
                <span className="text-blue-300 font-bold text-sm">
                  {top1.testCasesPassed} / {top1.totalTestCases}
                </span>
                <span className="text-[9px] text-blue-400 block font-bold">2nd Priority</span>
              </div>
              <div className="p-2 rounded bg-[#0c0e15] border border-emerald-500/40 text-center bg-emerald-950/20">
                <span className="text-[10px] text-emerald-300 font-sans block font-bold">Errors</span>
                <span className="text-emerald-400 font-extrabold text-sm">
                  {top1.errorsCleared || 0} Bugs
                </span>
                <span className="text-[9px] text-emerald-400 block font-bold">3rd Priority</span>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-slate-400 pt-2 border-t border-[#ffd700]/15">
              <span>Time: <strong className="text-[#ffd700]">{top1.totalFinishTimeFormatted || top1.timeTakenFormatted}</strong></span>
              <span>Lines: <strong className="text-cyan-300">{top1.linesChanged || 0} Δ</strong></span>
              <span>Runs: <strong className="text-purple-300">{top1.totalExecutions || 0}</strong></span>
            </div>
          </div>

          {/* Rank 2: 1st Runner Up */}
          <div className="order-2 md:order-1 p-5 rounded-2xl bg-gradient-to-b from-[#181d26] via-[#10131a] to-[#0c0e15] border border-slate-400/50 shadow-xl relative overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-500/30">
              <span className="px-2.5 py-1 rounded-full bg-slate-300/15 border border-slate-400/40 text-slate-200 font-cinzel text-xs font-bold flex items-center gap-1.5">
                <Medal className="w-3.5 h-3.5 text-slate-300" />
                1ST RUNNER-UP (2ND)
              </span>
              <span className="text-xs font-mono font-bold text-slate-300 px-2 py-0.5 rounded bg-slate-400/10 border border-slate-400/30">
                {top2 ? top2.teamId : "PENDING"}
              </span>
            </div>

            {top2 ? (
              <>
                <div className="mt-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-cinzel font-bold text-white truncate">
                      {top2.teamName}
                    </h3>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#ffd700]/15 border border-[#c5a059]/50 text-[#ffd700] font-mono text-xs font-bold">
                      {(top2.finalPoint ?? top2.score / 10).toFixed(2)} / 10
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-sans truncate">{top2.collegeName}</p>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-slate-700/50 text-xs font-mono">
                  <div className="p-2 rounded bg-[#0c0e15] border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 font-sans block">Solved</span>
                    <span className="text-slate-200 font-bold text-sm">
                      {top2.questionsCompleted || 0} / {top2.totalQuestions || 9}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-[#0c0e15] border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 font-sans block">Tests</span>
                    <span className="text-blue-300 font-bold text-sm">
                      {top2.testCasesPassed} / {top2.totalTestCases}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-[#0c0e15] border border-emerald-500/30 text-center">
                    <span className="text-[10px] text-emerald-300 font-sans block">Errors</span>
                    <span className="text-emerald-400 font-bold text-sm">
                      {top2.errorsCleared || 0} Bugs
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-slate-400 pt-2 border-t border-slate-800">
                  <span>Time: <strong className="text-slate-200">{top2.totalFinishTimeFormatted || top2.timeTakenFormatted}</strong></span>
                  <span>Lines: <strong className="text-cyan-300">{top2.linesChanged || 0} Δ</strong></span>
                  <span>Runs: <strong className="text-purple-300">{top2.totalExecutions || 0}</strong></span>
                </div>
              </>
            ) : (
              <p className="mt-8 text-center text-xs text-slate-500 font-cinzel">Awaiting runner-up</p>
            )}
          </div>

          {/* Rank 3: 2nd Runner Up */}
          <div className="order-3 p-5 rounded-2xl bg-gradient-to-b from-[#1e1510] via-[#120e0a] to-[#0c0e15] border border-amber-700/50 shadow-xl relative overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-amber-800/30">
              <span className="px-2.5 py-1 rounded-full bg-amber-700/20 border border-amber-600/40 text-amber-200 font-cinzel text-xs font-bold flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                2ND RUNNER-UP (3RD)
              </span>
              <span className="text-xs font-mono font-bold text-amber-300 px-2 py-0.5 rounded bg-amber-700/10 border border-amber-700/30">
                {top3 ? top3.teamId : "PENDING"}
              </span>
            </div>

            {top3 ? (
              <>
                <div className="mt-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-cinzel font-bold text-white truncate">
                      {top3.teamName}
                    </h3>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#ffd700]/15 border border-[#c5a059]/50 text-[#ffd700] font-mono text-xs font-bold">
                      {(top3.finalPoint ?? top3.score / 10).toFixed(2)} / 10
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-sans truncate">{top3.collegeName}</p>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-amber-900/50 text-xs font-mono">
                  <div className="p-2 rounded bg-[#0c0e15] border border-amber-950 text-center">
                    <span className="text-[10px] text-slate-400 font-sans block">Solved</span>
                    <span className="text-amber-200 font-bold text-sm">
                      {top3.questionsCompleted || 0} / {top3.totalQuestions || 9}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-[#0c0e15] border border-amber-950 text-center">
                    <span className="text-[10px] text-slate-400 font-sans block">Tests</span>
                    <span className="text-blue-300 font-bold text-sm">
                      {top3.testCasesPassed} / {top3.totalTestCases}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-[#0c0e15] border border-emerald-500/30 text-center">
                    <span className="text-[10px] text-emerald-300 font-sans block">Errors</span>
                    <span className="text-emerald-400 font-bold text-sm">
                      {top3.errorsCleared || 0} Bugs
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-slate-400 pt-2 border-t border-amber-900/30">
                  <span>Time: <strong className="text-amber-200">{top3.totalFinishTimeFormatted || top3.timeTakenFormatted}</strong></span>
                  <span>Lines: <strong className="text-cyan-300">{top3.linesChanged || 0} Δ</strong></span>
                  <span>Runs: <strong className="text-purple-300">{top3.totalExecutions || 0}</strong></span>
                </div>
              </>
            ) : (
              <p className="mt-8 text-center text-xs text-slate-500 font-cinzel">Awaiting runner-up</p>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SEARCH AND FILTER BAR */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search squad, ID or college..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-[#c5a059]"
          />
        </div>
        <div className="text-xs text-slate-400 font-mono">
          Showing <strong className="text-[#ffd700]">{filteredLeaderboard.length}</strong> of{" "}
          {leaderboard.length} Participating Teams
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* MASTER LEADERBOARD TABLE */}
      {/* ------------------------------------------------------------- */}
      <div className="rounded-2xl border border-[#c5a059]/40 bg-[#0d1017] shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#131722] text-[#c5a059] uppercase tracking-wider font-cinzel font-bold border-b border-[#c5a059]/30 text-[11px]">
              <tr>
                <th className="p-3.5 text-center">Rank</th>
                <th className="p-3.5">Squad &amp; College</th>
                <th className="p-3.5 text-center bg-[#ffd700]/10 text-[#ffd700] border-x border-[#c5a059]/30">
                  Final Point (/10)
                </th>
                <th className="p-3.5 text-center bg-amber-500/5">
                  <div className="flex items-center justify-center gap-1">
                    <span>1º Solved</span>
                  </div>
                </th>
                <th className="p-3.5 text-center bg-blue-500/5">
                  <div className="flex items-center justify-center gap-1">
                    <span>2º Tests Passed</span>
                  </div>
                </th>
                <th className="p-3.5 text-center bg-emerald-500/10 text-emerald-400 border-x border-emerald-500/30">
                  <div className="flex items-center justify-center gap-1 font-extrabold">
                    <Bug className="w-3.5 h-3.5" />
                    <span>3º Errors Cleared</span>
                  </div>
                </th>
                <th className="p-3.5 text-center bg-yellow-500/5">4º Finish Time</th>
                <th className="p-3.5 text-center bg-cyan-500/5">5º Lines (Δ)</th>
                <th className="p-3.5 text-center bg-purple-500/5">6º Executions</th>
                <th className="p-3.5 text-center">Individual Times</th>
                <th className="p-3.5 text-center">Fair Play</th>
                <th className="p-3.5 text-center">Lang</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#c5a059]/20 font-sans text-slate-300">
              {filteredLeaderboard.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-10 text-center text-slate-500 font-cinzel">
                    No evaluated tournament submissions match your search query.
                  </td>
                </tr>
              ) : (
                filteredLeaderboard.map((entry) => {
                  const isExpanded = !!expandedTimings[entry.teamId];
                  return (
                    <React.Fragment key={entry.teamId}>
                      <tr
                        onClick={() => toggleExpand(entry.teamId)}
                        className={`cursor-pointer transition-colors ${
                          entry.rank === 1
                            ? "bg-[#ffd700]/5 hover:bg-[#ffd700]/10 font-medium"
                            : entry.rank <= 3
                            ? "bg-slate-900/50 hover:bg-slate-800/60"
                            : "hover:bg-[#131722]/60"
                        }`}
                      >
                        {/* Rank */}
                        <td className="p-3.5 text-center flex items-center justify-center">
                          {getRankBadge(entry.rank)}
                        </td>

                        {/* Squad & College */}
                        <td className="p-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-[#ffd700] px-1.5 py-0.5 rounded bg-[#c5a059]/15 border border-[#c5a059]/40">
                              {entry.teamId}
                            </span>
                            <div>
                              <div className="font-bold text-white font-cinzel">{entry.teamName}</div>
                              <div className="text-[10.5px] text-slate-400 font-sans truncate max-w-xs">
                                {entry.collegeName}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Final Point (/10) */}
                        <td className="p-3.5 text-center font-mono bg-[#ffd700]/5 border-x border-[#c5a059]/20">
                          <span className="px-2.5 py-1 rounded-full bg-[#ffd700]/15 border border-[#ffd700]/50 text-[#ffd700] font-extrabold text-xs">
                            {(entry.finalPoint ?? entry.score / 10).toFixed(2)} / 10
                          </span>
                        </td>

                        {/* Priority 1: Missions Completed */}
                        <td className="p-3.5 text-center font-mono bg-amber-500/5">
                          <span className={`px-2.5 py-1 rounded font-bold text-xs ${
                            entry.questionsCompleted && entry.questionsCompleted >= (entry.totalQuestions || 9)
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : "bg-amber-500/10 text-amber-300 border border-amber-500/30"
                          }`}>
                            {entry.questionsCompleted || 0} / {entry.totalQuestions || 9}
                          </span>
                        </td>

                        {/* Priority 2: Tests Passed */}
                        <td className="p-3.5 text-center font-mono bg-blue-500/5">
                          <span
                            className={`font-bold text-xs ${
                              entry.testCasesPassed === entry.totalTestCases
                                ? "text-emerald-400"
                                : "text-blue-300"
                            }`}
                          >
                            {entry.testCasesPassed} / {entry.totalTestCases}
                          </span>
                        </td>

                        {/* Priority 3: Errors Cleared (Highlight Badge) */}
                        <td className="p-3.5 text-center font-mono bg-emerald-950/30 border-x border-emerald-500/30">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 font-extrabold text-xs shadow-sm">
                            <Bug className="w-3 h-3 text-emerald-400" />
                            {entry.errorsCleared !== undefined ? entry.errorsCleared : 0} Bugs Cleared
                          </span>
                        </td>

                        {/* Priority 4: All Question Finish Time */}
                        <td className="p-3.5 text-center font-mono bg-yellow-500/5">
                          <span className="text-[#ffd700] font-bold text-sm block">
                            {entry.totalFinishTimeFormatted || entry.timeTakenFormatted}
                          </span>
                        </td>

                        {/* Priority 5: Lines Changed / Added (Lower is better) */}
                        <td className="p-3.5 text-center font-mono bg-cyan-500/5">
                          <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-bold text-xs" title="Fewer lines changed/added ranks first">
                            {entry.linesChanged !== undefined ? `${entry.linesChanged} Δ` : "0 Δ"}
                          </span>
                        </td>

                        {/* Priority 6: Total Execution Count per team */}
                        <td className="p-3.5 text-center font-mono bg-purple-500/5">
                          <span className="px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/30 text-purple-300 font-bold text-xs" title="Total code run and submit attempts across all questions">
                            {entry.totalExecutions || 0} runs
                          </span>
                        </td>

                        {/* Individual Mission Times */}
                        <td className="p-3.5 text-center">
                          {entry.questionTimings && entry.questionTimings.length > 0 ? (
                            <div className="flex items-center justify-center gap-1 flex-wrap max-w-xs mx-auto">
                              {entry.questionTimings.slice(0, 3).map((qt, idx) => (
                                <span
                                  key={qt.questionId || idx}
                                  className="px-1.5 py-0.5 rounded bg-slate-800 border border-[#c5a059]/30 text-slate-200 font-mono text-[9.5px] font-semibold"
                                  title={`Q${idx + 1}: ${qt.timeTakenFormatted} (${qt.executionCount || 0} runs)`}
                                >
                                  Q{idx + 1}: {qt.timeTakenFormatted}
                                </span>
                              ))}
                              {entry.questionTimings.length > 3 && (
                                <span className="text-[10px] text-[#ffd700] font-mono font-bold">
                                  +{entry.questionTimings.length - 3} more
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-500 font-mono font-medium">
                              {entry.timeTakenFormatted || "—"}
                            </span>
                          )}
                        </td>

                        {/* Fair Play Audit */}
                        <td className="p-3.5 text-center font-mono text-[11px]">
                          <div className="flex items-center justify-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold ${
                                entry.tabSwitchCount === 0
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                  : entry.tabSwitchCount >= 3
                                  ? "bg-rose-500/10 text-rose-400 border border-rose-500/30"
                                  : "bg-amber-500/10 text-amber-300 border border-amber-500/30"
                              }`}
                              title={`${entry.tabSwitchCount} tab switch events`}
                            >
                              {entry.tabSwitchCount} Tabs
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                entry.copyPasteCount === 0
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                  : "bg-amber-500/10 text-amber-300 border border-amber-500/30"
                              }`}
                              title={`${entry.copyPasteCount} copy-paste events`}
                            >
                              {entry.copyPasteCount} CP
                            </span>
                          </div>
                        </td>

                        {/* Lang */}
                        <td className="p-3.5 text-center font-mono text-[10px] text-slate-400">
                          {entry.language}
                        </td>
                      </tr>

                      {/* Expandable Per-Question Drawer */}
                      {isExpanded && entry.questionTimings && entry.questionTimings.length > 0 && (
                        <tr className="bg-[#080a10] border-b border-[#c5a059]/20">
                          <td colSpan={12} className="p-4">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-xs font-cinzel font-bold text-[#ffd700]">
                                <span>Detailed Mission Breakdown for {entry.teamName} ({entry.teamId})</span>
                                <span className="font-mono text-slate-400 text-[11px]">
                                  Total Runs: {entry.totalExecutions || 0} &bull; Total Lines: {entry.linesOfCode} LOC
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs font-mono">
                                {entry.questionTimings.map((qt, idx) => (
                                  <div
                                    key={qt.questionId || idx}
                                    className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1"
                                  >
                                    <div className="flex items-center justify-between font-bold text-white">
                                      <span className="truncate">{qt.questionTitle}</span>
                                      <span className="text-[#ffd700]">Q{idx + 1}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                                      <span>Time: <strong className="text-amber-300">{qt.timeTakenFormatted}</strong></span>
                                      <span>Runs: <strong className="text-purple-300">{qt.executionCount || 0}</strong></span>
                                    </div>
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="text-blue-300">
                                        Tests: {qt.passedCount || 0}/{qt.totalTests || 3}
                                      </span>
                                      <span className="text-emerald-400 font-bold">
                                        Errors Cleared: {qt.errorClearCount !== undefined ? qt.errorClearCount : (qt.passedCount && qt.passedCount > 0 ? 1 : 0)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
