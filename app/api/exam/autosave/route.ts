import { NextResponse } from "next/server";
import { saveCodeDraft, getCodeDraft } from "@/lib/db-store";
import { validateSessionAsync } from "@/lib/session-lock";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { teamId, token, language, sourceCode, clientVersion, questionId } = body;

    if (!teamId || !token || !sourceCode || !language) {
      return NextResponse.json(
        { success: false, error: "Missing required draft parameters." },
        { status: 400 }
      );
    }

    const sessionCheck = await validateSessionAsync(teamId, token);
    if (!sessionCheck.allowed && sessionCheck.reason === "ALREADY_LOGGED_IN") {
      return NextResponse.json(
        { success: false, code: "ALREADY_LOGGED_IN", error: sessionCheck.message },
        { status: 409 }
      );
    }

    const existing = getCodeDraft(teamId, questionId);
    const newVersion = existing ? existing.version + 1 : (clientVersion || 1);

    saveCodeDraft({
      teamId,
      examId: "debugging-2k26",
      questionId,
      language,
      sourceCode,
      version: newVersion,
      updatedAt: Date.now(),
      savedBySessionId: token,
    });

    return NextResponse.json({
      success: true,
      message: "Code automatically saved to server.",
      version: newVersion,
      timestamp: Date.now(),
      serverTime: Date.now(),
      serverNow: Date.now(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Autosave failed." },
      { status: 500 }
    );
  }
}
