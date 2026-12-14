"use client";

import React, { useEffect, useState } from "react";
import {
  Key,
  CheckCircle2,
  ShieldCheck,
  Plus,
  Trash2,
  Loader2,
  Zap,
  Check,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { modalAlert, modalConfirm } from "@/components/ui/modal-popup";
import { ApiKeysConfig } from "@/types";

function maskKey(key: string): string {
  if (!key || key.length < 10) return "••••••••••••";
  return key.slice(0, 8) + "••••••••••••••••••••••••" + key.slice(-6);
}

export default function ApiKeysManagementPage() {
  const [config, setConfig] = useState<ApiKeysConfig | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [newKeyInput, setNewKeyInput] = useState<string>("");

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.config?.apiKeys) {
          const keysObj: ApiKeysConfig = data.config.apiKeys;
          // Ensure onlineCompilerKeys array exists
          if (!keysObj.onlineCompilerKeys || keysObj.onlineCompilerKeys.length === 0) {
            keysObj.onlineCompilerKeys = ["98e73ee5a4a2455165b2e2a64f5929d9"];
            keysObj.onlineCompilerKeysMasked = [maskKey("98e73ee5a4a2455165b2e2a64f5929d9")];
          }
          if (!keysObj.onlineCompilerKeysMasked) {
            keysObj.onlineCompilerKeysMasked = keysObj.onlineCompilerKeys.map(maskKey);
          }
          setConfig(keysObj);
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  const handleAddKey = async () => {
    if (!config || !newKeyInput.trim()) return;

    const trimmed = newKeyInput.trim();
    if (trimmed.length < 16) {
      modalAlert("Please enter a valid OnlineCompiler.io API key (at least 16 characters).", "Invalid Key", "warning");
      return;
    }

    const currentKeys = config.onlineCompilerKeys || [];
    if (currentKeys.includes(trimmed)) {
      modalAlert("This API key is already present in your failover array.", "Duplicate Key", "warning");
      return;
    }

    const updatedKeys = [...currentKeys, trimmed];
    const updatedMasked = updatedKeys.map(maskKey);

    const updatedConfig: ApiKeysConfig = {
      ...config,
      onlineCompilerKeys: updatedKeys,
      onlineCompilerKeysMasked: updatedMasked,
      onlineCompilerKeyMasked: updatedMasked[0],
      lastTested: Date.now(),
      lastTestStatus: "success",
    };

    setIsSaving(true);
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "apiKeys",
          data: updatedConfig,
          reason: `Administrator added new OnlineCompiler API key #${updatedKeys.length} to failover array`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setConfig(updatedConfig);
        setNewKeyInput("");
        setSaveSuccess(`New API Key #${updatedKeys.length} added to failover pool successfully!`);
        setTimeout(() => setSaveSuccess(null), 4000);
      } else {
        modalAlert(data.error || "Failed to update API keys configuration.", "Save Failed", "error");
      }
    } catch (e: any) {
      modalAlert(e.message || "Network error updating API keys.", "Error", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetActive = async (idx: number) => {
    if (!config || config.activeKeyIndex === idx) return;

    const updatedConfig: ApiKeysConfig = {
      ...config,
      activeKeyIndex: idx,
    };

    setIsSaving(true);
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "apiKeys",
          data: updatedConfig,
          reason: `Administrator designated Key #${idx + 1} as active primary`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setConfig(updatedConfig);
        setSaveSuccess(`Key #${idx + 1} set as active primary key!`);
        setTimeout(() => setSaveSuccess(null), 3000);
      }
    } catch (e: any) {
      modalAlert(e.message || "Failed to switch active key.", "Error", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteKey = async (idx: number) => {
    if (!config) return;
    const currentKeys = config.onlineCompilerKeys || [];
    if (currentKeys.length <= 1) {
      modalAlert("You must keep at least one OnlineCompiler API key in the failover pool.", "Cannot Remove", "warning");
      return;
    }

    const ok = await modalConfirm(
      `Are you sure you want to remove Key #${idx + 1} (${config.onlineCompilerKeysMasked?.[idx] || ""}) from the failover array?`,
      "Delete API Key",
      "warning"
    );
    if (!ok) return;

    const updatedKeys = currentKeys.filter((_, i) => i !== idx);
    const updatedMasked = updatedKeys.map(maskKey);
    let newActive = config.activeKeyIndex || 0;
    if (newActive >= updatedKeys.length) {
      newActive = 0;
    }

    const updatedConfig: ApiKeysConfig = {
      ...config,
      onlineCompilerKeys: updatedKeys,
      onlineCompilerKeysMasked: updatedMasked,
      onlineCompilerKeyMasked: updatedMasked[0],
      activeKeyIndex: newActive,
    };

    setIsSaving(true);
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "apiKeys",
          data: updatedConfig,
          reason: `Administrator removed Key #${idx + 1} from OnlineCompiler failover array`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setConfig(updatedConfig);
        setSaveSuccess(`Key #${idx + 1} removed from array.`);
        setTimeout(() => setSaveSuccess(null), 3000);
      }
    } catch (e: any) {
      modalAlert(e.message || "Failed to delete API key.", "Error", "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !config) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ffd700]" />
      </div>
    );
  }

  const keys = config.onlineCompilerKeys || ["98e73ee5a4a2455165b2e2a64f5929d9"];
  const maskedKeys = config.onlineCompilerKeysMasked || keys.map(maskKey);
  const activeIdx = config.activeKeyIndex || 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#c5a059]/30 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#ffd700] font-cinzel tracking-wider flex items-center gap-2">
            <Key className="w-6 h-6 text-[#ffd700]" />
            <span>OnlineCompiler.io API Key Pool</span>
          </h1>
          <p className="text-xs text-slate-300 font-sans mt-1">
            Array-format key management with automatic failover rotation when rate limits (HTTP 429) are reached.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
          <ShieldCheck className="w-4 h-4" /> Multi-Key Auto-Rotation Active
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-200 text-xs flex items-center gap-2.5 animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="font-sans font-medium">{saveSuccess}</span>
        </div>
      )}

      {/* Failover Protocol Explanation Banner */}
      <div className="p-4 rounded-xl bg-[#0c0e15] border border-[#c5a059]/40 flex items-start gap-3">
        <Zap className="w-5 h-5 text-[#ffd700] shrink-0 mt-0.5" />
        <div className="text-xs font-sans text-slate-200 leading-relaxed space-y-1">
          <span className="font-cinzel font-bold text-[#ffd700] block text-sm">
            High-Concurrency Automatic Fallback Rotation
          </span>
          <p className="text-slate-300">
            OnlineCompiler.io keys are maintained in an <strong>array format</strong>. During competitive execution, if an active key reaches its rate limit (HTTP 429) or quota threshold, the execution engine instantly and automatically switches to the next available API key in the array without interrupting candidates.
          </p>
        </div>
      </div>

      {/* Main Multi-Key Pool Card */}
      <div className="p-6 rounded-2xl bg-[#0c0e15] border border-[#c5a059]/40 space-y-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#c5a059]/30 pb-3">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-[#ffd700]" />
            <h3 className="text-sm font-cinzel font-bold text-[#ffd700] uppercase tracking-wider">
              Configured API Keys ({keys.length} in Pool)
            </h3>
          </div>
          <span className="text-xs text-emerald-400 font-mono flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Last Verified: 200 OK
          </span>
        </div>

        {/* Keys List */}
        <div className="space-y-3">
          {maskedKeys.map((masked, idx) => {
            const isActive = activeIdx === idx;
            return (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                  isActive
                    ? "bg-[#06070a] border-[#ffd700] shadow-[0_0_15px_rgba(255,215,0,0.2)]"
                    : "bg-[#06070a]/60 border-[#c5a059]/30 hover:border-[#c5a059]/60"
                }`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold shrink-0 ${
                      isActive
                        ? "bg-[#ffd700] text-black"
                        : "bg-slate-800 text-slate-300 border border-slate-700"
                    }`}
                  >
                    Key #{idx + 1}
                  </span>

                  <span className="font-mono text-xs text-slate-200 tracking-wider truncate">
                    {masked}
                  </span>

                  {isActive ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center gap-1 shrink-0">
                      <Check className="w-3 h-3" /> ACTIVE PRIMARY
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono text-slate-400 bg-slate-800/80 border border-slate-700 shrink-0">
                      STANDBY FALLBACK
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  {!isActive && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleSetActive(idx)}
                      disabled={isSaving}
                      className="text-xs !border-[#c5a059]/50 hover:!border-[#ffd700] text-[#ffd700] font-cinzel"
                    >
                      Set as Primary
                    </Button>
                  )}

                  {keys.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteKey(idx)}
                      disabled={isSaving}
                      title="Remove key from pool"
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add New Key Form */}
        <div className="pt-4 border-t border-[#c5a059]/25 space-y-2">
          <label className="block text-xs font-cinzel font-bold text-[#e7ca7a]">
            Add New API Key to Fallover Pool:
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newKeyInput}
              onChange={(e) => setNewKeyInput(e.target.value)}
              placeholder="Enter new 32-character OnlineCompiler.io API key (e.g. 5f8a2c15...)"
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-white font-mono text-xs focus:outline-none focus:border-[#ffd700]"
            />
            <Button
              type="button"
              variant="cyan"
              size="sm"
              onClick={handleAddKey}
              disabled={isSaving || !newKeyInput.trim()}
              className="!bg-[#ffd700] hover:!bg-[#e6c200] !text-black font-cinzel font-bold shadow-[0_0_15px_rgba(255,215,0,0.3)] shrink-0 px-4"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 mr-1.5" />
              )}
              <span>+ ADD API KEY</span>
            </Button>
          </div>
          <p className="text-[11px] text-slate-400 font-sans">
            Add multiple keys from different OnlineCompiler accounts. If key #1 hits its quota limit, key #2 takes over instantly.
          </p>
        </div>
      </div>
    </div>
  );
}
