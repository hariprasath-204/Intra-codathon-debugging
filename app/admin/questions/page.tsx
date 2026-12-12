"use client";

import React, { useEffect, useState } from "react";
import {
  FileCode,
  Save,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  Layers,
  Sparkles,
  HelpCircle,
  Code2,
  FileJson,
  UploadCloud,
  Download,
  AlertCircle,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { modalAlert, modalConfirm } from "@/components/ui/modal-popup";
import { Question, Round } from "@/types";

interface SampleCaseItem {
  id: string;
  input: string;
  expectedOutput: string;
  explanation?: string;
  isHidden: boolean;
}

interface HiddenCaseItem {
  id: string;
  input: string;
  expectedOutput: string;
  weight?: number;
  isHidden: boolean;
}

const DEFAULT_CPP_STARTER = `#include <iostream>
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
}`;

const DEFAULT_JAVA_STARTER = `import java.util.*;
import java.io.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        // Enter your code here. Read input from STDIN. Print output to STDOUT
        

        sc.close();
    }
}`;

export default function QuestionManagementPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState<string>("");
  const [roundId, setRoundId] = useState<string>("");
  const [roundName, setRoundName] = useState<string>("");
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">("Easy");
  const [description, setDescription] = useState<string>("");

  // Only C++ and Java starter codes (C and Python removed per competition spec)
  const [starterCpp, setStarterCpp] = useState<string>(DEFAULT_CPP_STARTER);
  const [starterJava, setStarterJava] = useState<string>(DEFAULT_JAVA_STARTER);
  const [correctCpp, setCorrectCpp] = useState<string>("");
  const [correctJava, setCorrectJava] = useState<string>("");
  const [errorLinesCpp, setErrorLinesCpp] = useState<string>("");
  const [errorLinesJava, setErrorLinesJava] = useState<string>("");

  // Global Language Configuration toggles
  const [configCppEnabled, setConfigCppEnabled] = useState<boolean>(false);
  const [configJavaEnabled, setConfigJavaEnabled] = useState<boolean>(true);

  // Points
  const [points, setPoints] = useState<number>(10);

  // Multi-Testcases: Visible / Sample
  const [sampleTestCases, setSampleTestCases] = useState<SampleCaseItem[]>([
    { id: "s-1", input: "", expectedOutput: "", explanation: "", isHidden: false },
  ]);

  // Multi-Testcases: Hidden Evaluation
  const [hiddenTestCases, setHiddenTestCases] = useState<HiddenCaseItem[]>([
    { id: "h-1", input: "", expectedOutput: "", weight: 100, isHidden: true },
  ]);

  // JSON Import Modal States
  const [isJsonModalOpen, setIsJsonModalOpen] = useState<boolean>(false);
  const [jsonInput, setJsonInput] = useState<string>("");
  const [jsonParseError, setJsonParseError] = useState<string | null>(null);
  const [parsedQuestionsPreview, setParsedQuestionsPreview] = useState<any[]>([]);
  const [isImportingJson, setIsImportingJson] = useState<boolean>(false);
  const [jsonFileName, setJsonFileName] = useState<string>("");

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [qRes, rRes, cRes] = await Promise.all([
        fetch("/api/admin/questions"),
        fetch("/api/admin/rounds"),
        fetch("/api/config"),
      ]);

      const qData = await qRes.json();
      const rData = await rRes.json();
      const cData = await cRes.json();

      if (cData.success && cData.config) {
        const cppOn = Boolean(cData.config.features?.cppCompiler ?? cData.config.compiler?.cppEnabled ?? false);
        const javaOn = Boolean(cData.config.features?.javaCompiler ?? cData.config.compiler?.javaEnabled ?? true);
        setConfigCppEnabled(cppOn);
        setConfigJavaEnabled(javaOn);
      }

      if (qData.success && Array.isArray(qData.questions)) {
        setQuestions(qData.questions);
      }

      if (rData.success && Array.isArray(rData.rounds)) {
        setRounds(rData.rounds);
        if (rData.rounds.length > 0 && !roundId) {
          setRoundId(rData.rounds[0].id);
          setRoundName(rData.rounds[0].name);
        }
      }
    } catch (err: any) {
      console.error("Failed to load questions/rounds:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDifficulty("Easy");
    setDescription("");
    setStarterCpp(DEFAULT_CPP_STARTER);
    setStarterJava(DEFAULT_JAVA_STARTER);
    setCorrectCpp("");
    setCorrectJava("");
    setErrorLinesCpp("");
    setErrorLinesJava("");
    setPoints(10);
    setSampleTestCases([
      { id: "s-1", input: "", expectedOutput: "", explanation: "", isHidden: false },
    ]);
    setHiddenTestCases([
      { id: "h-1", input: "", expectedOutput: "", weight: 100, isHidden: true },
    ]);
    if (rounds.length > 0) {
      setRoundId(rounds[0].id);
      setRoundName(rounds[0].name);
    }
  };

  const handleEditClick = (q: Question) => {
    setEditingId(q.id);
    setTitle(q.title || "");
    setRoundId(q.roundId || (rounds[0]?.id || ""));
    setRoundName(q.roundName || (rounds[0]?.name || ""));
    setDifficulty(q.difficulty || "Easy");
    setDescription(q.description || "");

    setStarterCpp(q.starterCode?.cpp || DEFAULT_CPP_STARTER);
    setStarterJava(q.starterCode?.java || DEFAULT_JAVA_STARTER);
    setCorrectCpp(q.correctCode?.cpp || "");
    setCorrectJava(q.correctCode?.java || "");
    setErrorLinesCpp(q.errorLines?.cpp || "");
    setErrorLinesJava(q.errorLines?.java || "");
    setPoints(q.points || 10);

    // Multi sample test cases
    if (Array.isArray(q.sampleTestCases) && q.sampleTestCases.length > 0) {
      setSampleTestCases(
        q.sampleTestCases.map((tc, idx) => ({
          id: tc.id || `s-${idx + 1}`,
          input: tc.input || "",
          expectedOutput: tc.expectedOutput || "",
          explanation: tc.explanation || "",
          isHidden: false,
        }))
      );
    } else {
      setSampleTestCases([
        {
          id: "s-1",
          input: q.visibleInput || "",
          expectedOutput: q.visibleOutput || "",
          explanation: "",
          isHidden: false,
        },
      ]);
    }

    // Multi hidden test cases
    if (Array.isArray(q.hiddenTestCases) && q.hiddenTestCases.length > 0) {
      setHiddenTestCases(
        q.hiddenTestCases.map((tc, idx) => ({
          id: tc.id || `h-${idx + 1}`,
          input: tc.input || "",
          expectedOutput: tc.expectedOutput || "",
          weight: tc.weight !== undefined ? tc.weight : 100,
          isHidden: true,
        }))
      );
    } else {
      setHiddenTestCases([
        {
          id: "h-1",
          input: q.hiddenInput || "",
          expectedOutput: q.hiddenOutput || "",
          weight: 100,
          isHidden: true,
        },
      ]);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleRoundChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = rounds.find((r) => r.id === e.target.value);
    if (selected) {
      setRoundId(selected.id);
      setRoundName(selected.name);
    } else {
      setRoundId(e.target.value);
      setRoundName(e.target.value);
    }
  };

  // Sample testcase actions
  const addSampleTestCase = () => {
    setSampleTestCases((prev) => [
      ...prev,
      {
        id: `s-${Date.now()}-${prev.length + 1}`,
        input: "",
        expectedOutput: "",
        explanation: "",
        isHidden: false,
      },
    ]);
  };

  const removeSampleTestCase = (index: number) => {
    if (sampleTestCases.length <= 1) return;
    setSampleTestCases((prev) => prev.filter((_, i) => i !== index));
  };

  const updateSampleTestCase = (
    index: number,
    field: "input" | "expectedOutput" | "explanation",
    value: string
  ) => {
    setSampleTestCases((prev) =>
      prev.map((tc, i) => (i === index ? { ...tc, [field]: value } : tc))
    );
  };

  // Hidden testcase actions
  const addHiddenTestCase = () => {
    setHiddenTestCases((prev) => [
      ...prev,
      {
        id: `h-${Date.now()}-${prev.length + 1}`,
        input: "",
        expectedOutput: "",
        weight: 100,
        isHidden: true,
      },
    ]);
  };

  const removeHiddenTestCase = (index: number) => {
    if (hiddenTestCases.length <= 1) return;
    setHiddenTestCases((prev) => prev.filter((_, i) => i !== index));
  };

  const updateHiddenTestCase = (
    index: number,
    field: "input" | "expectedOutput" | "weight",
    value: any
  ) => {
    setHiddenTestCases((prev) =>
      prev.map((tc, i) => (i === index ? { ...tc, [field]: value } : tc))
    );
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      modalAlert("Please enter a Question Title.", "Validation Error", "error");
      return;
    }
    if (!description.trim()) {
      modalAlert("Please enter a Question Description.", "Validation Error", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanedSample = sampleTestCases.map((tc, idx) => ({
        id: tc.id || `sample-${Date.now()}-${idx + 1}`,
        input: tc.input || "",
        expectedOutput: tc.expectedOutput || "",
        explanation: tc.explanation || "",
        isHidden: false,
      }));

      const cleanedHidden = hiddenTestCases.map((tc, idx) => ({
        id: tc.id || `hidden-${Date.now()}-${idx + 1}`,
        input: tc.input || "",
        expectedOutput: tc.expectedOutput || "",
        weight: Number(tc.weight) || 100,
        isHidden: true,
      }));

      const activeErrorLine = (configJavaEnabled && !configCppEnabled) ? errorLinesJava : (errorLinesCpp || errorLinesJava || "");
      const errorCount = activeErrorLine.split(",").map((s) => s.trim()).filter(Boolean).length || 2;

      const payload: Partial<Question> = {
        id: editingId || undefined,
        title: title.trim(),
        roundId,
        roundName,
        difficulty,
        description: description.trim(),
        points: Number(points) || 10,
        starterCode: {
          cpp: starterCpp,
          java: starterJava,
        },
        correctCode: {
          cpp: correctCpp,
          java: correctJava,
        },
        errorLines: {
          cpp: errorLinesCpp,
          java: errorLinesJava,
        },
        totalErrors: errorCount,
        supportedLanguages: ["cpp", "java"],
        visibleInput: cleanedSample[0]?.input || "",
        visibleOutput: cleanedSample[0]?.expectedOutput || "",
        hiddenInput: cleanedHidden[0]?.input || "",
        hiddenOutput: cleanedHidden[0]?.expectedOutput || "",
        sampleTestCases: cleanedSample,
        hiddenTestCases: cleanedHidden,
        published: true,
      };

      const res = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        setSaveSuccess(editingId ? "Question updated successfully!" : "Question added successfully!");
        setQuestions(data.questions || []);
        resetForm();
        setTimeout(() => setSaveSuccess(null), 3500);
      } else {
        modalAlert(data.error || "Failed to save question.", "Save Error", "error");
      }
    } catch (err: any) {
      modalAlert(err.message || "Failed to save question.", "Network Error", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteQuestion = async (q: Question) => {
    const ok = await modalConfirm(
      `Are you sure you want to delete question '${q.title}'?`,
      "Delete Question",
      "error"
    );
    if (!ok) return;

    try {
      const res = await fetch(`/api/admin/questions?id=${q.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: q.id }),
      });
      const data = await res.json();
      if (data.success) {
        setQuestions(data.questions || []);
        if (editingId === q.id) resetForm();
        setSaveSuccess("Question deleted successfully.");
        setTimeout(() => setSaveSuccess(null), 3000);
      } else {
        modalAlert(data.error || "Failed to delete question.", "Delete Error", "error");
      }
    } catch (err: any) {
      modalAlert(err.message || "Failed to delete question.", "Network Error", "error");
    }
  };

  // JSON Import Handlers
  const handleDownloadJsonTemplate = () => {
    const starterCode: Record<string, string> = {};
    const correctCode: Record<string, string> = {};
    const errorLines: Record<string, string> = {};

    if (configCppEnabled) {
      starterCode.cpp =
        "#include <iostream>\nusing namespace std;\nint main() {\n    int n;\n    if (cin >> n) cout << (n % 2 == 1 ? \"Even\" : \"Odd\") << endl;\n    return 0;\n}";
      correctCode.cpp =
        "#include <iostream>\nusing namespace std;\nint main() {\n    int n;\n    if (cin >> n) cout << (n % 2 == 0 ? \"Even\" : \"Odd\") << endl;\n    return 0;\n}";
      errorLines.cpp = "5";
    }

    if (configJavaEnabled || !configCppEnabled) {
      starterCode.java =
        "import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        System.out.println(n % 2 == 1 ? \"Even\" : \"Odd\");\n    }\n}";
      correctCode.java =
        "import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        System.out.println(n % 2 == 0 ? \"Even\" : \"Odd\");\n    }\n}";
      errorLines.java = "6";
    }

    const sample = [
      {
        title: "Check Even or Odd Number",
        roundId: rounds[0]?.id || "round-1",
        roundName: rounds[0]?.name || "Round 1",
        difficulty: "Easy",
        description: "Given an integer N, fix the buggy code so it prints \"Even\" if N is even, otherwise \"Odd\".",
        starterCode,
        correctCode,
        errorLines,
        points: 10,
        sampleTestCases: [
          {
            input: "4",
            expectedOutput: "Even",
            explanation: "4 is divisible by 2 with no remainder."
          }
        ],
        hiddenTestCases: [
          {
            input: "7",
            expectedOutput: "Odd",
            weight: 100
          }
        ]
      }
    ];

    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "intracodathon_questions_template.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const parseAndValidateJson = (text: string) => {
    setJsonInput(text);
    setJsonParseError(null);
    if (!text.trim()) {
      setParsedQuestionsPreview([]);
      return;
    }

    try {
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : [parsed];

      const validList = list.filter((item) => {
        return (
          item &&
          typeof item === "object" &&
          typeof item.title === "string" &&
          item.title.trim().length > 0 &&
          typeof item.description === "string" &&
          item.description.trim().length > 0
        );
      });

      if (validList.length === 0) {
        setJsonParseError("JSON parsed successfully, but found 0 valid questions with 'title' and 'description'.");
        setParsedQuestionsPreview([]);
      } else {
        setParsedQuestionsPreview(validList);
      }
    } catch (err: any) {
      setJsonParseError(`JSON Syntax Error: ${err.message}`);
      setParsedQuestionsPreview([]);
    }
  };

  const handleJsonFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setJsonFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      parseAndValidateJson(content);
    };
    reader.readAsText(file);
  };

  const handleConfirmJsonImport = async () => {
    if (parsedQuestionsPreview.length === 0) return;
    setIsImportingJson(true);
    setJsonParseError(null);

    try {
      const res = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import_json",
          questions: parsedQuestionsPreview,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setIsJsonModalOpen(false);
        setJsonInput("");
        setParsedQuestionsPreview([]);
        setJsonFileName("");
        await loadData();
        modalAlert(
          `Successfully imported ${data.count} questions from JSON into the tournament registry!`,
          "JSON Import Successful",
          "info"
        );
      } else {
        setJsonParseError(data.error || "Failed to import questions.");
      }
    } catch (err: any) {
      setJsonParseError(err.message || "Network error importing JSON.");
    } finally {
      setIsImportingJson(false);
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
            <FileCode className="w-7 h-7 text-[#ffd700]" />
            <span>Problem &amp; Question Management</span>
          </h1>
          <p className="text-xs text-[#e7ca7a]/70 font-sans mt-1">
            Author and organize official coding challenges with multi-testcase evaluation and starter templates.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setJsonParseError(null);
              setParsedQuestionsPreview([]);
              setJsonInput("");
              setJsonFileName("");
              setIsJsonModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-[#161d2f] border border-[#c5a059]/50 text-[#ffd700] hover:bg-[#c5a059]/20 font-cinzel text-xs font-bold tracking-wider flex items-center gap-2 transition-all shadow-md"
          >
            <FileJson className="w-4 h-4 text-[#ffd700]" />
            <span>IMPORT VIA JSON</span>
          </button>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-200 text-xs flex items-center gap-2.5 animate-fadeIn shadow-[0_0_15px_rgba(16,185,129,0.2)]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-semibold">{saveSuccess}</span>
        </div>
      )}

      {/* Add / Edit Question Form */}
      <div className="p-6 sm:p-7 rounded-2xl bg-[#0c0e15] border border-[#c5a059]/40 shadow-[0_0_25px_rgba(197,160,89,0.15)] space-y-6 transition-all duration-300">
        <div className="flex items-center justify-between border-b border-[#c5a059]/30 pb-3">
          <h2 className="text-lg font-bold text-[#ffd700] font-cinzel tracking-wider flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#ffd700]" />
            <span>{editingId ? "Edit Problem Statement" : "Add New Problem Challenge"}</span>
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

        <form onSubmit={handleSaveQuestion} className="space-y-5">
          {/* Top Row: Title, Round, Difficulty */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-1.5 uppercase tracking-wider">
                Problem Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Optimized Power Grid Route Allocation"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-white text-xs font-mono focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-1.5 uppercase tracking-wider">
                Assigned Round
              </label>
              <select
                value={roundId}
                onChange={handleRoundChange}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-[#ffd700] text-xs font-cinzel font-bold focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
              >
                {rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (Level {r.order})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-1.5 uppercase tracking-wider">
                Difficulty Grade
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-white text-xs font-cinzel font-semibold focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
              >
                <option value="Easy">Easy (Foundation)</option>
                <option value="Medium">Medium (Intermediate)</option>
                <option value="Hard">Hard (Championship)</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-1.5 uppercase tracking-wider">
              Problem Description &amp; Specifications
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the problem statement, constraints, time/memory expectations, and requirements..."
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-slate-200 text-xs font-sans leading-relaxed focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
            />
          </div>

          {/* Code Variants with Buggy Code, Correct Logic Code, and Error Lines */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#e7ca7a] font-cinzel uppercase tracking-wider flex items-center gap-2">
                <span>Code Debugging Variants &amp; Error Specifications</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  {configCppEnabled && configJavaEnabled
                    ? "Both C++ & Java Active"
                    : configJavaEnabled
                    ? "Java Only Mode Active"
                    : "C++ Only Mode Active"}
                </span>
              </span>
              <a
                href="/admin/languages"
                className="text-[11px] font-cinzel text-cyan-400 hover:text-cyan-300 underline"
              >
                Configure Active Languages &rarr;
              </a>
            </div>

            {/* C++ Code Variant Card (Rendered if C++ is enabled or if both enabled) */}
            {(configCppEnabled || (!configCppEnabled && !configJavaEnabled)) && (
              <div className="rounded-xl border border-slate-800 bg-[#080a10] p-4 space-y-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded bg-[#0070f3] text-white text-[11px] font-mono font-bold tracking-wider uppercase shadow-sm">
                    C++ CODE VARIANT
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">GCC 15.0</span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 font-cinzel mb-1.5 uppercase">
                      BUGGY CODE (INITIAL)
                    </label>
                    <textarea
                      rows={6}
                      value={starterCpp}
                      onChange={(e) => setStarterCpp(e.target.value)}
                      placeholder="#include <iostream>&#10;using namespace std;&#10;&#10;int main() {&#10;    // Buggy code here&#10;    return 0;&#10;}"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#030406] border border-slate-800 text-slate-200 text-xs font-mono focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 focus:outline-none transition-all shadow-inner"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 font-cinzel mb-1.5 uppercase">
                      CORRECT CODE (For Logic)
                    </label>
                    <textarea
                      rows={6}
                      value={correctCpp}
                      onChange={(e) => setCorrectCpp(e.target.value)}
                      placeholder="#include <iostream>&#10;using namespace std;&#10;&#10;int main() {&#10;    // Correct reference code here&#10;    return 0;&#10;}"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#030406] border border-slate-800 text-slate-200 text-xs font-mono focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 focus:outline-none transition-all shadow-inner"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 font-cinzel mb-1.5 uppercase">
                    ERROR LINES (Comma-separated, use &quot;|&quot; for alternative fix lines e.g. 2, 5|14, 20)
                  </label>
                  <input
                    type="text"
                    value={errorLinesCpp}
                    onChange={(e) => setErrorLinesCpp(e.target.value)}
                    placeholder="e.g. 2, 5|14, 20"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#030406] border border-slate-800 text-cyan-300 text-xs font-mono focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 focus:outline-none transition-all shadow-inner"
                  />
                </div>
              </div>
            )}

            {/* Java Code Variant Card (Rendered if Java is enabled or if both enabled) */}
            {configJavaEnabled && (
              <div className="rounded-xl border border-slate-800 bg-[#080a10] p-4 space-y-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded bg-[#d97706] text-white text-[11px] font-mono font-bold tracking-wider uppercase shadow-sm">
                    JAVA CODE VARIANT
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">OpenJDK 25</span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 font-cinzel mb-1.5 uppercase">
                      BUGGY CODE (INITIAL)
                    </label>
                    <textarea
                      rows={6}
                      value={starterJava}
                      onChange={(e) => setStarterJava(e.target.value)}
                      placeholder="import java.util.*;&#10;&#10;public class Main {&#10;    public static void main(String[] args) {&#10;        // Buggy code here&#10;    }&#10;}"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#030406] border border-slate-800 text-slate-200 text-xs font-mono focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 focus:outline-none transition-all shadow-inner"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 font-cinzel mb-1.5 uppercase">
                      CORRECT CODE (For Logic)
                    </label>
                    <textarea
                      rows={6}
                      value={correctJava}
                      onChange={(e) => setCorrectJava(e.target.value)}
                      placeholder="import java.util.*;&#10;&#10;public class Main {&#10;    public static void main(String[] args) {&#10;        // Correct reference code here&#10;    }&#10;}"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#030406] border border-slate-800 text-slate-200 text-xs font-mono focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 focus:outline-none transition-all shadow-inner"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 font-cinzel mb-1.5 uppercase">
                    ERROR LINES (Comma-separated, use &quot;|&quot; for alternative fix lines e.g. 2, 5|14, 20)
                  </label>
                  <input
                    type="text"
                    value={errorLinesJava}
                    onChange={(e) => setErrorLinesJava(e.target.value)}
                    placeholder="e.g. 2, 5|14, 20"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#030406] border border-slate-800 text-amber-300 text-xs font-mono focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 focus:outline-none transition-all shadow-inner"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Points */}
          <div>
            <label className="block text-xs font-bold text-[#e7ca7a] font-cinzel mb-1.5 uppercase tracking-wider">
              Points Awarded
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={points}
              onChange={(e) => setPoints(parseInt(e.target.value) || 10)}
              className="w-32 px-3 py-2 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-[#ffd700] text-sm font-mono font-bold focus:border-[#ffd700] focus:ring-1 focus:ring-[#ffd700]/30 focus:outline-none transition-all shadow-inner"
            />
          </div>

          {/* Multi-TestCase Section */}
          <div className="space-y-6 pt-2">
            {/* Visible / Sample Test Cases */}
            <div className="p-5 rounded-2xl bg-[#0f121d] border border-[#c5a059]/30 space-y-4 shadow-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#c5a059]/20 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#ffd700] font-cinzel uppercase tracking-wider flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#ffd700]" />
                    <span>Visible / Sample Test Cases</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#c5a059]/20 text-[#ffd700] border border-[#ffd700]/40 font-mono font-bold">
                      {sampleTestCases.length} {sampleTestCases.length === 1 ? "Case" : "Cases"}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Public test cases visible to participants in the problem statement for instant testing.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addSampleTestCase}
                  className="self-start sm:self-auto text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Test Case
                </Button>
              </div>

              <div className="space-y-3.5">
                {sampleTestCases.map((tc, idx) => (
                  <div
                    key={tc.id || idx}
                    className="p-4 rounded-xl bg-[#06070a] border border-[#c5a059]/30 space-y-3 hover:border-[#c5a059]/60 transition-colors shadow-inner"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#ffd700] font-cinzel uppercase tracking-wider">
                        Sample Case #{idx + 1}
                      </span>
                      {sampleTestCases.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSampleTestCase(idx)}
                          className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 px-2 py-0.5 rounded border border-rose-500/30 hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" /> Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#e7ca7a] mb-1 font-cinzel">
                          Visible Input
                        </label>
                        <textarea
                          rows={2}
                          value={tc.input}
                          onChange={(e) => updateSampleTestCase(idx, "input", e.target.value)}
                          placeholder="Sample public input..."
                          className="w-full px-3 py-1.5 rounded-lg bg-[#0c0e15] border border-[#c5a059]/30 text-white text-xs font-mono focus:border-[#ffd700] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#e7ca7a] mb-1 font-cinzel">
                          Expected Output
                        </label>
                        <textarea
                          rows={2}
                          value={tc.expectedOutput}
                          onChange={(e) => updateSampleTestCase(idx, "expectedOutput", e.target.value)}
                          placeholder="Sample expected output..."
                          className="w-full px-3 py-1.5 rounded-lg bg-[#0c0e15] border border-[#c5a059]/30 text-emerald-300 text-xs font-mono focus:border-[#ffd700] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1 font-cinzel">
                        Explanation (Optional)
                      </label>
                      <input
                        type="text"
                        value={tc.explanation || ""}
                        onChange={(e) => updateSampleTestCase(idx, "explanation", e.target.value)}
                        placeholder="e.g. Because nums[0] + nums[1] == 9, we return [0, 1]."
                        className="w-full px-3 py-1.5 rounded-lg bg-[#0c0e15] border border-slate-700/80 text-slate-200 text-xs font-mono focus:border-[#ffd700] focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hidden Evaluation Test Cases */}
            <div className="p-5 rounded-2xl bg-[#140a0c] border border-rose-500/40 space-y-4 shadow-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-500/30 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-rose-300 font-cinzel uppercase tracking-wider flex items-center gap-2">
                    <Layers className="w-4 h-4 text-rose-400" />
                    <span>Hidden Test Cases (Private Evaluation)</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40 font-mono font-bold">
                      {hiddenTestCases.length} {hiddenTestCases.length === 1 ? "Case" : "Cases"}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Secret test cases evaluated automatically during official tournament submission.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={addHiddenTestCase}
                  className="self-start sm:self-auto text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Hidden Case
                </Button>
              </div>

              <div className="space-y-3.5">
                {hiddenTestCases.map((tc, idx) => (
                  <div
                    key={tc.id || idx}
                    className="p-4 rounded-xl bg-[#06070a] border border-rose-500/30 space-y-3 hover:border-rose-500/60 transition-colors shadow-inner"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-400 font-cinzel uppercase tracking-wider">
                        Hidden Case #{idx + 1}
                      </span>
                      {hiddenTestCases.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeHiddenTestCase(idx)}
                          className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 px-2 py-0.5 rounded border border-rose-500/30 hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" /> Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-rose-400 mb-1 font-cinzel">
                          Hidden Input (Test Cases)
                        </label>
                        <textarea
                          rows={2}
                          value={tc.input}
                          onChange={(e) => updateHiddenTestCase(idx, "input", e.target.value)}
                          placeholder="Secret test case input..."
                          className="w-full px-3 py-1.5 rounded-lg bg-[#0c0e15] border border-rose-500/40 text-white text-xs font-mono focus:border-rose-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-rose-400 mb-1 font-cinzel">
                          Hidden Output
                        </label>
                        <textarea
                          rows={2}
                          value={tc.expectedOutput}
                          onChange={(e) => updateHiddenTestCase(idx, "expectedOutput", e.target.value)}
                          placeholder="Secret expected output..."
                          className="w-full px-3 py-1.5 rounded-lg bg-[#0c0e15] border border-rose-500/40 text-white text-xs font-mono focus:border-rose-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="text-[11px] font-semibold text-slate-400 font-cinzel">
                        Case Points / Weight:
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={tc.weight !== undefined ? tc.weight : 100}
                        onChange={(e) =>
                          updateHiddenTestCase(idx, "weight", parseInt(e.target.value) || 0)
                        }
                        className="w-24 px-2 py-1 rounded bg-[#0c0e15] border border-rose-500/30 text-rose-300 text-xs font-mono font-bold focus:border-rose-400 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <Button
              type="submit"
              variant="cyan"
              size="md"
              disabled={isSubmitting}
              className="px-7 py-2.5 shadow-lg shadow-[#ffd700]/25 font-cinzel tracking-wider uppercase"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> SAVING...
                </>
              ) : editingId ? (
                <>
                  <Save className="w-4 h-4 mr-1.5" /> UPDATE QUESTION
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-1.5" /> ADD QUESTION
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      {/* Existing Questions List */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-[#ffd700] font-cinzel tracking-wider flex items-center gap-2">
          <Code2 className="w-5 h-5 text-[#ffd700]" />
          <span>Configured Questions</span>
        </h2>

        {questions.length === 0 ? (
          <p className="text-slate-400 font-sans text-sm">
            No questions added yet.
          </p>
        ) : (
          <div className="rounded-2xl bg-[#0c0e15] border border-[#c5a059]/30 overflow-hidden shadow-2xl backdrop-blur-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#131722] border-b border-[#c5a059]/30 text-[#e7ca7a] font-cinzel font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Title</th>
                    <th className="py-3.5 px-4">Round</th>
                    <th className="py-3.5 px-4">Difficulty</th>
                    <th className="py-3.5 px-4">Test Cases</th>
                    <th className="py-3.5 px-4">Points</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c5a059]/20 font-sans">
                  {questions.map((q) => {
                    const sampleCount = Array.isArray(q.sampleTestCases)
                      ? q.sampleTestCases.length
                      : q.visibleInput || q.visibleOutput
                      ? 1
                      : 0;
                    const hiddenCount = Array.isArray(q.hiddenTestCases)
                      ? q.hiddenTestCases.length
                      : q.hiddenInput || q.hiddenOutput
                      ? 1
                      : 0;

                    return (
                      <tr key={q.id} className="hover:bg-[#161c2a] transition-colors">
                        <td className="py-3.5 px-4 font-bold text-white max-w-xs truncate font-sans">
                          {q.title}
                        </td>
                        <td className="py-3.5 px-4 text-[#ffd700] font-cinzel font-semibold">
                          {q.roundName || (rounds.find((r) => r.id === q.roundId)?.name || "Round 1")}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold font-cinzel ${
                              q.difficulty === "Easy"
                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                : q.difficulty === "Medium"
                                ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                            }`}
                          >
                            {q.difficulty}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono">
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="text-[#ffd700] font-semibold">{sampleCount} Visible</span>
                            <span className="text-slate-600">|</span>
                            <span className="text-rose-400 font-semibold">{hiddenCount} Hidden</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#e7ca7a] font-bold font-mono">
                          {q.points || 10} pts
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditClick(q)}
                            className="px-3 py-1 text-xs"
                          >
                            <Edit2 className="w-3 h-3 mr-1" /> EDIT
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => handleDeleteQuestion(q)}
                            className="px-3 py-1 text-xs"
                          >
                            <Trash2 className="w-3 h-3 mr-1" /> DELETE
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* JSON Import Modal */}
      {isJsonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-3xl rounded-2xl bg-[#0c0e15] border border-[#ffd700]/50 shadow-[0_0_50px_rgba(255,215,0,0.25)] p-6 sm:p-7 space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#c5a059]/30 pb-3">
              <div className="flex items-center gap-2.5">
                <FileJson className="w-5 h-5 text-[#ffd700]" />
                <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#ffd700] tracking-wider uppercase">
                  Bulk Import Questions via JSON
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsJsonModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Template Download & Instructions */}
            <div className="p-4 rounded-xl bg-[#121624] border border-[#c5a059]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-cinzel font-bold text-[#ffd700]">
                  Official Question Schema Template
                </p>
                <p className="text-[11px] text-slate-300 font-sans">
                  Download a sample JSON file containing only the exact challenge fields: title, round, difficulty, description, buggy/correct code, error lines, points, and sample/hidden test cases.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadJsonTemplate}
                className="shrink-0"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" /> Download JSON Template
              </Button>
            </div>

            {/* Upload or Paste */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-cinzel font-bold text-slate-200">
                  Upload .json file or paste raw JSON below:
                </label>
                <label className="cursor-pointer text-[11px] font-cinzel font-bold text-[#ffd700] hover:underline flex items-center gap-1.5">
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Choose .json File</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleJsonFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {jsonFileName && (
                <p className="text-xs font-mono text-emerald-400 font-bold">
                  Loaded file: {jsonFileName}
                </p>
              )}

              <textarea
                value={jsonInput}
                onChange={(e) => parseAndValidateJson(e.target.value)}
                placeholder={`[\n  {\n    "title": "Problem Title",\n    "roundId": "round-1",\n    "roundName": "Round 1",\n    "difficulty": "Easy",\n    "description": "Problem description & specifications...",\n    "starterCode": { "java": "// Buggy code..." },\n    "correctCode": { "java": "// Correct code..." },\n    "errorLines": { "java": "6" },\n    "points": 10,\n    "sampleTestCases": [{ "input": "4", "expectedOutput": "Even", "explanation": "" }],\n    "hiddenTestCases": [{ "input": "7", "expectedOutput": "Odd", "weight": 100 }]\n  }\n]`}
                rows={9}
                className="w-full p-3 rounded-xl bg-[#06070a] border border-[#c5a059]/40 text-slate-100 font-mono text-xs focus:outline-none focus:border-[#ffd700] resize-y"
              />
            </div>

            {/* Error Banner */}
            {jsonParseError && (
              <div className="p-3.5 rounded-lg bg-rose-950/70 border border-rose-500/60 text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{jsonParseError}</span>
              </div>
            )}

            {/* Preview List */}
            {parsedQuestionsPreview.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-cinzel text-xs font-bold text-[#ffd700] uppercase tracking-wider">
                    Parsed Valid Questions ({parsedQuestionsPreview.length})
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono font-bold">
                    ✓ Ready for Registry Import
                  </span>
                </div>

                <div className="max-h-56 overflow-y-auto rounded-xl border border-[#c5a059]/30 bg-[#06070a] divide-y divide-slate-800">
                  {parsedQuestionsPreview.map((q, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-white flex items-center gap-2">
                          <span className="text-[#ffd700] font-mono">#{idx + 1}</span>
                          <span>{q.title}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[#121624] border border-[#c5a059]/40 text-[#ffd700] font-mono">
                            {q.difficulty || "Medium"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5 font-sans">
                          {q.description}
                        </p>
                      </div>
                      <div className="text-right shrink-0 font-mono text-[11px] text-slate-400 space-y-0.5">
                        <div>Points: <strong className="text-white">{q.points || 10}</strong></div>
                        <div>Sample Cases: <strong className="text-emerald-400">{q.sampleTestCases?.length ?? 0}</strong></div>
                        <div>Hidden Cases: <strong className="text-[#ffd700]">{q.hiddenTestCases?.length ?? 0}</strong></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#c5a059]/30">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsJsonModalOpen(false)}
                disabled={isImportingJson}
              >
                Cancel
              </Button>
              <button
                type="button"
                onClick={handleConfirmJsonImport}
                disabled={isImportingJson || parsedQuestionsPreview.length === 0}
                className={`btn-ww-primary !py-2.5 !px-6 text-xs font-cinzel font-bold tracking-wider rounded-lg flex items-center gap-2 shadow-[0_0_20px_rgba(255,215,0,0.4)] ${
                  parsedQuestionsPreview.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                {isImportingJson ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Importing Questions...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>CONFIRM &amp; IMPORT ({parsedQuestionsPreview.length}) QUESTIONS</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
