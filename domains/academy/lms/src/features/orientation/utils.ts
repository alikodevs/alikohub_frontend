import type {
  OrientationChecklistItemState,
  OrientationStatus,
} from "./types";
import type { HealthCohortScheduleResponse } from "@/types/academy";

export type OrientationCode = string;

/**
 * Normalize orientation checklist identifiers (e.g. "O2", "0-2", "o-2") into canonical "O-N" codes.
 */
export const normalizeOrientationCode = (raw: string): string => {
  const trimmed = raw.trim().toUpperCase();
  const match = trimmed.match(/^(?:O|0)[-.\s_:]?([1-9]\d*)$/);
  return match ? `O-${match[1]}` : trimmed;
};

const getRawChecklistEntryCode = (
  entry?: OrientationChecklistItemState | null,
): string => {
  if (!entry) return "";
  return String(
    entry.key || entry.code || entry.itemKey || entry.itemCode || entry.id || "",
  );
};

const applyChecklistSource = (
  target: Record<string, boolean>,
  source?: Record<string, boolean> | OrientationChecklistItemState[] | null,
) => {
  if (!source) return;
  if (Array.isArray(source)) {
    source.forEach((it) => {
      if (typeof it === "string") {
        target[normalizeOrientationCode(it)] = true;
        return;
      }
      const rawCode = getRawChecklistEntryCode(it);
      if (rawCode) {
        const val =
          it.completed ??
          it.isCompleted ??
          it.checked ??
          it.done ??
          (it.status ? String(it.status).toUpperCase() === "COMPLETED" : false);
        target[normalizeOrientationCode(rawCode)] = Boolean(val);
      }
    });
    return;
  }

  if (typeof source === "object") {
    Object.entries(source).forEach(([k, v]) => {
      target[normalizeOrientationCode(k)] = Boolean(v);
    });
  }
};

/**
 * Extract a normalized map of `{ "O-1": boolean, ... }` from a backend OrientationStatus payload.
 */
export const extractOrientationChecklistMap = (
  status?: OrientationStatus | null,
): Record<string, boolean> => {
  const result: Record<string, boolean> = {};
  if (!status) return result;

  applyChecklistSource(result, status.checklist);
  applyChecklistSource(result, status.orientationChecklist);
  applyChecklistSource(result, status.checklistItems);
  applyChecklistSource(result, status.orientationItems);
  applyChecklistSource(result, status.items);

  if (Array.isArray(status.completedItems)) {
    status.completedItems.forEach((code) => {
      result[normalizeOrientationCode(String(code))] = true;
    });
  }

  if (status.orientationCompleted) {
    Object.keys(result).forEach((code) => {
      result[code] = true;
    });
  } else {
    if (status.orientationAttendedAt && result["O-1"] === undefined) {
      result["O-1"] = true;
    }
    if (status.lmsTutorialCompleted && result["O-3"] === undefined) {
      result["O-3"] = true;
    }
    if (status.netiquetteSigned && result["O-5"] === undefined) {
      result["O-5"] = true;
    }
    if (status.techCheckPassed && result["O-8"] === undefined) {
      result["O-8"] = true;
    }
  }

  return result;
};

export interface OrientationLessonContentLike {
  id?: number | string;
  type?: string | null;
  title?: string | null;
  body?: string | null;
  content?: string | null;
  description?: string | null;
  transcript?: string | null;
  url?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface OrientationUnlockRulesLike {
  orientationItemKey?: string | null;
  agreementPrompt?: string | null;
  [key: string]: unknown;
}

export interface OrientationModuleLessonLike {
  id?: number | string;
  title?: string | null;
  order?: number | null;
  type?: string | null;
  description?: string | null;
  isOrientationLesson?: boolean | null;
  unlockRules?: OrientationUnlockRulesLike | null;
  completed?: boolean;
  isCompleted?: boolean;
  contents?: OrientationLessonContentLike[] | null;
}

export const isChecklistContent = (
  content?: { type?: string | null } | null,
): boolean => String(content?.type || "").toUpperCase() === "CHECKLIST";

export const extractLessonChecklistContents = <
  T extends { type?: string | null },
>(
  lesson?: { contents?: T[] | null } | null,
): T[] => (lesson?.contents || []).filter((item) => isChecklistContent(item));

export const extractLessonOrientationConfig = (lesson?: {
  unlockRules?: OrientationUnlockRulesLike | null;
} | null): { orientationItemKey: string; agreementPrompt: string } => {
  const rawRules = lesson?.unlockRules;
  if (!rawRules || typeof rawRules !== "object") {
    return { orientationItemKey: "", agreementPrompt: "" };
  }
  const rawKey =
    typeof rawRules.orientationItemKey === "string"
      ? rawRules.orientationItemKey.trim()
      : "";
  const orientationItemKey = rawKey ? normalizeOrientationCode(rawKey) : "";
  const agreementPrompt =
    typeof rawRules.agreementPrompt === "string"
      ? rawRules.agreementPrompt
      : "";
  return { orientationItemKey, agreementPrompt };
};

export interface ResolvedOrientationItem {
  code: OrientationCode;
  title: string;
  description: string;
  bodyHtml: string;
  instructorOnly: boolean;
  completed: boolean;
  lessonId?: string;
}

const getBackendChecklistEntries = (
  status?: OrientationStatus | null,
): OrientationChecklistItemState[] => {
  if (!status) return [];
  const candidates = [
    status.checklist,
    status.orientationChecklist,
    status.checklistItems,
    status.orientationItems,
    status.items,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length > 0) {
      return candidate;
    }
  }
  return [];
};

/**
 * Total count of orientation checklist items derived from backend OrientationStatus or Module 0 lessons.
 */
export const getTotalOrientationItemsCount = (
  status?: OrientationStatus | null,
  moduleZeroLessons?: OrientationModuleLessonLike[] | null,
): number => {
  if (typeof status?.totalItems === "number" && status.totalItems > 0) {
    return status.totalItems;
  }
  const backendEntries = getBackendChecklistEntries(status);
  if (backendEntries.length > 0) {
    return backendEntries.length;
  }
  const lessonCount = (moduleZeroLessons || []).filter((lesson) =>
    Boolean(resolveOrientationItemKeyForLesson(lesson)),
  ).length;
  if (lessonCount > 0) {
    return lessonCount;
  }
  const mapCount = Object.keys(extractOrientationChecklistMap(status)).length;
  return mapCount;
};

/**
 * Count how many backend checklist items are completed in an OrientationStatus payload.
 */
export const countCompletedOrientationItems = (
  status?: OrientationStatus | null,
): number => {
  if (!status) return 0;
  const backendEntries = getBackendChecklistEntries(status);
  const map = extractOrientationChecklistMap(status);

  if (status.orientationCompleted) {
    if (typeof status.totalItems === "number" && status.totalItems > 0) {
      return status.totalItems;
    }
    if (backendEntries.length > 0) {
      return backendEntries.length;
    }
    if (typeof status.completedCount === "number") {
      return status.completedCount;
    }
  }

  if (backendEntries.length > 0) {
    return backendEntries.filter((entry) => {
      const code = normalizeOrientationCode(getRawChecklistEntryCode(entry));
      return Boolean(
        (code && map[code]) || entry.completed || entry.isCompleted,
      );
    }).length;
  }

  const mapValues = Object.values(map);
  if (mapValues.length > 0) {
    return mapValues.filter(Boolean).length;
  }

  if (typeof status.completedCount === "number") {
    return status.completedCount;
  }

  return 0;
};

const extractLessonBodyHtml = (
  lesson?: OrientationModuleLessonLike | null,
): string => {
  if (!lesson?.contents?.length) return "";
  for (const content of lesson.contents) {
    if (isChecklistContent(content)) continue;
    const htmlFromMetadata =
      content?.metadata && typeof content.metadata.html === "string"
        ? content.metadata.html
        : "";
    const textCandidate =
      content?.body ||
      content?.content ||
      htmlFromMetadata ||
      content?.description ||
      content?.transcript ||
      "";
    if (typeof textCandidate === "string" && textCandidate.trim()) {
      return textCandidate.trim();
    }
  }
  return "";
};

export const buildCompletedContentIdSet = (
  reportData: unknown,
): Set<string> => {
  const result = new Set<string>();
  if (!Array.isArray(reportData)) return result;
  for (const mod of reportData as Array<{
    lessons?: Array<{
      contents?: Array<{
        id?: number | string;
        contentId?: number | string;
        status?: string;
      }>;
    }>;
  }>) {
    for (const lesson of mod?.lessons || []) {
      for (const content of lesson?.contents || []) {
        if (
          String(content?.status || "").toUpperCase() === "COMPLETED" &&
          (content?.contentId ?? content?.id) != null
        ) {
          result.add(String(content.contentId ?? content.id));
        }
      }
    }
  }
  return result;
};

/**
 * Two-pass assignment of Module 0 lessons to canonical backend keys ("O-1".."O-9").
 * Explicit unlockRules / `0-N` / `O-N` prefixes take priority over order/index fallback
 * so additional unnumbered Module 0 checklist lessons never steal `O-1..O-9` slots.
 */
export const mapModuleZeroLessonsToOrientationKeys = <
  T extends OrientationModuleLessonLike,
>(
  lessons?: T[] | null,
): {
  sortedLessons: T[];
  lessonByCode: Map<string, T>;
  codeByLessonId: Map<string, string>;
  extraChecklistLessons: T[];
} => {
  const sortedLessons = [...(lessons || [])].sort(
    (a, b) => Number(a.order ?? 0) - Number(b.order ?? 0),
  );
  const lessonByCode = new Map<string, T>();
  const codeByLessonId = new Map<string, string>();
  const unassigned: Array<{ lesson: T; idx: number }> = [];

  // Pass 1: explicit unlockRules.orientationItemKey or title prefix (`O-N` / `0-N`)
  sortedLessons.forEach((lesson, idx) => {
    const { orientationItemKey } = extractLessonOrientationConfig(lesson);
    const title = (lesson?.title || "").trim();
    const titleMatch = title.match(
      /^\s*(?:lesson\s*)?(?:O|0)[-.\s_:]?([1-9])(?=\b|[:.\s·\-–—]|$)/i,
    );
    const explicitOrPrefix =
      orientationItemKey || (titleMatch ? `O-${titleMatch[1]}` : "");

    if (explicitOrPrefix && !lessonByCode.has(explicitOrPrefix)) {
      lessonByCode.set(explicitOrPrefix, lesson);
      if (lesson?.id != null) {
        codeByLessonId.set(String(lesson.id), explicitOrPrefix);
      }
    } else {
      unassigned.push({ lesson, idx });
    }
  });

  // Pass 2: numeric order 1..9 or index fallback 0..8 only for unclaimed slots
  const extraChecklistLessons: T[] = [];
  unassigned.forEach(({ lesson, idx }) => {
    const orderNum = Number(lesson?.order);
    let candidate = "";
    if (
      Number.isInteger(orderNum) &&
      orderNum >= 1 &&
      orderNum <= 9 &&
      !lessonByCode.has(`O-${orderNum}`)
    ) {
      candidate = `O-${orderNum}`;
    } else if (
      idx >= 0 &&
      idx < 9 &&
      !lessonByCode.has(`O-${idx + 1}`) &&
      String(lesson?.type || "").toUpperCase() !== "CHECKLIST"
    ) {
      candidate = `O-${idx + 1}`;
    }

    if (candidate) {
      lessonByCode.set(candidate, lesson);
      if (lesson?.id != null) {
        codeByLessonId.set(String(lesson.id), candidate);
      }
    } else if (
      String(lesson?.type || "").toUpperCase() === "CHECKLIST" ||
      extractLessonChecklistContents(lesson).length > 0
    ) {
      extraChecklistLessons.push(lesson);
    }
  });

  return {
    sortedLessons,
    lessonByCode,
    codeByLessonId,
    extraChecklistLessons,
  };
};

const extractLessonDescription = (
  lesson?: OrientationModuleLessonLike | null,
): string => {
  if (!lesson) return "";
  if (typeof lesson.description === "string" && lesson.description.trim()) {
    return lesson.description.trim();
  }
  return "";
};

const buildResolvedOrientationItem = ({
  code,
  entry,
  lesson,
  completed,
}: {
  code: string;
  entry?: OrientationChecklistItemState | null;
  lesson?: OrientationModuleLessonLike | null;
  completed: boolean;
}): ResolvedOrientationItem => ({
  code,
  title: entry?.title?.trim() || lesson?.title?.trim() || code,
  description:
    entry?.description?.trim() || extractLessonDescription(lesson),
  bodyHtml:
    entry?.body?.trim() ||
    entry?.content?.trim() ||
    extractLessonBodyHtml(lesson),
  instructorOnly: Boolean(
    entry?.instructorOnly ??
      (code === "O-1" || String(lesson?.type || "").toUpperCase() === "LIVE"),
  ),
  completed,
  lessonId: lesson?.id !== undefined ? String(lesson.id) : undefined,
});

/**
 * Build orientation checklist items strictly from backend `OrientationStatus` (`GET /orientation/status/:cohortId`)
 * and optional backend Module 0 `Lesson[]` (`GET /courses/:id`) without any frontend hardcoded item lists or copy.
 */
export const getMergedOrientationChecklistItems = (
  status?: OrientationStatus | null,
  moduleZeroLessons?: OrientationModuleLessonLike[] | null,
): ResolvedOrientationItem[] => {
  const completedMap = extractOrientationChecklistMap(status);
  const backendEntries = getBackendChecklistEntries(status);
  const isOverallDone = Boolean(status?.orientationCompleted);

  const { sortedLessons, lessonByCode } =
    mapModuleZeroLessonsToOrientationKeys(moduleZeroLessons);

  if (backendEntries.length > 0) {
    return backendEntries
      .map((entry): ResolvedOrientationItem | null => {
        const rawCode = getRawChecklistEntryCode(entry);
        const code = normalizeOrientationCode(rawCode);
        if (!code) return null;

        const matchingLesson = lessonByCode.get(code);
        return buildResolvedOrientationItem({
          code,
          entry,
          lesson: matchingLesson,
          completed:
            isOverallDone ||
            Boolean(completedMap[code]) ||
            Boolean(entry.completed ?? entry.isCompleted),
        });
      })
      .filter((item): item is ResolvedOrientationItem => item !== null);
  }

  const mapCodes = Object.keys(completedMap);
  if (mapCodes.length > 0) {
    const sortedCodes = [...mapCodes].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true }),
    );
    return sortedCodes.map((code) =>
      buildResolvedOrientationItem({
        code,
        lesson: lessonByCode.get(code),
        completed: isOverallDone || Boolean(completedMap[code]),
      }),
    );
  }

  if (sortedLessons.length > 0) {
    return sortedLessons
      .map((lesson, idx): ResolvedOrientationItem | null => {
        const code = resolveOrientationItemKeyForLesson(lesson, idx);
        if (!code) return null;
        return buildResolvedOrientationItem({
          code,
          lesson,
          completed:
            isOverallDone ||
            Boolean(completedMap[code]) ||
            Boolean(lesson.completed ?? lesson.isCompleted),
        });
      })
      .filter((item): item is ResolvedOrientationItem => item !== null);
  }

  return [];
};

/**
 * Detect whether a course module represents Module 0 (Program Orientation).
 */
export const isOrientationModuleLike = (
  mod?: {
    isOrientationModule?: boolean | null;
    unitNumber?: number | null;
    order?: number | null;
    title?: string | null;
  } | null,
): boolean => {
  if (!mod) return false;
  return (
    Boolean(mod.isOrientationModule) ||
    mod.unitNumber === 0 ||
    mod.order === 0 ||
    /^module\s*0\b/i.test(mod.title || "") ||
    /orientation/i.test(mod.title || "")
  );
};

/**
 * Resolve which canonical orientation checklist key ("O-1", "O-2", ...) corresponds to a Module 0 lesson.
 * Checks explicit unlockRules.orientationItemKey, `0-N` / `O-N` title prefix, and order/index fallback.
 */
export const resolveOrientationItemKeyForLesson = (
  lesson?: {
    title?: string | null;
    order?: number | null;
    unlockRules?: OrientationUnlockRulesLike | null;
  } | null,
  fallbackIndex?: number,
): OrientationCode | null => {
  const { orientationItemKey } = extractLessonOrientationConfig(lesson);
  if (orientationItemKey) {
    return orientationItemKey;
  }

  const title = (lesson?.title || "").trim();
  const titleMatch = title.match(
    /^\s*(?:lesson\s*)?(?:O|0)[-.\s_:]?([1-9])(?=\b|[:.\s·\-–—]|$)/i,
  );
  if (titleMatch) {
    return `O-${titleMatch[1]}`;
  }

  const orderNum = Number(lesson?.order);
  if (Number.isInteger(orderNum) && orderNum >= 1 && orderNum <= 9) {
    return `O-${orderNum}`;
  }

  if (
    typeof fallbackIndex === "number" &&
    Number.isInteger(fallbackIndex) &&
    fallbackIndex >= 0 &&
    fallbackIndex < 9
  ) {
    return `O-${fallbackIndex + 1}`;
  }

  return null;
};

/**
 * Overlay orientation checklist status onto Module 0 lessons inside a HealthCohortScheduleResponse
 * so schedules, roadmap deadlines, and Unit/Syllabus progress stay synced with `/orientation`.
 */
export const syncCohortScheduleOrientation = (
  schedule: HealthCohortScheduleResponse,
  status?: OrientationStatus | null,
): HealthCohortScheduleResponse => {
  if (!status || !schedule?.pacedUnitSchedule?.length) return schedule;

  const checklistMap = extractOrientationChecklistMap(status);

  const syncedLessonCompletionById = new Map<number, boolean>();
  const syncedUnitSummaryById = new Map<
    number,
    { isCompleted: boolean; percentComplete: number }
  >();

  const nextPacedUnitSchedule = schedule.pacedUnitSchedule.map((unit) => {
    if (!isOrientationModuleLike(unit)) {
      return unit;
    }

    const sortedLessons = [...(unit.lessons || [])].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0),
    );
    const orderedIndexById = new Map<number, number>();
    sortedLessons.forEach((l, idx) => orderedIndexById.set(l.id, idx));

    const nextLessons = (unit.lessons || []).map((lesson) => {
      const idx = orderedIndexById.get(lesson.id);
      const itemKey = resolveOrientationItemKeyForLesson(lesson, idx);
      const isSyncedComplete = itemKey
        ? Boolean(checklistMap[itemKey])
        : Boolean(lesson.completed);
      syncedLessonCompletionById.set(lesson.id, isSyncedComplete);
      if (isSyncedComplete === lesson.completed) return lesson;
      return { ...lesson, completed: isSyncedComplete };
    });

    const totalLessons = unit.totalLessons || nextLessons.length;
    const completedLessons = nextLessons.filter((l) => l.completed).length;
    const percentComplete =
      totalLessons > 0
        ? Math.round((completedLessons / totalLessons) * 100)
        : 0;
    const isCompleted = totalLessons > 0 && completedLessons >= totalLessons;

    syncedUnitSummaryById.set(unit.moduleId, { isCompleted, percentComplete });

    const nextDueItems = (unit.dueItems || []).map((due) => {
      const synced = syncedLessonCompletionById.get(due.lessonId);
      return synced !== undefined ? { ...due, completed: synced } : due;
    });

    return {
      ...unit,
      lessons: nextLessons,
      dueItems: nextDueItems,
      completedLessons,
      percentComplete,
      isCompleted,
    };
  });

  if (syncedLessonCompletionById.size === 0) return schedule;

  const nextWeeklyCalendar = (schedule.weeklyCalendar || []).map((week) => ({
    ...week,
    unitsOpening: (week.unitsOpening || []).map((u) => {
      const syncedUnit = syncedUnitSummaryById.get(u.moduleId);
      return syncedUnit ? { ...u, ...syncedUnit } : u;
    }),
    dueItems: (week.dueItems || []).map((due) => {
      const synced = syncedLessonCompletionById.get(due.lessonId);
      return synced !== undefined ? { ...due, completed: synced } : due;
    }),
  }));

  return {
    ...schedule,
    pacedUnitSchedule: nextPacedUnitSchedule,
    weeklyCalendar: nextWeeklyCalendar,
  };
};

