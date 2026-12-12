"use client";

import React, { useEffect, useState } from "react";
import {
  Layers,
  Plus,
  Trash2,
  Edit2,
  Save,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  ListOrdered,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { modalAlert, modalConfirm } from "@/components/ui/modal-popup";
import { Round } from "@/types";

export default function RoundsManagementPage() {
  const [rounds, setRounds] = useState<Round[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [roundName, setRoundName] = useState<string>("Round 1");
  const [order, setOrder] = useState<number>(1);
  const [questionsTarget, setQuestionsTarget] = useState<number>(1);

  const fetchRounds = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/admin/rounds");
      const data = await res.json();
      if (data.success && Array.isArray(data.rounds)) {
        setRounds(data.rounds);
        if (!editingId) {
          const nextOrder = data.rounds.length + 1;
          setOrder(nextOrder);
          setRoundName(`Round ${nextOrder}`);
        }
      }
    } catch (e) {
      console.error("Failed to fetch rounds:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRounds();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    const nextOrder = rounds.length + 1;
    setRoundName(`Round ${nextOrder}`);
    setOrder(nextOrder);
    setQuestionsTarget(1);
  };

  const handleEditClick = (round: Round) => {
    setEditingId(round.id);
    setRoundName(round.name);
    setOrder(round.order);
    setQuestionsTarget(round.questionsTarget || 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveRound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roundName.trim()) {
      modalAlert("Please enter a Round Name.", "Validation Error", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Partial<Round> = {
        id: editingId || undefined,
        name: roundName.trim(),
        order: Number(order) || 1,
        questionsTarget: Number(questionsTarget) || 1,
      };

      const res = await fetch("/api/admin/rounds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        setSaveSuccess(editingId ? "Round sequence updated successfully!" : "Round sequence added successfully!");
        setRounds(data.rounds || []);
        resetForm();
        setTimeout(() => setSaveSuccess(null), 3500);
      } else {
        modalAlert(data.error || "Failed to save round.", "Save Error", "error");
      }
    } catch (err: any) {
      modalAlert(err.message || "Failed to save round.", "Network Error", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRound = async (round: Round) => {
    const ok = await modalConfirm(
      `Are you sure you want to delete ${round.name} (Level ${round.order})?`,
      "Delete Round Sequence",
      "error"
    );
    if (!ok) return;

    try {
      const res = await fetch(`/api/admin/rounds?id=${round.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: round.id }),
      });
      const data = await res.json();
      if (data.success) {
        setRounds(data.rounds || []);
        if (editingId === round.id) resetForm();
        setSaveSuccess("Round deleted successfully.");
        setTimeout(() => setSaveSuccess(null), 3000);
      } else {
        modalAlert(data.error || "Failed to delete round.", "Delete Error", "error");
      }
    } catch (err: any) {
      modalAlert(err.message || "Failed to delete round.", "Network Error", "error");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ffd700]" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto font-sans text-slate-200">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#ffd700] font-cinzel tracking-wider flex items-center gap-2.5">
            <Layers className="w-7 h-7 text-[#ffd700]" />
            <span>Event Rounds &amp; Levels</span>
          </h1>
          <p className="text-xs text-[#e7ca7a]/70 font-sans mt-1">
            Configure championship round sequences and mission targets for ONE DAY INTRACODATHON 2k26.
          </p>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-200 text-xs flex items-center gap-2.5 animate-fadeIn shadow-[0_0_15px_rgba(16,185,129,0.2)]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-semibold">{saveSuccess}</span>
        </div>
      )}

      {/* Add / Edit Round Sequence Form */}
      <div className="p-6 rounded-2xl bg-[#0c0e15] border border-[#c5a059]/40 shadow-[0_0_25px_rgba(197,160,89,0.15)] space-y-6 transition-all duration-300">
        <div className="flex items-center justify-between border-b border-[#c5a059]/30 pb-3">
          <h2 className="text-lg font-bold text-[#ffd700] font-cinzel tracking-wider flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#ffd700]" />
            <span>{editingId ? "Edit Round Sequence" : "Add New Round Sequence"}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 border border-slate-700 hover:border-[#c5a059] px-2.5 py-1 rounded-lg transition-colors font-cinzel"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveRound} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* Round Name */}
            <div>
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-2 uppercase tracking-wider">
                Round Name
              </label>
              <input
                type="text"
                value={roundName}
                onChange={(e) => setRoundName(e.target.value)}
                placeholder="e.g. Round 1"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-white text-xs font-mono focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
              />
            </div>

            {/* Sequence Order / Level */}
            <div>
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-2 uppercase tracking-wider">
                Level Order
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={order}
                onChange={(e) => setOrder(parseInt(e.target.value) || 1)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-[#ffd700] text-xs font-mono font-bold focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
              />
            </div>

            {/* Number of Questions (Target) */}
            <div>
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-2 uppercase tracking-wider">
                Number of Questions (Target)
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={questionsTarget}
                onChange={(e) => setQuestionsTarget(parseInt(e.target.value) || 1)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-[#ffd700] text-xs font-mono font-bold focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              variant="cyan"
              size="md"
              disabled={isSubmitting}
              className="px-6 py-2.5 shadow-lg shadow-[#ffd700]/20"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> SAVING...
                </>
              ) : editingId ? (
                <>
                  <Save className="w-4 h-4 mr-1.5" /> UPDATE ROUND
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-1.5" /> ADD ROUND
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      {/* Rounds Table */}
      <div className="space-y-3">
        <h2 className="text-xl font-bold text-[#ffd700] font-cinzel tracking-wider flex items-center gap-2">
          <ListOrdered className="w-5 h-5 text-[#ffd700]" />
          <span>Configured Rounds</span>
        </h2>

        <div className="rounded-2xl bg-[#0c0e15] border border-[#c5a059]/30 overflow-hidden shadow-2xl backdrop-blur-md">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#131722] border-b border-[#c5a059]/30 text-[#e7ca7a] font-cinzel font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-5">Order</th>
                  <th className="py-3.5 px-5">Round Name</th>
                  <th className="py-3.5 px-5">Questions Target</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c5a059]/20 font-sans">
                {rounds.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400 font-sans text-xs">
                      No rounds created yet. Add a round above.
                    </td>
                  </tr>
                ) : (
                  rounds.map((round) => (
                    <tr key={round.id} className="hover:bg-[#161c2a] transition-colors">
                      <td className="py-4 px-5 font-cinzel font-bold text-white">
                        Level {round.order}
                      </td>
                      <td className="py-4 px-5 text-[#ffd700] font-cinzel font-bold text-sm">
                        {round.name}
                      </td>
                      <td className="py-4 px-5">
                        <span className="inline-block px-3 py-1 rounded-lg bg-[#c5a059]/15 border border-[#ffd700]/30 text-[#ffd700] font-mono font-bold text-xs shadow-sm">
                          {round.questionsTarget || 1} {round.questionsTarget === 1 ? "Question" : "Questions"}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right space-x-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditClick(round)}
                          className="px-3 py-1 text-xs"
                        >
                          <Edit2 className="w-3 h-3 mr-1" /> EDIT
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => handleDeleteRound(round)}
                          className="px-3 py-1 text-xs"
                        >
                          <Trash2 className="w-3 h-3 mr-1" /> DELETE
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
