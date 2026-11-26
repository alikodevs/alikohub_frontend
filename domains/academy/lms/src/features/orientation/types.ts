/**
 * AlikoHub Academy — Mandatory Student Orientation Types
 * Source of Truth: Aliko_backend/apps/academy-service/src/orientation
 * WABON WAC 246-841A-440(2) & Req 11 (Non-Credit Prerequisite)
 */

export interface OrientationChecklistItemState {
  code?: string;
  itemKey?: string;
  itemCode?: string;
  key?: string;
  id?: string;
  title?: string;
  completed?: boolean;
  isCompleted?: boolean;
  checked?: boolean;
  done?: boolean;
  status?: string;
  completedAt?: string | null;
  instructorOnly?: boolean;
}

export interface OrientationStatus {
  cohortId: number;
  userId: string;
  orientationCompleted: boolean;
  orientationAttendedAt: string | null;
  lmsTutorialCompleted: boolean;
  netiquetteSigned: boolean;
  isCreditHour: boolean; // Always false — orientation is non-credited under WAC 246-841A-440
  items?: Record<string, boolean> | OrientationChecklistItemState[];
  checklist?: Record<string, boolean> | OrientationChecklistItemState[];
  checklistItems?: Record<string, boolean> | OrientationChecklistItemState[];
  orientationItems?: Record<string, boolean> | OrientationChecklistItemState[];
  completedItems?: string[];
}

export interface UpdateOrientationItemPayload {
  cohortId: number;
  itemKey: string;
  completed: boolean;
}

export interface OrientationChecklistDefinition {
  code: "O-1" | "O-2" | "O-3" | "O-4" | "O-5" | "O-6" | "O-7" | "O-8" | "O-9";
  title: string;
  description: string;
  instructorOnly?: boolean;
}

export const ORIENTATION_CHECKLIST_ITEMS: OrientationChecklistDefinition[] = [
  {
    code: "O-1",
    title: "Welcome session",
    description:
      "Live program welcome and orientation kickoff verified by your instructor or program administrator.",
    instructorOnly: true,
  },
  {
    code: "O-2",
    title: "Program overview & WABON compliance standards",
    description:
      "Review Washington State Board of Nursing (WAC 246-841A-440) training, 80% passing threshold, and 90-day cohort rules.",
  },
  {
    code: "O-3",
    title: "LMS navigation & platform tour",
    description:
      "Complete the guided tour of modules, lessons, unit discussions, quizzes, and progress tracking.",
  },
  {
    code: "O-4",
    title: "Active seat-time & attendance tracking rules",
    description:
      "Acknowledge active seat-time heartbeat monitoring and Week-1 enrollment census verification requirements.",
  },
  {
    code: "O-5",
    title: "Healthcare etiquette & HIPAA confidentiality",
    description:
      "Review patient privacy (PHI), professional communication, and clinical confidentiality standards.",
  },
  {
    code: "O-6",
    title: "Academic integrity & proctored exam rules",
    description:
      "Acknowledge identity verification, honor code attestation, and tab-focus monitoring policies for exams.",
  },
  {
    code: "O-7",
    title: "Skills lab & clinical training prerequisites",
    description:
      "Understand that all 28 core skills lab checkoffs must be passed prior to starting the 40-hour clinical rotation.",
  },
  {
    code: "O-8",
    title: "Technical readiness & support desk check",
    description:
      "Confirm browser, webcam, and internet readiness and note how to reach the Technical Support Desk.",
  },
  {
    code: "O-9",
    title: "Student handbook & enrollment policy acknowledgment",
    description:
      "Confirm receipt and understanding of the student handbook, grading rubric, and withdrawal/completion expectations.",
  },
];

export interface CompleteOrientationPayload {
  cohortId: number;
  orientationAttended: true;
  lmsTutorialCompleted: true;
  netiquetteSigned: true;
}

export interface OrientationRequirementItem {
  id: "orientationAttended" | "lmsTutorialCompleted" | "netiquetteSigned";
  title: string;
  subtitle: string;
  wabonReference: string;
  description: string;
  required: true;
}
