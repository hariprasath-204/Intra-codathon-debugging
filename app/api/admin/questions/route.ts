import { NextResponse } from "next/server";
import {
  getAllQuestionsAsync,
  getActiveQuestionAsync,
  saveQuestionAsync,
  deleteQuestionAsync,
  recordAuditLog,
} from "@/lib/db-store";
import { Question } from "@/types";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    const allQuestions = await getAllQuestionsAsync();
    const activeQuestion = await getActiveQuestionAsync();

    if (id) {
      const found = allQuestions.find((q) => q.id === id);
      return NextResponse.json({
        success: true,
        question: found || activeQuestion,
        questions: allQuestions,
      });
    }

    return NextResponse.json({
      success: true,
      question: activeQuestion,
      questions: allQuestions,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to load questions from database." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // ACTION: BULK IMPORT QUESTIONS VIA JSON
    if (body.action === "import_json" || Array.isArray(body.questions)) {
      const questionsToImport = Array.isArray(body.questions)
        ? body.questions
        : Array.isArray(body)
        ? body
        : [];

      if (questionsToImport.length === 0) {
        return NextResponse.json(
          { success: false, error: "No questions provided in JSON import." },
          { status: 400 }
        );
      }

      const existingQuestions = await getAllQuestionsAsync();
      const existingIds = new Set(existingQuestions.map((q) => q.id));
      const savedList: Question[] = [];

      for (let i = 0; i < questionsToImport.length; i++) {
        const item = questionsToImport[i];
        if (!item.title?.trim() || !item.description?.trim()) {
          continue; // Skip invalid entries
        }

        let qId = item.id?.trim() || `q-${Date.now()}-${i + 1}`;
        if (existingIds.has(qId) && !item.id) {
          qId = `q-${Date.now()}-${i + 1}-${Math.random().toString(36).substring(2, 6)}`;
        }
        existingIds.add(qId);

        // Normalize test cases
        let sCases = Array.isArray(item.sampleTestCases) ? item.sampleTestCases : [];
        if (sCases.length === 0 && (item.visibleInput || item.visibleOutput)) {
          sCases = [{
            id: `s-${Date.now()}-${i}-1`,
            input: String(item.visibleInput || "").trim(),
            expectedOutput: String(item.visibleOutput || "").trim(),
            isHidden: false,
          }];
        }
        sCases = sCases.map((sc: any, scIdx: number) => ({
          id: sc.id || `s-${Date.now()}-${i}-${scIdx + 1}`,
          input: String(sc.input !== undefined ? sc.input : "").trim(),
          expectedOutput: String(sc.expectedOutput !== undefined ? sc.expectedOutput : "").trim(),
          explanation: sc.explanation || "",
          isHidden: false,
        }));

        let hCases = Array.isArray(item.hiddenTestCases) ? item.hiddenTestCases : [];
        if (hCases.length === 0 && (item.hiddenInput || item.hiddenOutput)) {
          hCases = [{
            id: `h-${Date.now()}-${i}-1`,
            input: String(item.hiddenInput || "").trim(),
            expectedOutput: String(item.hiddenOutput || "").trim(),
            weight: 100,
            isHidden: true,
          }];
        }
        hCases = hCases.map((hc: any, hcIdx: number) => ({
          id: hc.id || `h-${Date.now()}-${i}-${hcIdx + 1}`,
          input: String(hc.input !== undefined ? hc.input : "").trim(),
          expectedOutput: String(hc.expectedOutput !== undefined ? hc.expectedOutput : "").trim(),
          weight: Number(hc.weight) || 100,
          isHidden: true,
        }));

        const starterCode = {
          cpp: item.starterCode?.cpp ? String(item.starterCode.cpp) : "",
          java: item.starterCode?.java ? String(item.starterCode.java) : "",
        };
        const correctCode = {
          cpp: item.correctCode?.cpp ? String(item.correctCode.cpp) : "",
          java: item.correctCode?.java ? String(item.correctCode.java) : "",
        };
        const errorLines = {
          cpp: item.errorLines?.cpp ? String(item.errorLines.cpp) : "",
          java: item.errorLines?.java ? String(item.errorLines.java) : "",
        };
        const activeErrorLine = errorLines.java || errorLines.cpp || "";
        const computedErrorCount =
          activeErrorLine.split(",").map((s: string) => s.trim()).filter(Boolean).length || 2;

        const newQ: Question = {
          id: qId,
          title: item.title.trim(),
          roundId: item.roundId || "round-1",
          roundName: item.roundName || "Round 1",
          difficulty: item.difficulty || "Easy",
          description: item.description.trim(),
          constraints: [],
          inputFormat: "",
          outputFormat: "",
          sampleTestCases: sCases,
          hiddenTestCases: hCases,
          starterCode,
          correctCode,
          errorLines,
          totalErrors: Number(item.totalErrors) || computedErrorCount,
          points: Number(item.points) || 10,
          visibleInput: sCases[0]?.input || "",
          visibleOutput: sCases[0]?.expectedOutput || "",
          hiddenInput: hCases[0]?.input || "",
          hiddenOutput: hCases[0]?.expectedOutput || "",
          timeLimitSec: 2,
          memoryLimitMb: 256,
          supportedLanguages: ["cpp", "java"],
          published: item.published !== undefined ? Boolean(item.published) : true,
          createdAt: Date.now() + i,
          updatedAt: Date.now() + i,
        };

        await saveQuestionAsync(newQ);
        savedList.push(newQ);
      }

      recordAuditLog({
        adminId: "super-admin",
        adminName: "Administrator",
        action: `Bulk Import ${savedList.length} Questions`,
        module: "question_management",
        newValue: JSON.stringify({ count: savedList.length, questionIds: savedList.map((q) => q.id) }),
        reason: "Administrator imported questions via JSON document",
      });

      const refreshed = await getAllQuestionsAsync();

      return NextResponse.json({
        success: true,
        message: `Successfully imported ${savedList.length} questions from JSON!`,
        count: savedList.length,
        questions: refreshed,
      });
    }

    const {
      id,
      title,
      difficulty,
      description,
      constraints,
      inputFormat,
      outputFormat,
      sampleTestCases,
      hiddenTestCases,
      timeLimitSec,
      memoryLimitMb,
      published,
    } = body;

    if (!title?.trim() || !description?.trim()) {
      return NextResponse.json(
        { success: false, error: "Question title and description are required." },
        { status: 400 }
      );
    }

    const questionId = id?.trim() || `q-${Date.now()}`;

    // Normalize constraints array
    let parsedConstraints: string[] = [];
    if (Array.isArray(constraints)) {
      parsedConstraints = constraints.map((c) => String(c).trim()).filter(Boolean);
    } else if (typeof constraints === "string") {
      parsedConstraints = constraints
        .split("\n")
        .map((c) => c.trim())
        .filter(Boolean);
    }

    const isPublished = published !== undefined ? Boolean(published) : true;

    // If explicitly requested to unpublish others (single-question mode)
    if (isPublished && body.unpublishOthers === true) {
      const all = await getAllQuestionsAsync();
      for (const other of all) {
        if (other.id !== questionId && other.published) {
          other.published = false;
          await saveQuestionAsync(other);
        }
      }
    }

    // Normalize sample & hidden test cases
    let finalSampleTestCases = Array.isArray(sampleTestCases) ? sampleTestCases : [];
    if (finalSampleTestCases.length === 0 && (body.visibleInput !== undefined || body.visibleOutput !== undefined)) {
      finalSampleTestCases = [
        {
          id: `sample-${Date.now()}-1`,
          input: (body.visibleInput || "").trim(),
          expectedOutput: (body.visibleOutput || "").trim(),
          isHidden: false,
        },
      ];
    }

    let finalHiddenTestCases = Array.isArray(hiddenTestCases) ? hiddenTestCases : [];
    if (finalHiddenTestCases.length === 0 && (body.hiddenInput !== undefined || body.hiddenOutput !== undefined) && (body.hiddenInput || body.hiddenOutput)) {
      finalHiddenTestCases = [
        {
          id: `hidden-${Date.now()}-1`,
          input: (body.hiddenInput || "").trim(),
          expectedOutput: (body.hiddenOutput || "").trim(),
          isHidden: true,
          weight: 100,
        },
      ];
    }

    const updatedQuestion: Question = {
      id: questionId,
      title: title.trim(),
      roundId: body.roundId || "",
      roundName: body.roundName || "",
      difficulty: difficulty || "Medium",
      description: description.trim(),
      constraints: parsedConstraints.length > 0 ? parsedConstraints : ["Time Limit: 2.0s", "Memory Limit: 256MB"],
      inputFormat: (inputFormat || "").trim(),
      outputFormat: (outputFormat || "").trim(),
      sampleTestCases: finalSampleTestCases,
      hiddenTestCases: finalHiddenTestCases,
      starterCode: body.starterCode || {},
      correctCode: body.correctCode || {},
      errorLines: body.errorLines || {},
      totalErrors: Number(body.totalErrors) || undefined,
      errorChecklist: Array.isArray(body.errorChecklist) ? body.errorChecklist : [],
      points: Number(body.points) || 10,
      visibleInput: body.visibleInput !== undefined ? body.visibleInput : finalSampleTestCases[0]?.input || "",
      visibleOutput: body.visibleOutput !== undefined ? body.visibleOutput : finalSampleTestCases[0]?.expectedOutput || "",
      hiddenInput: body.hiddenInput !== undefined ? body.hiddenInput : finalHiddenTestCases[0]?.input || "",
      hiddenOutput: body.hiddenOutput !== undefined ? body.hiddenOutput : finalHiddenTestCases[0]?.expectedOutput || "",
      timeLimitSec: Number(timeLimitSec) || 2,
      memoryLimitMb: Number(memoryLimitMb) || 256,
      supportedLanguages: ["cpp", "java"],
      published: isPublished,
      createdAt: body.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    // Save directly to Firebase Firestore
    await saveQuestionAsync(updatedQuestion);

    // Record audit log
    recordAuditLog({
      adminId: body.adminId || "super-admin",
      adminName: body.adminName || "Administrator",
      action: `Save Question '${updatedQuestion.title}'`,
      module: "question_management",
      newValue: JSON.stringify({ id: updatedQuestion.id, title: updatedQuestion.title, published: isPublished }),
      reason: "Administrator updated question suite in Control Center",
    });

    const refreshedList = await getAllQuestionsAsync();

    return NextResponse.json({
      success: true,
      message: `Question '${updatedQuestion.title}' successfully saved to Firebase Firestore!`,
      question: updatedQuestion,
      questions: refreshedList,
    });
  } catch (err: any) {
    console.error("Save question error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update question in Firestore." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const id = searchParams.get("id") || body.id;

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Question ID is required for deletion." },
        { status: 400 }
      );
    }

    await deleteQuestionAsync(id);

    const refreshedList = await getAllQuestionsAsync();
    const active = await getActiveQuestionAsync();

    return NextResponse.json({
      success: true,
      message: "Question deleted successfully.",
      question: active,
      questions: refreshedList,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete question." },
      { status: 500 }
    );
  }
}
