import { NextResponse } from "next/server";
import { executionQueue } from "@/lib/execution-queue";
import { validateSession } from "@/lib/session-lock";
import { getMasterConfigAsync, getTeamAsync, appStore } from "@/lib/db-store";

export async function POST(req: Request) {
  try {
    const config = await getMasterConfigAsync();

    // Check compiler global enablement
    if (!config.compiler.enabled) {
      return NextResponse.json(
        {
          success: false,
          error: "Online compiler service is temporarily disabled by event administrators.",
          result: {
            stdout: "",
            stderr: "Compiler currently offline for scheduled maintenance.",
            exitCode: 503,
            status: "provider_unavailable",
          },
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const { teamId, token, language, sourceCode, stdin, isFinalEvaluation } = body;

    if (!teamId || !language || !sourceCode) {
      return NextResponse.json(
        { success: false, error: "Team ID, language, and source code are required." },
        { status: 400 }
      );
    }

    // Check custom RUN enablement
    if (!isFinalEvaluation && !config.features.customRun) {
      return NextResponse.json(
        {
          success: false,
          error: "Custom run execution has been restricted by event administrator. You may only perform Final Submit.",
          result: {
            stdout: "",
            stderr: "Custom RUN is currently disabled by administrator policy.",
            exitCode: 403,
            status: "runtime_error",
          },
        },
        { status: 403 }
      );
    }

    // Language specific feature checks
    if (language === "cpp" && (!config.compiler.cppEnabled || !config.features.cppCompiler)) {
      return NextResponse.json(
        {
          success: false,
          error: "C++ compiler is currently disabled by administrator configuration.",
          result: {
            stdout: "",
            stderr: "C++ execution is disabled by event settings.",
            exitCode: 403,
            status: "runtime_error",
          },
        },
        { status: 403 }
      );
    }

    if (language === "java" && (!config.compiler.javaEnabled || !config.features.javaCompiler)) {
      return NextResponse.json(
        {
          success: false,
          error: "Java compiler is currently disabled by administrator configuration.",
          result: {
            stdout: "",
            stderr: "Java execution is disabled by event settings.",
            exitCode: 403,
            status: "runtime_error",
          },
        },
        { status: 403 }
      );
    }

    if (teamId) {
      if (!appStore.teams.has(teamId)) {
        await getTeamAsync(teamId);
      }
      const sessionCheck = validateSession(teamId, token || "");
      if (!sessionCheck.allowed && sessionCheck.reason === "ALREADY_LOGGED_IN") {
        return NextResponse.json(
          { success: false, code: "ALREADY_LOGGED_IN", error: sessionCheck.message },
          { status: 409 }
        );
      }
    }

    if (language !== "cpp" && language !== "java") {
      return NextResponse.json(
        { success: false, error: "Only C++ and Java are supported." },
        { status: 400 }
      );
    }

    const maxSize = (config.compiler.sourceCodeSizeLimitKb || 64) * 1024;
    if (sourceCode.length > maxSize) {
      return NextResponse.json(
        { success: false, error: `Source code size exceeds limit (${config.compiler.sourceCodeSizeLimitKb}KB).` },
        { status: 413 }
      );
    }

    // Submit to execution queue with dynamic timeout
    const timeout = config.compiler.executionTimeoutMs || 8000;
    const result = await executionQueue.enqueue(
      teamId,
      language,
      sourceCode,
      stdin || "",
      Boolean(isFinalEvaluation),
      timeout
    );

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Compilation failed.",
        result: {
          stdout: "",
          stderr: err.message,
          exitCode: 500,
          status: "provider_unavailable",
        },
      },
      { status: 500 }
    );
  }
}
