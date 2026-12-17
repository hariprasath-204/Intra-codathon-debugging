import { ExecutionResult } from "@/types";

const API_URL = process.env.ONLINECOMPILER_API_URL || "https://api.onlinecompiler.io/api/v2/piston/execute";
const DEFAULT_KEY = process.env.ONLINECOMPILER_API_KEY || "98e73ee5a4a2455165b2e2a64f5929d9";

function sanitizeKey(k?: string): string {
  if (!k) return DEFAULT_KEY;
  const trimmed = k.trim();
  if (!trimmed || trimmed === "your_onlinecompiler_api_key_here") {
    return DEFAULT_KEY;
  }
  return trimmed;
}

// Array format of API keys for OnlineCompiler.io
let configuredApiKeys: string[] = [];

if (process.env.ONLINECOMPILER_API_KEYS) {
  configuredApiKeys = process.env.ONLINECOMPILER_API_KEYS.split(",")
    .map((k) => sanitizeKey(k))
    .filter(Boolean);
}

if (configuredApiKeys.length === 0) {
  const envKey = process.env.ONLINECOMPILER_API_KEY;
  configuredApiKeys = [sanitizeKey(envKey)];
}

let activeKeyIndex = 0;

export function maskApiKey(key: string): string {
  if (!key || key.length < 10) return "••••••••••••";
  return key.slice(0, 8) + "••••••••••••••••••••••••" + key.slice(-6);
}

export function getOnlineCompilerKeys(): string[] {
  return [...configuredApiKeys];
}

export function setOnlineCompilerKeys(keys: string[]): void {
  if (Array.isArray(keys) && keys.length > 0) {
    const valid = keys.map((k) => sanitizeKey(k)).filter(Boolean);
    if (valid.length > 0) {
      configuredApiKeys = valid;
      if (activeKeyIndex >= configuredApiKeys.length) {
        activeKeyIndex = 0;
      }
    }
  }
}

export function getActiveKeyIndex(): number {
  return activeKeyIndex;
}

export function setActiveKeyIndex(idx: number): void {
  if (idx >= 0 && idx < configuredApiKeys.length) {
    activeKeyIndex = idx;
  }
}

export async function executeCodeOnProvider(
  language: "cpp" | "java",
  sourceCode: string,
  stdin: string = "",
  timeoutMs: number = 8000
): Promise<ExecutionResult> {
  const isJava = language === "java";
  let fileName = "main.cpp";
  if (isJava) {
    const classMatch = sourceCode.match(/public\s+class\s+([A-Za-z0-9_]+)/);
    fileName = classMatch ? `${classMatch[1]}.java` : "Main.java";
  }
  const langKey = isJava ? "java" : "cpp";

  const payload = {
    language: langKey,
    version: "*",
    files: [
      {
        name: fileName,
        content: sourceCode,
      },
    ],
    stdin: stdin || "",
    compile_timeout: 10000,
    run_timeout: Math.max(3000, timeoutMs),
  };

  const totalKeys = configuredApiKeys.length;
  let attempts = 0;

  // Multi-key round-robin distribution + silent automatic background failover loop
  while (attempts < totalKeys) {
    const keyIndex = activeKeyIndex % configuredApiKeys.length;
    const currentKey = configuredApiKeys[keyIndex];
    activeKeyIndex = (keyIndex + 1) % configuredApiKeys.length;
    attempts++;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs + 4000);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: currentKey,
          "x-api-key": currentKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timer);

      // Rotate silently on any auth, quota, rate-limit, or server error
      if (!res.ok) {
        console.warn(
          `[OnlineCompiler] Key #${keyIndex + 1} (${maskApiKey(currentKey)}) failed (HTTP ${res.status}). Silently switching to next key...`
        );
        if (attempts < totalKeys) {
          continue;
        }
        return {
          stdout: "",
          stderr: "Execution service is temporarily busy. Please try again in a moment.",
          exitCode: res.status,
          status: "provider_unavailable",
          error: "Execution service temporarily unavailable.",
        };
      }

      const data = await res.json();

      // Check if response body indicates rate limit, quota exceeded, or invalid/unauthorized key
      const msgLower = typeof data?.message === "string" ? data.message.toLowerCase() : "";
      if (
        msgLower &&
        (msgLower.includes("rate limit") ||
          msgLower.includes("quota") ||
          msgLower.includes("limit reached") ||
          msgLower.includes("invalid") ||
          msgLower.includes("unauthorized") ||
          msgLower.includes("forbidden") ||
          msgLower.includes("expired") ||
          msgLower.includes("api key"))
      ) {
        console.warn(
          `[OnlineCompiler] Key #${keyIndex + 1} (${maskApiKey(currentKey)}) rejected in response body (${data.message}). Silently switching to next key...`
        );
        if (attempts < totalKeys) {
          continue;
        }
        return {
          stdout: "",
          stderr: "Execution service is temporarily busy. Please try again in a moment.",
          exitCode: 503,
          status: "provider_unavailable",
          error: "Execution service temporarily unavailable.",
        };
      }

      // Check for compilation failure
      if (data.compile && data.compile.code !== 0) {
        return {
          stdout: data.compile.stdout || "",
          stderr: data.compile.stderr || data.compile.output || "Compilation error",
          compileOutput: data.compile.output || data.compile.stderr,
          exitCode: data.compile.code || 1,
          status: "compilation_error",
          executionTimeMs: data.compile.wall_time || 0,
        };
      }

      // Check run result
      const run = data.run || {};
      const stdout = run.stdout || "";
      const stderr = run.stderr || run.message || "";
      const exitCode = run.code !== undefined ? run.code : 0;
      const executionTimeMs = run.wall_time || run.cpu_time || 0;

      let status: ExecutionResult["status"] = "success";
      if (
        run.status === "TO" ||
        run.signal === "SIGKILL" ||
        run.signal === "SIGXCPU" ||
        exitCode === 124 ||
        exitCode === 137
      ) {
        status = "timed_out";
      } else if (exitCode !== 0 || (stderr && !stdout)) {
        status = "runtime_error";
      }

      return {
        stdout,
        stderr: status === "timed_out" && !stderr ? `Execution timed out after ${timeoutMs}ms limit.` : stderr,
        exitCode,
        status,
        executionTimeMs,
      };
    } catch (err: any) {
      clearTimeout(timer);
      console.warn(
        `[OnlineCompiler] Key #${keyIndex + 1} (${maskApiKey(currentKey)}) request error (${err?.message || "unknown"}). Silently switching to next key...`
      );
      if (attempts < totalKeys) {
        continue;
      }
      if (err.name === "AbortError") {
        return {
          stdout: "",
          stderr: `Execution timed out after ${timeoutMs}ms limit.`,
          exitCode: 124,
          status: "timed_out",
          error: "Execution timed out.",
        };
      }
      return {
        stdout: "",
        stderr: "Execution service is temporarily busy. Please try again in a moment.",
        exitCode: 503,
        status: "provider_unavailable",
        error: "Execution service temporarily unavailable.",
      };
    }
  }

  // Fallback if all keys in array were exhausted
  return {
    stdout: "",
    stderr: "Execution service is temporarily busy. Please try again in a moment.",
    exitCode: 503,
    status: "provider_unavailable",
    error: "Execution service temporarily unavailable.",
  };
}
