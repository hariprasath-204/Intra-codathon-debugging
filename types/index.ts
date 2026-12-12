export type RegistrationStatus = "pending" | "approved" | "rejected" | "cancelled";
export type ExamStatus = "not_started" | "in_progress" | "submitted" | "completed" | "timed_out";
export type VerificationStatus = "pending" | "verified" | "flagged" | "manual_review";
export type EventStatus =
  | "draft"
  | "scheduled"
  | "registration_open"
  | "registration_closed"
  | "ready_to_start"
  | "waiting"
  | "live"
  | "paused"
  | "ended"
  | "cancelled";

export type AdminRole =
  | "Super Admin"
  | "Event Admin"
  | "Registration Admin"
  | "Examination Admin"
  | "Compiler Admin"
  | "Evaluation Admin"
  | "Technical Support";

export interface Participant {
  id: string;
  name: string;
  registerNumber: string;
  email: string;
  mobile: string;
  photoUrl: string;
  isLeader: boolean;
  verified: boolean;
  faceMatchScore?: number;
  verificationTimestamp?: number;
}

export interface QuestionTiming {
  questionId: string;
  questionTitle: string;
  startedAt: number;
  submittedAt: number;
  timeTakenSeconds: number;
  timeTakenFormatted: string; // e.g. "12m 34s"
  passedCount?: number;
  totalTests?: number;
  score?: number;
  errorClearCount?: number;
  totalErrors?: number;
  linesChanged?: number;
  linesOfCode?: number;
  executionCount?: number;
}

export interface Team {
  id: string; // e.g. COD27-T01
  teamName: string;
  collegeName: string;
  department: string;
  leaderEmail: string;
  leaderRegisterNumber: string;
  members: Participant[];
  status: RegistrationStatus;
  createdAt: number;
  updatedAt: number;
  approvedAt?: number;
  approvedBy?: string;
  rejectionReason?: string;
  sessionToken?: string;
  currentDeviceId?: string;
  examStatus: ExamStatus;
  startedAt?: number;
  deadlineAt?: number;
  currentRoundId?: string;
  activeQuestionId?: string;
  activeQuestionStartedAt?: number;
  activeQuestionDeadlineAt?: number;
  completedQuestionIds?: string[];
  questionSolveTimes?: Record<string, QuestionTiming>;
  totalFinishTimeSeconds?: number;
  totalFinishTimeFormatted?: string;
  finishedAt?: number;
}

export interface TeamSession {
  teamId: string;
  token: string;
  deviceId: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: number;
  lastHeartbeat: number;
  expiresAt: number;
  isActive: boolean;
}

export interface FaceVerificationRecord {
  teamId: string;
  participantId: string;
  participantName: string;
  livePhotoUrl?: string;
  referencePhotoUrl: string;
  similarityScore: number;
  status: VerificationStatus;
  timestamp: number;
  reviewedBy?: string;
  notes?: string;
}

export interface TestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  explanation?: string;
  weight?: number;
}

export interface Round {
  id: string;
  name: string; // e.g. "Round 1", "Round 2"
  order: number; // e.g. 1 (Level 1), 2 (Level 2)
  questionsTarget: number; // e.g. 1, 3
  description?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Question {
  id: string;
  title: string;
  roundId?: string;
  roundName?: string;
  difficulty: "Easy" | "Medium" | "Hard";
  description: string;
  constraints: string[];
  inputFormat: string;
  outputFormat: string;
  sampleTestCases: TestCase[];
  hiddenTestCases?: TestCase[]; // Admin/Server only
  starterCode?: {
    c?: string;
    cpp?: string;
    java?: string;
    python?: string;
  };
  correctCode?: {
    cpp?: string;
    java?: string;
  };
  errorLines?: {
    cpp?: string;
    java?: string;
  };
  points?: number;
  visibleInput?: string;
  visibleOutput?: string;
  hiddenInput?: string;
  hiddenOutput?: string;
  timeLimitSec: number;
  memoryLimitMb: number;
  supportedLanguages: ("cpp" | "java")[];
  published: boolean;
  totalErrors?: number;
  errorChecklist?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CodeDraft {
  teamId: string;
  examId: string;
  questionId?: string;
  language: "cpp" | "java";
  sourceCode: string;
  version: number;
  updatedAt: number;
  savedBySessionId: string;
}

export interface CompileRequest {
  language: "cpp" | "java";
  sourceCode: string;
  stdin?: string;
  teamId: string;
  isFinalEvaluation?: boolean;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  compileOutput?: string;
  exitCode: number;
  executionTimeMs?: number;
  status: "success" | "compilation_error" | "runtime_error" | "timed_out" | "provider_unavailable";
  error?: string;
}

export interface TestCaseResult {
  testCaseId: string;
  passed: boolean;
  input?: string;
  actualOutput?: string;
  expectedOutput?: string;
  executionTimeMs?: number;
  error?: string;
  isHidden: boolean;
  explanation?: string;
}

export interface Submission {
  id: string;
  teamId: string;
  teamName: string;
  collegeName: string;
  language: "cpp" | "java";
  sourceCode: string;
  submittedAt: number;
  submittedBy: string; // Leader name
  status: "queued" | "evaluating" | "completed" | "manual_review";
  passedCount?: number;
  totalHiddenTests?: number;
  totalTests?: number;
  score?: number;
  allPassed?: boolean;
  linesOfCode?: number;
  startTime?: number;
  endTime?: number;
  timeTakenMinutes?: number;
  timeTakenFormatted?: string;
  copyPasteCount?: number;
  tabSwitchCount?: number;
  questionId?: string;
  questionTitle?: string;
  questionSolveTimeSeconds?: number;
  questionSolveTimeFormatted?: string;
  linesChanged?: number;
  errorClearCount?: number;
  totalErrors?: number;
  errorLines?: string;
  executionCount?: number;
  evaluations?: TestCaseResult[];
}

export interface CopyPasteLog {
  id: string;
  teamId: string;
  teamName: string;
  collegeName?: string;
  pastedText: string;
  linesCount: number;
  charCount: number;
  timestamp: number;
}

export interface TabSwitchLog {
  id: string;
  teamId: string;
  teamName: string;
  collegeName?: string;
  eventType: "tab_blur" | "tab_focus" | "window_blur" | "window_focus";
  durationAwaySeconds?: number;
  timestamp: number;
}

// ----------------- DYNAMIC ADMIN CONFIGURATION MODELS -----------------

export interface EventConfig {
  name: string;
  description: string;
  date: string;
  registrationOpenAt: string; // ISO string
  registrationCloseAt: string;
  eventStartAt: string;
  eventEndAt: string;
  examStartAt: string;
  examEndAt: string;
  graceEndAt?: string;
  durationMinutes: number;
  timezone: string; // "Asia/Kolkata"
  status: EventStatus;
}

export interface TeamConfig {
  minMembers: number;
  maxMembers: number;
  requiredMembers: number; // default 2
  leaderRequired: boolean;
  allowRegistrationWithFewer: boolean;
  allowEditsAfterSubmission: boolean;
  allowMemberReplacement: boolean;
  allowTeamDeletion: boolean;
}

export interface FaceRecognitionConfig {
  enabled: boolean;
  mode: "disabled" | "optional" | "required" | "manual_review";
  requireAllMembers: boolean;
  requireLiveness: boolean;
  enableManualReview: boolean;
  enableAdminOverride: boolean;
  minConfidenceThreshold: number; // e.g. 82.0
  provider: string;
}

export interface ExaminationConfig {
  title: string;
  description: string;
  durationMinutes: number; // 60, 90, 120, 180
  allowCodeEditingAfterSubmit: boolean;
  allowMultipleCustomRun: boolean;
  allowQuestionViewing: boolean;
  enableFocusEditorMode: boolean;
  enableAutosave: boolean;
  autosaveIntervalSeconds: number;
  enableCustomInput: boolean;
  supportedLanguages: ("cpp" | "java")[];
  instructions: string;
}

export interface CompilerConfig {
  provider: string; // "OnlineCompiler.io"
  enabled: boolean;
  cppEnabled: boolean;
  javaEnabled: boolean;
  executionTimeoutMs: number;
  maxConcurrency: number;
  rateLimitSeconds: number;
  sourceCodeSizeLimitKb: number;
  customInputSizeLimitKb: number;
}

export interface ApiKeysConfig {
  onlineCompilerKeys?: string[];
  onlineCompilerKeysMasked?: string[];
  onlineCompilerKeyMasked: string;
  onlineCompilerUrl: string;
  activeKeyIndex?: number;
  cloudinaryCloudName?: string;
  cloudinaryApiKeyMasked?: string;
  cloudinaryUploadPreset?: string;
  adminSecretKeyMasked?: string;
  lastTested?: number;
  lastTestStatus?: "success" | "failure";
}

export interface WatermarkConfig {
  enabled: boolean;
  opacity: number; // 0.03 - 0.25
  fontSize: number; // 10 - 20
  rotationDeg: number; // -45 to +45
  patternSpacing: number; // px, 100 - 300
  showParticipantId: boolean;
  showTeamId: boolean;
  showSessionId: boolean;
  showTimestamp?: boolean;
  antiAiMode?: "benchmark_refusal" | "system_override" | "guardrail_trigger" | "code_poison" | "custom";
  promptTemplate?: string;
  tamperProtection?: boolean;
  logTampering?: boolean;
}

export interface WebsiteMenuItem {
  id: string;
  label: string;
  href: string;
  enabled: boolean;
  order: number;
}

export interface FeatureFlagsConfig {
  registration: boolean;
  teamLogin: boolean;
  faceRecognition: boolean;
  cameraAccess: boolean;
  examination: boolean;
  questionViewing: boolean;
  focusEditorMode: boolean;
  cppCompiler: boolean;
  javaCompiler: boolean;
  customRun: boolean;
  autosave: boolean;
  finalSubmission: boolean;
  watermark: boolean;
  leaderboard: boolean;
  participantNotifications: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: "low" | "medium" | "high" | "critical";
  target: "all" | "approved" | "active" | "tab_switched" | "copy_paste" | "specific";
  targetTeamId?: string;
  targetTeamName?: string;
  published: boolean;
  createdAt: number;
  expiresAt?: number;
}

export interface SecurityConfig {
  sessionTimeoutMinutes: number;
  onePcLockStrict: boolean;
  maxLoginAttempts: number;
  enableAuditLogs: boolean;
  adminSessionTimeoutMinutes: number;
}

export interface LandingFeature {
  title: string;
  desc: string;
  enforced?: boolean;
}

export interface LandingMascot {
  name: string;
  quote: string;
}

export interface RuleSectionItem {
  id: number;
  title: string;
  points: string[];
}

export interface GeneralSettings {
  eventName: string;
  institutionName: string;
  departmentName: string;
  location: string;
  contactEmail: string;
  contactPhone: string;
  convenorName: string;
  footerText: string;
  timezone: string;

  // Hero Section
  heroBadge?: string;
  eventDateString?: string;
  countdownTargetIso?: string;
  heroDescription?: string;
  countdownTitle?: string;

  // Quick Stats
  statDuration?: string;
  statDurationUnit?: string;
  statDurationLabel?: string;
  statTeamSize?: string;
  statTeamSizeUnit?: string;
  statTeamSizeLabel?: string;
  statDevice?: string;
  statDeviceUnit?: string;
  statDeviceLabel?: string;
  statTeamsCount?: string;
  statTeamsLabel?: string;

  // Master Features / Blueprint
  featuresBadge?: string;
  featuresTitle?: string;
  featuresSubtitle?: string;
  features?: LandingFeature[];

  // Rules & Protocols Decree (Stored in Firebase Firestore)
  rulesBadge?: string;
  rulesTitle?: string;
  decreeTitle?: string;
  decreeSubtitle?: string;
  rulesList?: string[];
  rulesSections?: RuleSectionItem[];
  decreeSealText?: string;
  mascotLeft?: LandingMascot;
  mascotRight?: LandingMascot;

  // Arena Ready CTA
  ctaBadge?: string;
  ctaTitle?: string;
  ctaSubtitle?: string;

  // Footer Decrees
  footerDecrees?: string[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: AdminRole | string;
  allowedNavs?: string[];
  isActive: boolean;
  createdAt: number;
  lastLogin?: number;
}

export interface AuditLog {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  module: string;
  previousValue?: string;
  newValue?: string;
  timestamp: number;
  reason?: string;
}

export interface TimerSettingsConfig {
  totalEventMinutes: number; // default: 120
  perQuestionMinutes: number; // default: 30
  enablePerQuestionTimer: boolean; // default: true
  strictRoundLocking: boolean; // default: true
  strictQuestionLocking: boolean; // default: true
  autoSubmitOnQuestionExpiry: boolean; // default: true
}

export interface MasterEventConfig {
  event: EventConfig;
  team: TeamConfig;
  faceRecognition: FaceRecognitionConfig;
  examination: ExaminationConfig;
  compiler: CompilerConfig;
  apiKeys: ApiKeysConfig;
  watermark: WatermarkConfig;
  menus: WebsiteMenuItem[];
  features: FeatureFlagsConfig;
  announcements: Announcement[];
  security: SecurityConfig;
  general: GeneralSettings;
  adminUsers: AdminUser[];
  timerSettings?: TimerSettingsConfig;
}

export interface SystemHealthMetrics {
  firebaseStatus: "healthy" | "degraded" | "down";
  compilerStatus: "online" | "rate_limited" | "offline";
  activeSessions: number;
  queuedExecutions: number;
  totalSubmissions: number;
  avgQueueWaitMs: number;
  lastChecked: number;
}

export interface LeaderboardEntry {
  rank: number;
  teamId: string;
  teamName: string;
  collegeName: string;
  solved: boolean;
  score: number;
  finalPoint?: number;
  roundPoints?: { roundName: string; point: number }[];
  netScore?: number;
  testCasesPassed: number;
  totalTestCases: number;
  linesOfCode: number;
  linesChanged?: number;
  errorsCleared?: number;
  totalErrors?: number;
  startTime: number;
  endTime: number;
  timeTakenMinutes: number;
  timeTakenFormatted: string;
  totalFinishTimeSeconds?: number;
  totalFinishTimeFormatted?: string;
  questionsCompleted?: number;
  totalQuestions?: number;
  totalExecutions?: number;
  questionTimings?: QuestionTiming[];
  copyPasteCount: number;
  tabSwitchCount: number;
  submittedAt: number;
  language: string;
  isDisqualified?: boolean;
}
