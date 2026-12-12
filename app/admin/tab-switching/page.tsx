"use client";

import React, { useEffect, useState } from "react";
import {
  Layers,
  AlertTriangle,
  Clock,
  Filter,
  Search,
  RefreshCw,
  ShieldAlert,
  EyeOff,
  Eye,
  CheckCircle2,
} from "lucide-react";
import { TabSwitchLog } from "@/types";

export default function AdminTabSwitchingPage() {
  const [logs, setLogs] = useState<TabSwitchLog[]>([]);
  const [teamStats, setTeamStats] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedTeam, setSelectedTeam] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/proctor?type=tab_switch");
      const data = await res.json();
      if (data.success) {
        setLogs(data.tabSwitchLogs || []);
        if (data.teamStats) setTeamStats(data.teamStats);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const teamsList = Array.from(new Set(logs.map((l) => l.teamId)));

  const filteredLogs = logs.filter((log) => {
    const matchesTeam = selectedTeam === "all" || log.teamId === selectedTeam;
    const matchesSearch =
      log.teamName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.teamId.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTeam && matchesSearch;
  });

  const getEventBadge = (type: string) => {
    switch (type) {
      case "tab_blur":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono">
            <EyeOff className="w-3 h-3" /> Tab Hidden / Switched
          </span>
        );
      case "window_blur":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
            <AlertTriangle className="w-3 h-3" /> Window Lost Focus
          </span>
        );
      case "tab_focus":
      case "window_focus":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono">
            <Eye className="w-3 h-3" /> Terminal Restored
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-xs font-mono">
            {type}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto text-slate-200">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="ww-category-badge flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-[#ffd700]" />
            <span>REAL-TIME ENVIRONMENT PROCTORING</span>
          </div>
          <h1 className="text-2xl font-cinzel font-bold text-[#ffd700]">
            Tab Switching &amp; Focus Tracker
          </h1>
          <p className="text-xs text-slate-400 font-sans">
            Continuous audit log of candidate terminal focus, window minimization, and external tab navigation.
          </p>
        </div>

        <button
          onClick={fetchLogs}
          className="btn-ww-secondary !py-2 !px-4 text-xs flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          <span>REFRESH LOGS</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="ww-card p-4 space-y-1">
          <span className="text-[10px] font-cinzel font-bold text-[#c5a059] uppercase tracking-wider block">
            Total Tab Switches
          </span>
          <div className="text-2xl font-cinzel font-extrabold text-[#ffd700]">
            {logs.length}
          </div>
          <span className="text-[11px] text-slate-400 font-sans">
            Total focus lost incidents across the arena
          </span>
        </div>

        <div className="ww-card p-4 space-y-1">
          <span className="text-[10px] font-cinzel font-bold text-[#c5a059] uppercase tracking-wider block">
            Monitored Squads (3+ Switches)
          </span>
          <div className="text-2xl font-cinzel font-extrabold text-amber-400">
            {teamStats.filter((t) => t.tabSwitchCount >= 3).length}
          </div>
          <span className="text-[11px] text-slate-400 font-sans">
            Logged for administrative monitoring (no disqualification)
          </span>
        </div>

        <div className="ww-card p-4 space-y-1">
          <span className="text-[10px] font-cinzel font-bold text-[#c5a059] uppercase tracking-wider block">
            Active Monitored Terminals
          </span>
          <div className="text-2xl font-cinzel font-extrabold text-emerald-400">
            {teamsList.length}
          </div>
          <span className="text-[11px] text-slate-400 font-sans">
            Squad terminals actively reporting heartbeat
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="ww-card p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[#ffd700]" />
          <select
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
            className="bg-[#0c0e15] border border-[#c5a059]/40 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#ffd700]"
          >
            <option value="all">All Teams ({logs.length} incidents)</option>
            {teamsList.map((tid) => (
              <option key={tid} value={tid}>
                Team {tid} ({logs.filter((l) => l.teamId === tid).length} switches)
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search squad, ID..."
            className="w-full bg-[#0c0e15] border border-[#c5a059]/40 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#ffd700]"
          />
        </div>
      </div>

      {/* Tab Switch Table */}
      <div className="rounded-xl border border-[#c5a059]/30 bg-[#0c0e15] overflow-hidden shadow-2xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#06070a] text-[#ffd700] uppercase tracking-wider font-cinzel text-[11px] border-b border-[#c5a059]/30">
            <tr>
              <th className="p-3.5">Time</th>
              <th className="p-3.5">Team &amp; College</th>
              <th className="p-3.5">Proctor Event Type</th>
              <th className="p-3.5">Duration Away</th>
              <th className="p-3.5 text-center">Integrity Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#c5a059]/20 font-sans text-slate-300">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-500 font-cinzel">
                  No tab switching incidents recorded. Candidates are focused on their examination.
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => {
                const isCritical = (log.durationAwaySeconds || 0) > 30;
                const isWarning = (log.durationAwaySeconds || 0) >= 5 && !isCritical;

                return (
                  <tr key={log.id} className="hover:bg-[#131722]/50 transition-colors">
                    <td className="p-3.5 font-mono text-slate-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </td>

                    <td className="p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#ffd700] px-1.5 py-0.5 rounded bg-[#c5a059]/10 border border-[#c5a059]/30">
                          {log.teamId}
                        </span>
                        <div>
                          <div className="font-semibold text-white">{log.teamName}</div>
                          {log.collegeName && (
                            <div className="text-[10px] text-slate-400">{log.collegeName}</div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="p-3.5">{getEventBadge(log.eventType)}</td>

                    <td className="p-3.5 font-mono">
                      {log.durationAwaySeconds ? (
                        <span
                          className={`font-semibold ${
                            isCritical
                              ? "text-rose-400"
                              : isWarning
                              ? "text-amber-400"
                              : "text-slate-300"
                          }`}
                        >
                          {log.durationAwaySeconds}s
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>

                    <td className="p-3.5 text-center">
                      {isCritical ? (
                        <span className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[10px] font-mono font-bold">
                          FLAGGED HIGH RISK
                        </span>
                      ) : isWarning ? (
                        <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-mono">
                          MODERATE
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono">
                          NORMAL
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
