import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  useCourseDetails,
  useMarkLessonComplete,
  useUpdateContentProgress,
  useEnrollments,
  useStudentAnalytics,
  useStudentDashboard,
  useSubmitExercise,
  useCourseReport,
  isHealthCourse,
} from "@/hooks/useAcademy";
import { useMyTransactions } from "@/features/student/hooks/usePayment";
import {
  useOrientationStatus,
  useUpdateOrientationItemMutation,
} from "@/features/orientation/hooks/useOrientation";
import {
  OrientationItemAgreementCard,
  type LessonSubChecklistItem,
} from "@/features/orientation/components/OrientationItemAgreementCard";
import {
  countCompletedOrientationItems,
  extractLessonChecklistContents,
  extractLessonOrientationConfig,
  extractOrientationChecklistMap,
  getMergedOrientationChecklistItems,
  getTotalOrientationItemsCount,
  isChecklistContent,
  isOrientationModuleLike,
  mapModuleZeroLessonsToOrientationKeys,
  type OrientationCode,
} from "@/features/orientation/utils";
import { useMyAdmissionsApplication } from "@/features/admissions/hooks/useAdmissions";

import { academyService } from "@/services/academyService";
import { useUser, useLogout, usePortalMode } from "@/features/auth/hooks/useAuth";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  HelpCircle,
  CheckCircle2,
  Check,
  LockKeyhole,
  Lock,
  Menu,
  X,
  Play,
  ArrowLeft,
  PlaySquare,
  Expand,
  BookOpen,
  ChevronDown,
  Clock,
  Link2,
  ShieldCheck,
  AlertTriangle,
  MessageSquare,
  Sparkles,
  Loader2,
} from "lucide-react";
import PdfViewer from "./components/PdfViewer";
import InlinePdfViewer from "./components/InlinePdfViewer";
import CelebrationModal from "./components/CelebrationModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { resolveMediaUrl } from "@/lib/mediaUrl";
import { RubricCriteriaTable } from "@/features/rubric/components/RubricCriteriaTable";
import { DiscussionForumView } from "@/features/rubric/components/DiscussionForumView";
import { ExamIdentityVerificationCard } from "@/features/rubric/components/ExamIdentityVerificationCard";
import { examSecurityService } from "@/features/rubric/services/examSecurityService";
import { wabonComplianceService } from "@/features/rubric/services/wabonComplianceService";
import { useSeatTimeSummary } from "@/features/rubric/hooks/useSeatTime";
import { useLessonReadings } from "@/features/rubric/hooks/useCurriculumCrosswalk";

interface CourseItem {
  id: string;
  title: string;
  lessonId: string;
  moduleId?: string | number;
  itemType: "video" | "reading" | "quiz" | "pdf" | "discussion";
  type?: string;
  url?: string;
  exercises?: any[];
  fullTitle?: string;
  content?: string;
}

const MASLOW_LEVELS = [
  {
    key: "physiological",
    label: "Level 1 · Physiological Needs",
    hint: "Airway, breathing, nutrition, hydration, elimination, comfort & rest",
  },
  {
    key: "safety",
    label: "Level 2 · Safety & Security",
    hint: "Fall prevention, infection control, safe transfers & environment",
  },
  {
    key: "loveBelonging",
    label: "Level 3 · Love & Belongingness",
    hint: "Family support, social connection, empathy & therapeutic trust",
  },
  {
    key: "esteem",
    label: "Level 4 · Esteem & Dignity",
    hint: "Privacy, resident choice, independence & respectful care",
  },
  {
    key: "selfActualization",
    label: "Level 5 · Self-Actualization",
    hint: "Personal goals, autonomy, meaningful activities & fulfillment",
  },
] as const;

const parseMaslowAnswer = (raw?: string): Record<string, string> => {
  if (!raw) return {};
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed === "object") return parsed as Record<string, string>;
  } catch {
    // ignore malformed draft
  }
  return {};
};

const LmsLearn = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedLessonId = searchParams.get("lessonId");
  const appliedRequestedLessonRef = useRef<string | null>(null);
  const { data: course, isLoading } = useCourseDetails(id || "");
  const { data: seatTimeSummary } = useSeatTimeSummary(course?.id || id);
  const { data: enrollments, isLoading: enrollmentsLoading } = useEnrollments();
  const { data: analytics } = useStudentAnalytics();
  const markCompleteMutation = useMarkLessonComplete();
  const updateContentMutation = useUpdateContentProgress();
  const updateOrientationItemMutation = useUpdateOrientationItemMutation();
  const [completedContents, setCompletedContents] = useState<Set<string>>(
    new Set(),
  );
  const submitExerciseMutation = useSubmitExercise();
  const { data: dashboardData } = useStudentDashboard();
  const { data: reportData, isLoading: isReportLoading } = useCourseReport(
    id || "",
  );
  const { data: user } = useUser();
  const logout = useLogout();

  const profileRef = useRef<HTMLDivElement>(null);
  const markedLessonsRef = useRef<Set<string>>(new Set());
  const [completedLessons, setCompletedLessons] = useState<Set<string>>(
    new Set(),
  );
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Cleanup: Clear legacy assessment localStorage keys on mount to ensure fresh state
  useEffect(() => {
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("academy_ex_")) {
        localStorage.removeItem(key);
      }
    });
    return () => {
      Object.values(autosaveTimersRef.current).forEach(clearTimeout);
    };
  }, []);

  const userInitials = user
    ? `${user.firstname?.charAt(0) || ""}${user.lastname?.charAt(0) || ""}`.toUpperCase()
    : "U";

  const { data: myTransactions } = useMyTransactions();

  const enrollment = useMemo(() => {
    if (!enrollments?.length || !id) return undefined;
    const matches = enrollments.filter((e) => {
      const directId = e.courseId ?? e.course?.id;
      const cohortCourseId = e.cohort?.courseId ?? e.cohort?.course?.id;
      return (
        String(directId) === String(id) ||
        String(cohortCourseId) === String(id)
      );
    });
    if (!matches.length) return undefined;
    return (
      matches.find(
        (e) =>
          (e.status === "ACTIVE" || e.status === "COMPLETED") &&
          Boolean(e.cohortId || e.cohort?.id),
      ) ||
      matches.find((e) => e.status === "ACTIVE" || e.status === "COMPLETED") ||
      matches[0]
    );
  }, [enrollments, id]);

  // Cross-check: a COMPLETED transaction for this course means the admin approved payment
  const hasCompletedTransaction = (
    Array.isArray(myTransactions) ? myTransactions : []
  ).some(
    (tx: any) =>
      tx.status === "COMPLETED" &&
      (tx.metadata as any)?.courseId === Number(id),
  );

  const isEnrolled =
    (enrollment &&
      (enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED")) ||
    hasCompletedTransaction;

  const isHealth = useMemo(
    () =>
      isHealthCourse(course || enrollment?.course || enrollment?.cohort?.course),
    [course, enrollment],
  );

  const rawCohortId = enrollment?.cohortId || enrollment?.cohort?.id;
  const cohortId = rawCohortId ? Number(rawCohortId) : null;

  const isInstructor =
    user?.academyRole === "INSTRUCTOR" ||
    user?.academyActiveRole === "INSTRUCTOR" ||
    user?.globalRole === "ADMIN";
  const { isAuditor } = usePortalMode();
  const isPrivilegedReviewer =
    isAuditor ||
    isInstructor ||
    user?.academyRole === "COMMISSION_AUDITOR" ||
    user?.academyActiveRole === "COMMISSION_AUDITOR" ||
    user?.globalRole === "ADMIN";
  const isReadOnlyPreview = Boolean(isAuditor || (!isEnrolled && isPrivilegedReviewer));

  const { data: orientationStatus } = useOrientationStatus(
    isHealth && cohortId && !isPrivilegedReviewer ? cohortId : null,
  );
  const { data: myAdmissionsApp } = useMyAdmissionsApplication(
    isHealth && cohortId && !isPrivilegedReviewer ? cohortId : null,
  );

  const orientationChecklistMap = useMemo(
    () => extractOrientationChecklistMap(orientationStatus),
    [orientationStatus],
  );
  const orientationCompletedCount = useMemo(
    () => countCompletedOrientationItems(orientationStatus),
    [orientationStatus],
  );

  const isOrientationComplete =
    !isHealth ||
    isPrivilegedReviewer ||
    !cohortId ||
    Boolean(orientationStatus?.orientationCompleted);

  const isAgreementSigned =
    !isHealth ||
    isPrivilegedReviewer ||
    !cohortId ||
    Boolean(
      myAdmissionsApp?.agreementSigned ||
        myAdmissionsApp?.agreementSignedAt ||
        myAdmissionsApp?.agreementSignatureUrl ||
        myAdmissionsApp?.agreementSignature,
    );

  const isUnitOneGateBlocked =
    isHealth && !isPrivilegedReviewer && (!isOrientationComplete || !isAgreementSigned);

  const courseProgressData = dashboardData?.find(
    (d: any) => d.courseId === Number(id),
  );
  const progress = Math.round(
    courseProgressData?.percentage || enrollment?.progress || 0,
  );

  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeItemType, setActiveItemType] = useState<
    "video" | "reading" | "quiz" | "pdf" | "discussion"
  >("video");
  const [activeModuleId, setActiveModuleId] = useState<string | number | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [isPdfViewerOpen, setIsPdfViewerOpen] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, string>
  >({});
  const [pdfTotalPages, setPdfTotalPages] = useState(0);
  const [pdfCurrentPage, setPdfCurrentPage] = useState(1);
  const [quizScore, setQuizScore] = useState(0);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [attestedQuizKeys, setAttestedQuizKeys] = useState<
    Record<string, boolean>
  >({});
  const [attestationCheckedKeys, setAttestationCheckedKeys] = useState<
    Record<string, boolean>
  >({});
  const [examSessionsByKey, setExamSessionsByKey] = useState<
    Record<string, string | number>
  >({});
  const [isStartingExam, setIsStartingExam] = useState(false);
  const [updatingOrientationCode, setUpdatingOrientationCode] =
    useState<OrientationCode | null>(null);
  const [togglingChecklistContentId, setTogglingChecklistContentId] = useState<
    string | null
  >(null);
  const [tabSwitchViolations, setTabSwitchViolations] = useState(0);
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number | null>(null);

  const currentQuizKey = activeLessonId
    ? `${activeLessonId}:${activeItemId ?? ""}`
    : null;
  const isExamAttested = Boolean(
    currentQuizKey && (quizSubmitted || attestedQuizKeys[currentQuizKey]),
  );
  const attestationChecked = Boolean(
    currentQuizKey && attestationCheckedKeys[currentQuizKey],
  );
  const examSessionId = currentQuizKey
    ? (examSessionsByKey[currentQuizKey] ?? null)
    : null;
  const [watchedVideos, setWatchedVideos] = useState<Set<string | number>>(new Set());
  const [activeLessonSeconds, setActiveLessonSeconds] = useState(0);
  const pendingSeatSecondsRef = useRef(0);
  const lastBlurViolationAtRef = useRef(0);
  const autosaveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const mainContentRef = useRef<HTMLDivElement>(null);
  const initializedExpandedCourseRef = useRef<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [autosaveStatus, setAutosaveStatus] = useState<Record<string, "saving" | "saved" | "error">>({});
  const [unitExamStatusData, setUnitExamStatusData] = useState<any>(null);
  const [quizResults, setQuizResults] = useState<
    Record<string, { isCorrect: boolean; correctAnswer?: string }>
  >({});
  const [celebration, setCelebration] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    isLastItem?: boolean;
  }>({
    isOpen: false,
    title: "",
    message: "",
    isLastItem: false,
  });

  const orderedModules = useMemo(() => {
    const raw = course?.modules || [];
    if (!isHealth) return raw;
    return [...raw].sort((a: any, b: any) => {
      const aNum = a.unitNumber ?? a.order ?? 999;
      const bNum = b.unitNumber ?? b.order ?? 999;
      return Number(aNum) - Number(bNum);
    });
  }, [course?.modules, isHealth]);

  const hasModuleZero = useMemo(() => {
    return orderedModules.some((m) => isOrientationModuleLike(m));
  }, [orderedModules]);

  const moduleZeroLessons = useMemo(
    () =>
      orderedModules.find((m) => isOrientationModuleLike(m))?.lessons || [],
    [orderedModules],
  );

  const {
    orientationItemKeyByLessonId,
    orientationCompletedLessonIds,
    orientationMappedContentIds,
    orientationCompletedContentIds,
  } = useMemo(() => {
    const keyMap = new Map<string, OrientationCode>();
    const lessonIds = new Set<string>();
    const mappedContentIds = new Set<string>();
    const contentIds = new Set<string>();

    orderedModules.forEach((mod) => {
      const modIsOrientation = isOrientationModuleLike(mod);
      if (modIsOrientation) {
        const { codeByLessonId } = mapModuleZeroLessonsToOrientationKeys(
          mod.lessons as any[],
        );
        (mod.lessons || []).forEach((lesson) => {
          const lessonKey = String(lesson.id);
          const itemKey = codeByLessonId.get(lessonKey);
          if (!itemKey) return;
          keyMap.set(lessonKey, itemKey);

          (lesson.contents || []).forEach((c) => {
            if (c?.id != null && !isChecklistContent(c)) {
              mappedContentIds.add(String(c.id));
            }
          });

          if (orientationChecklistMap[itemKey]) {
            lessonIds.add(lessonKey);
            (lesson.contents || []).forEach((c) => {
              if (c?.id != null && !isChecklistContent(c)) {
                contentIds.add(String(c.id));
              }
            });
          }
        });
        return;
      }

      const sortedLessons = [...(mod.lessons || [])].sort(
        (a, b) => Number(a.order ?? 0) - Number(b.order ?? 0),
      );
      const { codeByLessonId } =
        mapModuleZeroLessonsToOrientationKeys(sortedLessons as any[]);

      sortedLessons.forEach((lesson) => {
        if (!lesson?.isOrientationLesson) return;
        const lessonKey = String(lesson.id);
        const itemKey = codeByLessonId.get(lessonKey);
        if (!itemKey) return;
        keyMap.set(lessonKey, itemKey);

        (lesson.contents || []).forEach((c) => {
          if (c?.id != null && !isChecklistContent(c)) {
            mappedContentIds.add(String(c.id));
          }
        });

        if (orientationChecklistMap[itemKey]) {
          lessonIds.add(lessonKey);
          (lesson.contents || []).forEach((c) => {
            if (c?.id != null && !isChecklistContent(c)) {
              contentIds.add(String(c.id));
            }
          });
        }
      });
    });

    return {
      orientationItemKeyByLessonId: keyMap,
      orientationCompletedLessonIds: lessonIds,
      orientationMappedContentIds: mappedContentIds,
      orientationCompletedContentIds: contentIds,
    };
  }, [orderedModules, orientationChecklistMap]);

  const hasCohortOrientationTruth = Boolean(
    isHealth && cohortId && !isPrivilegedReviewer && orientationStatus,
  );
  const activeOrientationItemKey = activeLessonId
    ? orientationItemKeyByLessonId.get(String(activeLessonId))
    : undefined;
  const mergedOrientationItems = useMemo(
    () =>
      getMergedOrientationChecklistItems(orientationStatus, moduleZeroLessons),
    [orientationStatus, moduleZeroLessons],
  );
  const orientationTotalCount = useMemo(
    () =>
      getTotalOrientationItemsCount(orientationStatus, moduleZeroLessons) ||
      mergedOrientationItems.length ||
      undefined,
    [orientationStatus, moduleZeroLessons, mergedOrientationItems.length],
  );
  const activeOrientationItem = activeOrientationItemKey
    ? mergedOrientationItems.find((it) => it.code === activeOrientationItemKey) ||
      null
    : null;
  const isActiveLessonInstructorLocked = Boolean(
    isHealth &&
      !isPrivilegedReviewer &&
      !isReadOnlyPreview &&
      activeOrientationItemKey === "O-1",
  );

  const isModuleUnitOneOrHigher = useCallback(
    (mod: any, idx: number) => {
      if (!isHealth) return false;
      if (mod?.unitNumber !== undefined && mod?.unitNumber !== null) {
        return Number(mod.unitNumber) >= 1;
      }
      if (hasModuleZero) return idx >= 1;
      return true;
    },
    [isHealth, hasModuleZero],
  );

  const isContentHiddenByVisibility = useCallback(
    (c: any) => {
      if (!isHealth || isPrivilegedReviewer) return false;
      const vis = String(c?.visibility || "").toUpperCase();
      return vis === "HIDDEN" || vis === "INSTRUCTOR_ONLY" || vis === "STAFF_ONLY";
    },
    [isHealth, isPrivilegedReviewer],
  );

  const isKeyAnswerVideo = useCallback(
    (c: any) => {
      if (!isHealth) return false;
      return (
        c?.type === "VIDEO" &&
        (/\bKEY\b/i.test(c?.title || "") ||
          Boolean(c?.isAnswerKey) ||
          Boolean(c?.metadata?.isKeyVideo))
      );
    },
    [isHealth],
  );

  const isMaslowExercise = useCallback(
    (ex: any) => {
      if (!isHealth || !ex) return false;
      return (
        ex.type === "MASLOW_PYRAMID" ||
        /maslow|pyramid|story/i.test(`${ex.title || ""} ${ex.question || ""}`) ||
        Boolean(ex.metadata?.isMaslow) ||
        ex.metadata?.activityType === "MASLOW_PYRAMID"
      );
    },
    [isHealth],
  );

  const isLastItemInModule = () => {
    const currentModule = orderedModules.find((m: any) =>
      m.lessons?.some((l: any) => l.id === activeLessonId),
    );
    if (
      !currentModule ||
      !currentModule.lessons ||
      currentModule.lessons.length === 0
    )
      return false;
    const lastLessonInModule =
      currentModule.lessons[currentModule.lessons.length - 1];

    const itemsInLastLesson = allItems.filter(
      (i) => i.lessonId === lastLessonInModule.id,
    );
    if (!itemsInLastLesson.length) return false;

    return activeItemId === itemsInLastLesson[itemsInLastLesson.length - 1].id;
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsSidebarOpen(true);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const flatLessons = orderedModules.flatMap((m) => m.lessons || []) || [];
  const currentLessonIndex = flatLessons.findIndex(
    (l) => l.id === activeLessonId,
  );
  const activeLesson = flatLessons[currentLessonIndex];
  const activeLessonChecklistContents = useMemo(
    () => extractLessonChecklistContents(activeLesson as any),
    [activeLesson],
  );

  const allItems: CourseItem[] =
    orderedModules.flatMap(
      (m) =>
        m.lessons?.flatMap((l) => {
          const visibleContents = (l.contents || []).filter(
            (c) => !isContentHiddenByVisibility(c) && !isChecklistContent(c),
          );
          const items: CourseItem[] =
            visibleContents.map((c) => ({
              ...c,
              lessonId: l.id,
              moduleId: m.id,
              itemType: (c.type === "VIDEO" ? "video" : "reading") as
                | "video"
                | "reading"
                | "quiz"
                | "pdf",
            })) || [];

          if (l.exercises && l.exercises.length > 0) {
            const groupedAssessments = l.exercises.reduce(
              (acc: any, ex: any) => {
                const title = ex.title || `Practice: ${l.title}`;
                const groupKey = title.includes(" ||| ")
                  ? title.split(" ||| ")[1]
                  : title;
                if (!acc[groupKey])
                  acc[groupKey] = { fullTitle: title, exercises: [] };
                acc[groupKey].exercises.push(ex);
                return acc;
              },
              {} as Record<string, any>,
            );
            Object.entries(groupedAssessments).forEach(
              ([groupKey, group]: [string, any]) => {
                const { fullTitle, exercises } = group;
                const displayTitle = fullTitle.split(" ||| ")[0];
                items.push({
                  id: `quiz-${l.id}-${groupKey.replace(/\s+/g, "-").toLowerCase()}`,
                  title: displayTitle,
                  fullTitle,
                  lessonId: l.id,
                  moduleId: m.id,
                  itemType: "quiz",
                  exercises,
                });
              },
            );
          }
          return items;
        }) || [],
    ) || [];

  // Prioritize exact item.id match; only fall back to exercise-id lookup
  let currentItemIndex = allItems.findIndex(
    (item: CourseItem) => item.id === activeItemId,
  );
  if (currentItemIndex === -1) {
    currentItemIndex = allItems.findIndex(
      (item: CourseItem) =>
        item.itemType === "quiz" &&
        item.exercises?.some((ex: any) => ex.id === activeItemId),
    );
  }
  if (currentItemIndex === -1 && activeLessonId) {
    currentItemIndex = allItems.findIndex(
      (item: CourseItem) => item.lessonId === activeLessonId,
    );
  }
  const activeItem = allItems[currentItemIndex];

  const nextItem = useMemo(() => {
    let targetIndex = currentItemIndex;
    if (targetIndex === -1 && activeLessonId) {
      targetIndex = allItems.findIndex((item) => item.lessonId === activeLessonId);
    }
    if (targetIndex >= 0 && targetIndex < allItems.length - 1) {
      return allItems[targetIndex + 1];
    }
    if (currentLessonIndex >= 0 && currentLessonIndex < flatLessons.length - 1) {
      const nextLesson = flatLessons[currentLessonIndex + 1];
      const lessonItems = allItems.filter((i) => i.lessonId === nextLesson.id);
      if (lessonItems.length > 0) return lessonItems[0];
      return {
        id: `lesson-${nextLesson.id}`,
        title: nextLesson.title,
        lessonId: nextLesson.id,
        itemType: "reading" as const,
      };
    }
    return null;
  }, [currentItemIndex, activeLessonId, allItems, currentLessonIndex, flatLessons]);

  const isPdf =
    (activeItem as any)?.type === "PDF" ||
    (activeItem as any)?.url?.split("?")[0]?.toLowerCase().endsWith(".pdf");

  const exercises =
    (activeItem as any)?.exercises || activeLesson?.exercises || [];

  const [detailedExercisesMap, setDetailedExercisesMap] = useState<
    Record<string, any>
  >({});
  const [exerciseFetchKey, setExerciseFetchKey] = useState("");

  // Fetch exercise details sequentially to avoid 429 rate limiting
  useEffect(() => {
    if (activeItemType !== "quiz" || exercises.length === 0) return;

    const key = exercises.map((ex: any) => ex.id).join(",");
    if (key === exerciseFetchKey) return;
    setExerciseFetchKey(key);

    let cancelled = false;
    (async () => {
      const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));
      for (const ex of exercises) {
        if (cancelled) return;
        if (detailedExercisesMap[ex.id]) continue;
        try {
          const data = await academyService.getExerciseDetails(ex.id);
          if (!cancelled) {
            setDetailedExercisesMap((prev) => ({ ...prev, [ex.id]: data }));
          }
        } catch (e) {
          console.warn(`Failed to fetch exercise ${ex.id}`, e);
        }
        await delay(300);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeItemType, exercises.map((e: any) => e.id).join(",")]);

  const detailedExercises = exercises.map((ex: any) => {
    return detailedExercisesMap[ex.id] || ex;
  });

  const detailedExercisesLoaded = exercises.every(
    (ex: any) => !!detailedExercisesMap[ex.id],
  );
  const lastSyncKey = JSON.stringify(
    detailedExercises.map((ex: any) => ex?.mySubmission?.updatedAt || ex?.id),
  );

  // Hydrate completed lessons from backend on mount
  useEffect(() => {
    if (!course?.id || !orderedModules.length) return;
    let cancelled = false;
    (async () => {
      const completed = new Set<string>();
      const lessons = orderedModules.flatMap((m: any) => m.lessons || []) || [];
      await Promise.all(
        lessons.map(async (lesson: any) => {
          try {
            const data = await academyService.checkLessonComplete(
              course.id,
              lesson.id,
            );
            if (data?.completed || data?.isCompleted || data === true) {
              completed.add(String(lesson.id));
            }
          } catch (_) {}
        }),
      );
      if (!cancelled && completed.size > 0) {
        setCompletedLessons((prev) => {
          const next = new Set(prev);
          completed.forEach((lid) => next.add(lid));
          return next;
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [course?.id, orderedModules.length]);

  // Hydrate completed contents & lessons from course report
  useEffect(() => {
    if (!reportData || !Array.isArray(reportData)) return;
    const cSet = new Set<string>();
    const lSet = new Set<string>();
    reportData.forEach((m: any) => {
      m.lessons?.forEach((l: any) => {
        if (l.status === "COMPLETED" && (l.lessonId ?? l.id) != null) {
          lSet.add(String(l.lessonId ?? l.id));
        }
        l.contents?.forEach((c: any) => {
          if (c.status === "COMPLETED") {
            cSet.add(String(c.contentId || c.id));
          }
        });
      });
    });
    setCompletedContents((prev) => {
      const next = new Set(prev);
      cSet.forEach((cId) => next.add(cId));
      return next;
    });
    if (lSet.size > 0) {
      setCompletedLessons((prev) => {
        const next = new Set(prev);
        lSet.forEach((lId) => next.add(lId));
        return next;
      });
    }
  }, [reportData]);

  // Auto-select requested lesson (?lessonId=...) or first accessible lesson/item on load
  useEffect(() => {
    if (!course) return;

    if (
      requestedLessonId &&
      appliedRequestedLessonRef.current !== requestedLessonId &&
      flatLessons.length > 0
    ) {
      const targetLesson = flatLessons.find(
        (l) => String(l.id) === String(requestedLessonId),
      );
      if (targetLesson) {
        appliedRequestedLessonRef.current = requestedLessonId;
        const targetItems = allItems.filter(
          (i) => String(i.lessonId) === String(targetLesson.id),
        );
        setActiveLessonId(targetLesson.id);
        if (targetItems.length > 0) {
          setActiveItemId(targetItems[0].id);
          setActiveItemType(
            targetItems[0].itemType as "video" | "reading" | "quiz" | "pdf",
          );
        } else {
          setActiveItemId(null);
          setActiveItemType("reading");
        }
        const targetModule = orderedModules.find((m) =>
          m.lessons?.some((l) => String(l.id) === String(targetLesson.id)),
        );
        if (targetModule) {
          setActiveModuleId(targetModule.id);
        }
        return;
      }
    }

    if (!activeLessonId && !activeItemId) {
      if (flatLessons.length > 0) {
        const firstLesson = flatLessons[0];
        const firstLessonItems = allItems.filter(
          (i) => String(i.lessonId) === String(firstLesson.id),
        );
        setActiveLessonId(firstLesson.id);
        if (firstLessonItems.length > 0) {
          setActiveItemId(firstLessonItems[0].id);
          setActiveItemType(
            firstLessonItems[0].itemType as "video" | "reading" | "quiz" | "pdf",
          );
        } else {
          setActiveItemId(null);
          setActiveItemType("reading");
        }
        if (orderedModules[0]) {
          setActiveModuleId(orderedModules[0].id);
        }
      } else if (allItems.length > 0) {
        const firstItem = allItems[0];
        setActiveItemId(firstItem.id);
        setActiveLessonId(firstItem.lessonId);
        setActiveItemType(
          firstItem.itemType as "video" | "reading" | "quiz" | "pdf",
        );
        if (orderedModules[0]) {
          setActiveModuleId(orderedModules[0].id);
        }
      }
    }
  }, [
    course,
    requestedLessonId,
    activeLessonId,
    activeItemId,
    flatLessons,
    allItems,
    orderedModules,
  ]);

  // Keep activeModuleId synchronized with activeLesson
  useEffect(() => {
    if (activeLessonId && orderedModules.length) {
      const parentModule = orderedModules.find((m) =>
        m.lessons?.some((l) => String(l.id) === String(activeLessonId)),
      );
      if (parentModule) {
        setActiveModuleId(parentModule.id);
      }
    }
  }, [activeLessonId, orderedModules]);

  // Expand only the module containing the initially active lesson on load
  useEffect(() => {
    const courseKey = course?.id ?? id;
    if (!courseKey || orderedModules.length === 0) return;
    if (initializedExpandedCourseRef.current === String(courseKey)) return;

    if (
      requestedLessonId &&
      flatLessons.length > 0 &&
      appliedRequestedLessonRef.current !== requestedLessonId
    ) {
      return;
    }
    if (flatLessons.length > 0 && !activeLessonId) {
      return;
    }

    const initialModule =
      orderedModules.find((m) =>
        m.lessons?.some((l) => String(l.id) === String(activeLessonId)),
      ) ||
      orderedModules.find((m) => String(m.id) === String(activeModuleId)) ||
      orderedModules[0];

    if (initialModule?.id) {
      initializedExpandedCourseRef.current = String(courseKey);
      setExpandedModules({ [String(initialModule.id)]: true });
    }
  }, [
    course?.id,
    id,
    orderedModules,
    flatLessons.length,
    activeLessonId,
    activeModuleId,
    requestedLessonId,
  ]);

  const currentModule =
    orderedModules.find(
      (m) => String(m.id) === String(activeModuleId),
    ) ||
    orderedModules.find((m) =>
      m.lessons?.some((l) => String(l.id) === String(activeLessonId)),
    ) ||
    orderedModules[0];

  const currentModuleIndex = Math.max(
    0,
    orderedModules.findIndex((m) => String(m.id) === String(currentModule?.id)),
  );

  // Check whether a lesson's exercises have been submitted (unlocks KEY answer videos in HEALTH courses)
  const isLessonExerciseSubmitted = useCallback(
    (targetLessonId?: string | number | null) => {
      if (!targetLessonId) return true;
      const targetLesson = flatLessons.find(
        (l) => String(l.id) === String(targetLessonId),
      );
      const lessonExs = targetLesson?.exercises || [];
      if (lessonExs.length === 0) return true;
      if (String(targetLessonId) === String(activeLessonId) && quizSubmitted) {
        return true;
      }
      const reportLesson = reportData
        ?.flatMap((m: any) => m.lessons || [])
        .find((l: any) => Number(l.lessonId) === Number(targetLessonId));
      return lessonExs.every((ex: any) => {
        const detailed = detailedExercisesMap[ex.id] || ex;
        const rEx = reportLesson?.exercises?.find(
          (rex: any) => Number(rex.exerciseId) === Number(ex.id),
        );
        return Boolean(
          detailed?.mySubmission ||
            detailed?.submission ||
            quizResults[ex.id] ||
            rEx?.answer ||
            rEx?.status === "GRADED" ||
            rEx?.status === "COMPLETED" ||
            rEx?.status === "SUBMITTED",
        );
      });
    },
    [flatLessons, activeLessonId, quizSubmitted, reportData, detailedExercisesMap, quizResults],
  );

  const isContentLockedUntilSubmitted = useCallback(
    (c: any, targetLessonId?: string | number | null) => {
      if (!isHealth || isPrivilegedReviewer || !c) return false;
      const vis = String(c?.visibility || "").toUpperCase();
      const requiresSubmit =
        isKeyAnswerVideo(c) ||
        vis === "AFTER_SUBMISSION" ||
        vis === "LOCKED_UNTIL_SUBMITTED";
      if (!requiresSubmit) return false;
      return !isLessonExerciseSubmitted(targetLessonId ?? c.lessonId);
    },
    [isHealth, isPrivilegedReviewer, isKeyAnswerVideo, isLessonExerciseSubmitted],
  );

  // WAC Crosswalk readings hook
  const { data: lessonReadings } = useLessonReadings(activeLessonId);

  const currentReportLesson = useMemo(() => {
    return reportData
      ?.flatMap((m: any) => m.lessons || [])
      .find((l: any) => Number(l.lessonId) === Number(activeLessonId));
  }, [reportData, activeLessonId]);

  useEffect(() => {
    if (activeItemType === "quiz" && detailedExercises.length) {
      const answers: Record<string, string> = {};
      const results: Record<string, { isCorrect: boolean; correctAnswer?: string }> = {};
      let submittedCount = 0;
      let score = 0;

      detailedExercises.forEach((ex: any) => {
        const reportExercise = currentReportLesson?.exercises?.find(
          (rex: any) => Number(rex.exerciseId) === Number(ex.id),
        );
        const sub = ex.mySubmission || ex.submission;
        const storedAnswer =
          sub?.answer ||
          reportExercise?.answer ||
          ex.userAnswer;
        const draftAnswer = sub?.draftAnswer || ex.draftAnswer;
        const isCompletedState =
          !!storedAnswer ||
          sub?.status === "GRADED" ||
          reportExercise?.status === "GRADED" ||
          reportExercise?.status === "COMPLETED";

        if (isCompletedState) {
          answers[ex.id] = storedAnswer || "SUBMITTED";
          submittedCount++;
          const isCorrect = Boolean(
            sub?.isCorrect ??
            reportExercise?.isCorrect ??
            (sub?.score && sub.score > 0) ??
            (reportExercise?.score && reportExercise.score > 0) ??
            (ex.correctAnswer && storedAnswer && ex.correctAnswer === storedAnswer)
          );
          if (isCorrect) score++;

          results[ex.id] = {
            isCorrect,
            correctAnswer: ex.correctAnswer || sub?.correctAnswer,
          };
        } else if (draftAnswer) {
          answers[ex.id] =
            typeof draftAnswer === "string"
              ? draftAnswer
              : JSON.stringify(draftAnswer);
        }
      });

      const isLoadingSubmissions = exercises.some(
        (ex: any) => !detailedExercisesMap[ex.id],
      );
      if (submittedCount > 0) {
        setSelectedAnswers(answers);
        setQuizResults(results);
        setQuizSubmitted(true);
        setQuizScore(score);
      } else if (!isLoadingSubmissions) {
        setQuizSubmitted(false);
        setQuizScore(0);
        setSelectedAnswers((prev) => ({ ...answers, ...prev }));
        setQuizResults({});
      }
    }
  }, [
    activeLessonId,
    lastSyncKey,
    currentReportLesson,
    activeItemType,
    detailedExercisesLoaded,
  ]);

  // Pre-quiz Exam Security check by unit (HEALTH courses only)
  useEffect(() => {
    if (!isHealth || activeItemType !== "quiz" || !course?.id || isReadOnlyPreview) return;
    let cancelled = false;
    examSecurityService
      .getCourseStatusByUnit(course.id)
      .then((data) => {
        if (!cancelled) setUnitExamStatusData(data);
      })
      .catch((err) => {
        console.warn("[ExamSecurity] Unit pre-quiz check failed:", err);
      });
    return () => {
      cancelled = true;
    };
  }, [isHealth, activeItemType, course?.id, activeLessonId, isReadOnlyPreview]);

  const currentUnitExamStatus = useMemo(() => {
    if (!isHealth || !unitExamStatusData) return null;
    const list = Array.isArray(unitExamStatusData)
      ? unitExamStatusData
      : unitExamStatusData?.units || unitExamStatusData?.items || [];
    if (!Array.isArray(list)) return null;
    return (
      list.find(
        (u: any) =>
          (currentModule?.id && String(u.moduleId) === String(currentModule.id)) ||
          (currentModule?.unitNumber !== undefined &&
            Number(u.unitNumber) === Number(currentModule.unitNumber)) ||
          (activeLessonId && String(u.lessonId) === String(activeLessonId)),
      ) || null
    );
  }, [isHealth, unitExamStatusData, currentModule?.id, currentModule?.unitNumber, activeLessonId]);

  const isUnitExamBlockedBySecurity = Boolean(
    isHealth &&
      !isPrivilegedReviewer &&
      !quizSubmitted &&
      currentUnitExamStatus &&
      (currentUnitExamStatus.isLocked === true ||
        currentUnitExamStatus.locked === true ||
        currentUnitExamStatus.canAttempt === false ||
        currentUnitExamStatus.eligible === false),
  );

  // Exam Security: Monitor tab switches & window blur during active exams
  useEffect(() => {
    if (activeItemType !== "quiz" || quizSubmitted || !isExamAttested || isReadOnlyPreview) return;

    const recordFocusLoss = () => {
      const now = Date.now();
      if (now - lastBlurViolationAtRef.current < 1000) return;
      lastBlurViolationAtRef.current = now;

      setTabSwitchViolations((prev) => {
        const updated = prev + 1;
        toast.error(
          `Security Notice: Window focus lost. Incident #${updated} recorded for faculty review.`,
        );
        if (examSessionId) {
          examSecurityService
            .recordTabBlur({
              sessionId: examSessionId,
            })
            .catch((err: any) => {
              console.warn("[ExamSecurity] Tab blur event logging failed:", err);
            });
        }
        return updated;
      });
    };

    const handleVisibilityChange = () => {
      if (document.hidden) recordFocusLoss();
    };

    const handleWindowBlur = () => {
      if (isHealth) recordFocusLoss();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (isHealth) {
      window.addEventListener("blur", handleWindowBlur);
    }
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (isHealth) {
        window.removeEventListener("blur", handleWindowBlur);
      }
    };
  }, [activeItemType, quizSubmitted, isExamAttested, examSessionId, isReadOnlyPreview, isHealth]);

  // Active Seat-Time Tracking & Heartbeat Engine
  // HEALTH courses: track focused seconds for 30s video gate and pulse only when !document.hidden && document.hasFocus() (capped <= 120s)
  useEffect(() => {
    setActiveLessonSeconds(0);
    pendingSeatSecondsRef.current = 0;
  }, [activeLessonId, isHealth]);

  useEffect(() => {
    if (!isHealth || !activeLessonId || !course?.id || isReadOnlyPreview) return;

    const tick = setInterval(() => {
      if (!document.hidden && document.hasFocus()) {
        setActiveLessonSeconds((prev) => prev + 1);
        pendingSeatSecondsRef.current = Math.min(120, pendingSeatSecondsRef.current + 1);
      }
    }, 1000);

    return () => clearInterval(tick);
  }, [isHealth, activeLessonId, course?.id, isReadOnlyPreview]);

  useEffect(() => {
    if (!activeLessonId || !course?.id || isReadOnlyPreview) return;

    const pulseInterval = setInterval(() => {
      if (isHealth) {
        // HEALTH: only send heartbeat when tab is focused, capped <= 120s
        if (document.hidden || !document.hasFocus()) return;
        const activeSeconds = Math.min(120, Math.max(1, pendingSeatSecondsRef.current || 60));
        pendingSeatSecondsRef.current = 0;
        wabonComplianceService
          .recordSeatTimeHeartbeat({
            lessonId: activeLessonId,
            courseId: course.id,
            ...(activeItem?.id && !isNaN(Number(activeItem.id))
              ? { contentId: Number(activeItem.id) }
              : {}),
            activeSeconds,
            idleSeconds: 0,
          })
          .catch((err: any) => {
            console.warn("[SeatTime] Heartbeat sync failed:", err?.message || err);
          });
        return;
      }

      // GENERAL courses: preserve existing heartbeat behavior unchanged
      const isFocused = !document.hidden;
      wabonComplianceService
        .recordSeatTimeHeartbeat({
          lessonId: activeLessonId,
          courseId: course.id,
          ...(activeItem?.id && !isNaN(Number(activeItem.id))
            ? { contentId: Number(activeItem.id) }
            : {}),
          activeSeconds: isFocused ? 60 : 0,
          idleSeconds: isFocused ? 0 : 60,
        })
        .catch((err: any) => {
          console.warn("[SeatTime] Heartbeat sync failed:", err?.message || err);
        });
    }, 60000);

    return () => clearInterval(pulseInterval);
  }, [isHealth, activeLessonId, course?.id, activeItem?.id, isReadOnlyPreview]);

  // WAC 246-841A-440 Exam Security: Timed countdown session
  useEffect(() => {
    if (activeItemType !== "quiz" || quizSubmitted || !isExamAttested) return;

    if (timeRemainingSeconds === null && detailedExercises.length > 0) {
      setTimeRemainingSeconds(Math.max(detailedExercises.length * 120, 300));
      return;
    }

    if (timeRemainingSeconds === null || timeRemainingSeconds <= 0) return;

    const timer = setInterval(() => {
      setTimeRemainingSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          toast.warning("Examination time has expired. Please submit your answers.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeItemType, quizSubmitted, isExamAttested, timeRemainingSeconds, detailedExercises.length]);

  // Helpers
  const isContentCompleted = (contentId?: string | number) => {
    if (!contentId) return false;
    const key = String(contentId);
    if (hasCohortOrientationTruth && orientationMappedContentIds.has(key)) {
      return orientationCompletedContentIds.has(key);
    }
    if (
      completedContents.has(key) ||
      orientationCompletedContentIds.has(key)
    ) {
      return true;
    }
    if (!reportData || !Array.isArray(reportData)) return false;
    for (const m of reportData) {
      for (const l of m.lessons || []) {
        const found = l.contents?.find(
          (c: any) => String(c.contentId || c.id) === key,
        );
        if (found && found.status === "COMPLETED") return true;
      }
    }
    return false;
  };

  const checkLessonCompleted = (lessonId: string | number) => {
    const key = String(lessonId);
    if (hasCohortOrientationTruth && orientationItemKeyByLessonId.has(key)) {
      return orientationCompletedLessonIds.has(key);
    }
    if (completedLessons.has(key) || orientationCompletedLessonIds.has(key)) {
      return true;
    }
    if (!reportData) return false;
    for (const moduleObj of reportData) {
      if (moduleObj.lessons) {
        const found = moduleObj.lessons.find(
          (l: any) => Number(l.lessonId) === Number(lessonId),
        );
        if (found && found.status === "COMPLETED") return true;
      }
    }
    return false;
  };

  const isLessonCompleted = activeLessonId
    ? checkLessonCompleted(activeLessonId)
    : false;

  const completedCourseLessonCount = flatLessons.filter((l) =>
    checkLessonCompleted(l.id),
  ).length;
  const overallCourseProgress = Math.min(
    100,
    Math.max(
      progress,
      flatLessons.length > 0
        ? Math.round((completedCourseLessonCount / flatLessons.length) * 100)
        : 0,
    ),
  );

  const isLessonUnlocked = useCallback(
    (targetLessonId: number | string) => {
      if (isPrivilegedReviewer) return true;
      const modIdx = orderedModules.findIndex((m) =>
        m.lessons?.some((l) => String(l.id) === String(targetLessonId)),
      );
      const targetMod = modIdx >= 0 ? orderedModules[modIdx] : null;
      const isTargetModuleZero = isOrientationModuleLike(targetMod);

      // Do not lock lessons inside Orientation Module 0 if an earlier Module 0 lesson is incomplete
      if (isTargetModuleZero) return true;

      if (isUnitOneGateBlocked && targetMod && isModuleUnitOneOrHigher(targetMod, modIdx)) {
        return false;
      }

      const targetIndex = flatLessons.findIndex(
        (l) => String(l.id) === String(targetLessonId),
      );
      if (targetIndex <= 0) return true;
      for (let i = 0; i < targetIndex; i++) {
        const prevLesson = flatLessons[i] as any;
        if (prevLesson?.isOrientationLesson) continue;
        if (!checkLessonCompleted(prevLesson.id)) {
          return false;
        }
      }
      return true;
    },
    [
      flatLessons,
      orderedModules,
      completedLessons,
      reportData,
      isPrivilegedReviewer,
      isUnitOneGateBlocked,
      isModuleUnitOneOrHigher,
    ],
  );

  const hasUnfinishedVideoInLesson = useMemo(() => {
    if (isPrivilegedReviewer) return false;
    if (!activeLesson?.contents || !Array.isArray(activeLesson.contents)) return false;
    return activeLesson.contents.some(
      (c: any) =>
        c.type === "VIDEO" &&
        !isContentHiddenByVisibility(c) &&
        !isContentLockedUntilSubmitted(c, activeLesson.id) &&
        !isContentCompleted(c.id) &&
        !watchedVideos.has(c.id),
    );
  }, [
    activeLesson,
    completedContents,
    watchedVideos,
    isPrivilegedReviewer,
    isContentHiddenByVisibility,
    isContentLockedUntilSubmitted,
  ]);

  const hasActiveVideoInLesson = useMemo(() => {
    if (!activeLesson?.contents || !Array.isArray(activeLesson.contents)) return false;
    return activeLesson.contents.some(
      (c: any) =>
        c.type === "VIDEO" &&
        !isContentHiddenByVisibility(c) &&
        !isContentLockedUntilSubmitted(c, activeLesson.id),
    );
  }, [activeLesson, isContentHiddenByVisibility, isContentLockedUntilSubmitted]);

  const needsMoreVideoSeatTime = Boolean(
    isHealth && !isPrivilegedReviewer && hasActiveVideoInLesson && activeLessonSeconds < 30,
  );

  const handleMarkContentComplete = async (contentItem?: any) => {
    if (isReadOnlyPreview) return;
    const item = contentItem || activeItem;
    if (!item || !course?.id) return;
    if (item.itemType === "quiz" || item.itemType === "discussion") return;
    if (
      isHealth &&
      !isPrivilegedReviewer &&
      (item.itemType === "video" || item.type === "VIDEO") &&
      activeLessonSeconds < 30
    ) {
      toast.error(
        `Please watch actively for at least 30 seconds (${activeLessonSeconds}s / 30s) before completing this video.`,
      );
      return;
    }

    const contentId = Number(item.id);
    if (!contentId || isNaN(contentId)) return;

    const cKey = String(contentId);
    if (completedContents.has(cKey) || updateContentMutation.isPending) return;

    const currentModId = item.moduleId || activeModuleId || currentModule?.id;
    const lessonId = item.lessonId || activeLessonId;
    if (!currentModId || !lessonId) return;
    if (
      isHealth &&
      !isInstructor &&
      orientationItemKeyByLessonId.get(String(lessonId)) === "O-1"
    ) {
      toast.info(
        "Item O-1 (Welcome session) must be verified by an instructor or admin.",
      );
      return;
    }

    try {
      await updateContentMutation.mutateAsync({
        courseId: Number(course.id),
        moduleId: Number(currentModId),
        lessonId: Number(lessonId),
        contentId,
        status: "COMPLETED",
      });
      setCompletedContents((prev) => new Set(prev).add(cKey));
      toast.success("Progress saved: Content completed");

      try {
        const checkResult = await academyService.checkLessonComplete(
          course.id,
          lessonId,
        );
        if (
          checkResult?.completed ||
          checkResult?.isCompleted ||
          checkResult === true
        ) {
          setCompletedLessons((prev) => new Set(prev).add(String(lessonId)));
          await syncOrientationForLesson(lessonId);
        }
      } catch (_) {}
    } catch (err: any) {
      console.warn("Failed to update content progress:", err);
    }
  };

  const syncOrientationForLesson = async (
    lessonId: string | number,
  ): Promise<boolean> => {
    if (!isHealth || !cohortId || isReadOnlyPreview || isPrivilegedReviewer) {
      return false;
    }
    const itemKey = orientationItemKeyByLessonId.get(String(lessonId));
    if (!itemKey) return false;
    if (itemKey === "O-1" && !isInstructor) return false;
    if (orientationChecklistMap[itemKey]) return true;
    try {
      await updateOrientationItemMutation.mutateAsync({
        cohortId,
        itemKey,
        completed: true,
      });
      return true;
    } catch {
      return false;
    }
  };

  const handleToggleOrientationAgreement = async (
    itemCode: OrientationCode,
    completed: boolean,
  ) => {
    if (
      !isHealth ||
      !cohortId ||
      isReadOnlyPreview ||
      isPrivilegedReviewer ||
      updatingOrientationCode !== null
    ) {
      return;
    }
    if (itemCode === "O-1" && !isInstructor) {
      toast.info(
        "Item O-1 (Welcome session) must be verified by an instructor or admin.",
      );
      return;
    }

    const uncheckedChecklistCount = activeLessonChecklistContents.filter(
      (c: any) => !isContentCompleted(c?.id),
    ).length;
    if (completed && uncheckedChecklistCount > 0) {
      toast.info(
        `Complete all ${activeLessonChecklistContents.length} checklist items in this lesson before confirming ${itemCode}.`,
      );
      return;
    }
    if (completed && (needsMoreVideoSeatTime || hasUnfinishedVideoInLesson)) {
      toast.info(
        "Complete the required lesson video before confirming this orientation item.",
      );
      return;
    }

    setUpdatingOrientationCode(itemCode);
    try {
      await updateOrientationItemMutation.mutateAsync({
        cohortId,
        itemKey: itemCode,
        completed,
      });
      if (completed && activeLessonId && course?.id) {
        const lessonKey = String(activeLessonId);
        markCompleteMutation.mutate(
          { courseId: course.id, lessonId: lessonKey },
          {
            onSuccess: () => {
              setCompletedLessons((prev) => new Set(prev).add(lessonKey));
            },
            onError: () => {
              // Orientation item is already saved in backend orientationChecklist;
              // ignore if completeLesson is gated prior to O-9 agreement signing.
            },
          },
        );
      } else if (!completed && activeLessonId) {
        const lessonKey = String(activeLessonId);
        markedLessonsRef.current.delete(lessonKey);
        setCompletedLessons((prev) => {
          if (!prev.has(lessonKey)) return prev;
          const next = new Set(prev);
          next.delete(lessonKey);
          return next;
        });
      }
    } finally {
      setUpdatingOrientationCode(null);
    }
  };

  const completeLessonAndSync = async (
    lessonId: string | number,
    options?: { showCelebration?: boolean },
  ) => {
    if (isReadOnlyPreview || !course?.id) return;
    const lessonKey = String(lessonId);
    if (
      isHealth &&
      !isInstructor &&
      orientationItemKeyByLessonId.get(lessonKey) === "O-1"
    ) {
      toast.info(
        "Item O-1 (Welcome session) must be verified by an instructor or admin.",
      );
      return;
    }
    if (
      markedLessonsRef.current.has(lessonKey) ||
      markCompleteMutation.isPending
    ) {
      return;
    }

    const targetLesson = flatLessons.find(
      (l) => String(l.id) === String(lessonId),
    );
    const targetChecklists = extractLessonChecklistContents(targetLesson as any);
    if (targetChecklists.some((c: any) => !isContentCompleted(c?.id))) {
      toast.error(
        "Complete all checklist items in this lesson before marking it complete.",
      );
      return;
    }

    markedLessonsRef.current.add(lessonKey);
    const isOrientationItem = orientationItemKeyByLessonId.has(lessonKey);

    const handleCompletionSuccess = () => {
      setCompletedLessons((prev) => new Set(prev).add(lessonKey));
      if (options?.showCelebration) {
        const isModuleEnd = isLastItemInModule();
        setCelebration({
          isOpen: true,
          title: isModuleEnd
            ? "Module Mastered!"
            : `Lesson ${currentLessonIndex + 1 >= 0 ? currentLessonIndex + 1 : 1} complete!`,
          message: isModuleEnd
            ? "Excellent progress, keep up the momentum!"
            : `${activeLesson?.title || "Lesson"} · ${course?.title || "Course"}`,
          isLastItem: currentItemIndex === allItems.length - 1,
        });
      } else {
        toast.success("Lesson marked as complete!");
      }
    };

    const orientationSynced = await syncOrientationForLesson(lessonId);

    markCompleteMutation.mutate(
      { courseId: course.id, lessonId: lessonKey },
      {
        onSuccess: handleCompletionSuccess,
        onError: (err: unknown) => {
          markedLessonsRef.current.delete(lessonKey);
          if (isOrientationItem && orientationSynced) {
            handleCompletionSuccess();
            return;
          }
          const msg =
            err &&
            typeof err === "object" &&
            "response" in err
              ? (err as { response?: { data?: { message?: string } } }).response
                  ?.data?.message
              : undefined;
          toast.error(msg || "Failed to mark lesson complete.");
        },
      },
    );
  };

  const handleMarkComplete = () => {
    if (isReadOnlyPreview || !course?.id) return;
    if (
      activeLessonChecklistContents.some((c: any) => !isContentCompleted(c?.id))
    ) {
      toast.error(
        "Complete all checklist items in this lesson before marking it complete.",
      );
      return;
    }
    if (needsMoreVideoSeatTime) {
      toast.error(
        `Please engage with this video lesson for at least 30s of active seat-time (${activeLessonSeconds}s / 30s) before marking complete.`,
      );
      return;
    }
    if (hasUnfinishedVideoInLesson) {
      toast.error("Please watch all video content before marking the lesson complete.");
      return;
    }
    if (activeLessonId) {
      void completeLessonAndSync(activeLessonId, { showCelebration: true });
    }
  };

  const toggleModuleAccordion = useCallback((moduleId: string | number) => {
    const key = String(moduleId);
    setExpandedModules((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const ensureModuleExpanded = useCallback((moduleId?: string | number | null) => {
    if (moduleId === undefined || moduleId === null) return;
    const key = String(moduleId);
    setExpandedModules((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const resolveTargetModuleId = useCallback(
    (moduleId?: string | number | null, lessonId?: string | number | null) => {
      if (moduleId !== undefined && moduleId !== null) return moduleId;
      if (lessonId === undefined || lessonId === null) return null;
      const parentMod = orderedModules.find((m) =>
        m.lessons?.some((l) => String(l.id) === String(lessonId)),
      );
      return parentMod?.id ?? null;
    },
    [orderedModules],
  );

  const handleNextItem = () => {
    const previousModuleId = activeModuleId ?? currentModule?.id;
    let targetIndex = currentItemIndex;
    if (targetIndex === -1 && activeLessonId) {
      targetIndex = allItems.findIndex((item) => item.lessonId === activeLessonId);
    }

    if (targetIndex >= 0 && targetIndex < allItems.length - 1) {
      const nItem = allItems[targetIndex + 1];
      if (nItem) {
        if (nItem.lessonId && nItem.lessonId !== activeLessonId && !isLessonUnlocked(nItem.lessonId)) {
          toast.error("Please complete the current lesson before unlocking the next lesson.");
          return;
        }
        setActiveItemId(nItem.id);
        setActiveItemType(nItem.itemType);
        if (nItem.lessonId) {
          setActiveLessonId(nItem.lessonId);
        }
        const targetModuleId = resolveTargetModuleId(nItem.moduleId, nItem.lessonId);
        if (targetModuleId) {
          setActiveModuleId(targetModuleId);
          if (String(targetModuleId) !== String(previousModuleId)) {
            ensureModuleExpanded(targetModuleId);
          }
        }
        mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    // Advance to next lesson in current course
    if (currentLessonIndex >= 0 && currentLessonIndex < flatLessons.length - 1) {
      const nLesson = flatLessons[currentLessonIndex + 1];
      if (nLesson) {
        if (!isLessonUnlocked(nLesson.id)) {
          toast.error("Please complete the current lesson before unlocking the next lesson.");
          return;
        }
        setActiveLessonId(nLesson.id);
        const lessonItems = allItems.filter((i) => i.lessonId === nLesson.id);
        if (lessonItems.length > 0) {
          setActiveItemId(lessonItems[0].id);
          setActiveItemType(lessonItems[0].itemType);
        } else {
          setActiveItemId(null);
          setActiveItemType("reading");
        }
        const targetModuleId = resolveTargetModuleId(lessonItems[0]?.moduleId, nLesson.id);
        if (targetModuleId) {
          setActiveModuleId(targetModuleId);
          if (String(targetModuleId) !== String(previousModuleId)) {
            ensureModuleExpanded(targetModuleId);
          }
        }
        mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    // At the end of the current course: advance to next enrolled course or dashboard
    const nextEnrolledCourse = enrollments?.find(
      (e: any) =>
        String(e.courseId || e.course?.id) !== String(id) &&
        (e.status === "ACTIVE" || e.status === "IN_PROGRESS"),
    );
    if (nextEnrolledCourse) {
      const nextCourseId = nextEnrolledCourse.courseId || nextEnrolledCourse.course?.id;
      navigate(`/learn/${nextCourseId}`);
    } else {
      navigate("/dashboard");
    }
  };

  const handlePrevItem = () => {
    const previousModuleId = activeModuleId ?? currentModule?.id;
    let targetIndex = currentItemIndex;
    if (targetIndex === -1 && activeLessonId) {
      targetIndex = allItems.findIndex((item) => item.lessonId === activeLessonId);
    }

    if (targetIndex > 0) {
      const pItem = allItems[targetIndex - 1];
      if (pItem) {
        setActiveItemId(pItem.id);
        setActiveItemType(pItem.itemType);
        if (pItem.lessonId) {
          setActiveLessonId(pItem.lessonId);
        }
        const targetModuleId = resolveTargetModuleId(pItem.moduleId, pItem.lessonId);
        if (targetModuleId) {
          setActiveModuleId(targetModuleId);
          if (String(targetModuleId) !== String(previousModuleId)) {
            ensureModuleExpanded(targetModuleId);
          }
        }
        mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    if (currentLessonIndex > 0) {
      const pLesson = flatLessons[currentLessonIndex - 1];
      if (pLesson) {
        setActiveLessonId(pLesson.id);
        const lessonItems = allItems.filter((i) => i.lessonId === pLesson.id);
        if (lessonItems.length > 0) {
          const lastItem = lessonItems[lessonItems.length - 1];
          setActiveItemId(lastItem.id);
          setActiveItemType(lastItem.itemType);
        } else {
          setActiveItemId(null);
          setActiveItemType("reading");
        }
        const targetModuleId = resolveTargetModuleId(
          lessonItems[lessonItems.length - 1]?.moduleId,
          pLesson.id,
        );
        if (targetModuleId) {
          setActiveModuleId(targetModuleId);
          if (String(targetModuleId) !== String(previousModuleId)) {
            ensureModuleExpanded(targetModuleId);
          }
        }
        mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const handleOptionSelect = (exerciseId: string, option: string) => {
    setSelectedAnswers((prev) => ({ ...prev, [exerciseId]: option }));
  };

  const handleMaslowLevelChange = (
    exerciseId: string,
    levelKey: string,
    value: string,
  ) => {
    setSelectedAnswers((prev) => {
      const currentObj = parseMaslowAnswer(prev[exerciseId]);
      const updatedObj = { ...currentObj, [levelKey]: value };
      const serialized = JSON.stringify(updatedObj);

      if (isHealth && !quizSubmitted && !isReadOnlyPreview) {
        if (autosaveTimersRef.current[exerciseId]) {
          clearTimeout(autosaveTimersRef.current[exerciseId]);
        }
        setAutosaveStatus((s) => ({ ...s, [exerciseId]: "saving" }));
        autosaveTimersRef.current[exerciseId] = setTimeout(() => {
          academyService
            .autosaveExercise(exerciseId, updatedObj)
            .then(() => {
              setAutosaveStatus((s) => ({ ...s, [exerciseId]: "saved" }));
            })
            .catch(() => {
              setAutosaveStatus((s) => ({ ...s, [exerciseId]: "error" }));
            });
        }, 800);
      }

      return { ...prev, [exerciseId]: serialized };
    });
  };

  const renderRequiredReadings = (
    wrapperClassName = "bg-white rounded-2xl p-5 sm:p-6 lg:p-7 border border-slate-200/80 shadow-xs space-y-3",
  ) => {
    if (!Array.isArray(lessonReadings) || lessonReadings.length === 0) {
      return null;
    }
    return (
      <div className={wrapperClassName}>
        <h3 className="text-sm sm:text-base lg:text-lg font-heading font-bold text-slate-900 flex items-center gap-2 m-0">
          <BookOpen className="w-4 h-4 lg:w-5 lg:h-5 text-[#0A65A0]" />
          Required Textbook Readings
        </h3>
        <div className="space-y-2.5">
          {lessonReadings.map((reading: any) => (
            <div
              key={reading.id}
              className="p-3.5 lg:p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs sm:text-sm lg:text-base flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <span className="font-semibold text-slate-900 block">
                  {reading.textbook?.title || "Course Textbook"}
                  {reading.textbook?.edition
                    ? ` (${reading.textbook.edition})`
                    : ""}
                </span>
                {reading.chapters && (
                  <span className="text-slate-600 text-xs lg:text-sm">{reading.chapters}</span>
                )}
              </div>
              {reading.pageRange && (
                <Badge
                  variant="outline"
                  className="text-[11px] lg:text-xs font-semibold bg-white shrink-0 text-slate-700 self-start sm:self-auto"
                >
                  {reading.pageRange}
                </Badge>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const isYouTube = (url?: string) => {
    if (!url) return false;
    return url.includes("youtube.com") || url.includes("youtu.be");
  };

  const getYouTubeEmbedUrl = (url: string) => {
    let videoId = "";
    try {
      if (url.includes("youtu.be/")) {
        videoId = url.split("youtu.be/")[1].split("?")[0];
      } else if (url.includes("youtube.com/watch")) {
        videoId = new URL(url).searchParams.get("v") || "";
      } else if (url.includes("youtube.com/embed/")) {
        videoId = url.split("youtube.com/embed/")[1].split("?")[0];
      }
    } catch (e) {}
    const origin = window.location.origin;
    return `https://www.youtube.com/embed/${videoId}?autoplay=0&rel=0&enablejsapi=1&origin=${origin}`;
  };

  const getFullUrl = (url?: string) => resolveMediaUrl(url, { withAuth: true });

  const parseOptions = (options: any): string[] => {
    if (Array.isArray(options)) return options;
    if (typeof options === "string") {
      try {
        const parsed = JSON.parse(options);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return options
          .split(",")
          .map((o: string) => o.trim())
          .filter(Boolean);
      }
    }
    return [];
  };

  const formatModuleHeaderParts = (
    mod: any,
    fallbackIndex?: number,
    includeFallbackUnit = false,
  ) => {
    const rawTitle = (mod?.title || "").trim();
    const hasUnitNum = mod?.unitNumber !== undefined && mod?.unitNumber !== null;
    const unitNum = hasUnitNum ? Number(mod.unitNumber) : null;
    const unitLabel =
      isHealth && unitNum !== null
        ? unitNum === 0
          ? "MODULE 0"
          : `UNIT ${unitNum}`
        : includeFallbackUnit && fallbackIndex !== undefined && fallbackIndex >= 0
          ? `UNIT ${fallbackIndex + 1}`
          : null;

    let cleanTitle = rawTitle;
    if (cleanTitle) {
      const match = cleanTitle.match(
        /^(?:module|mod|unit)\s*(\d+)\s*[:.\-–—·]*\s*(.*)$/i,
      );
      if (match) {
        const titleNum = Number(match[1]);
        const remainder = (match[2] || "").trim();
        if (unitNum !== null ? titleNum === unitNum : Boolean(unitLabel)) {
          cleanTitle = remainder;
        }
      }
    }

    return {
      unitLabel,
      title: cleanTitle || (!unitLabel ? "Module" : ""),
    };
  };

  const normalizeComparableTitle = (value?: string | null) =>
    (value || "")
      .trim()
      .replace(/^\d+(?:[-.]\d+)*\s*[:.\-–—·]*\s+/, "")
      .replace(/\s+/g, " ")
      .toLowerCase();

  const areTitlesRedundant = (a?: string | null, b?: string | null) => {
    if (!a || !b) return false;
    const normA = normalizeComparableTitle(a);
    const normB = normalizeComparableTitle(b);
    if (!normA || !normB) return false;
    return normA === normB || normA.includes(normB) || normB.includes(normA);
  };

  const formatLessonDisplayTitle = (lesson: any, index: number) => {
    const raw = (lesson?.title || "").trim();
    if (!raw) return `Lesson ${index >= 0 ? index + 1 : 1}`;
    if (/^\d+(?:[-.]\d+)?\b/.test(raw)) return raw;
    return `Lesson ${index >= 0 ? index + 1 : 1} · ${raw}`;
  };

  // Reusable Split Hero Box (Navy media banner + optional learning objective)
  const renderHeroObjectiveBox = (title?: string, description?: string) => {
    const isCompleted = isLessonCompleted || isContentCompleted(activeItem?.id);
    const estimatedHours = Number((activeLesson as any)?.estimatedHours || 0);
    const objectiveText =
      description ||
      (activeLesson as any)?.description ||
      (activeLesson as any)?.mappedCompetency ||
      (currentModule as any)?.description ||
      "";
    const resolvedHeroTitle = title || activeLesson?.title || activeItem?.title || "Lesson";

    return (
      <div className="w-full rounded-2xl overflow-hidden shadow-xs border border-slate-200/80 bg-white grid grid-cols-1 lg:grid-cols-12 mb-6">
        {/* Left half: Deep navy media banner */}
        <div
          className={cn(
            "bg-[#0B2545] p-6 sm:p-7 lg:p-8 flex flex-col justify-between text-white min-h-[170px] lg:min-h-[195px] relative overflow-hidden",
            objectiveText ? "lg:col-span-7" : "lg:col-span-12",
          )}
        >
          <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-blue-500/10 pointer-events-none blur-2xl" />

          <div className="relative z-10 flex items-start justify-between">
            <button
              type="button"
              onClick={() => {
                if (activeItemType === "reading") {
                  const el = document.getElementById("reading-content-card");
                  el?.scrollIntoView({ behavior: "smooth" });
                } else if (activeItemType === "video") {
                  const el = document.getElementById("video-content-card");
                  el?.scrollIntoView({ behavior: "smooth" });
                }
              }}
              className="w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-[#F16A1C] hover:bg-[#D75812] flex items-center justify-center text-white shadow-lg transition-all cursor-pointer group"
              aria-label="Scroll to lesson content"
            >
              <Play className="w-5 h-5 fill-white ml-0.5 group-hover:scale-110 transition-transform" />
            </button>

            {isCompleted && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs lg:text-sm font-semibold backdrop-blur-xs">
                <CheckCircle2 className="w-3.5 h-3.5 lg:w-4 lg:h-4" /> Completed
              </span>
            )}
          </div>

          <div className="relative z-10 mt-6">
            <span className="text-[11px] lg:text-xs font-bold tracking-wider text-slate-300 uppercase block">
              LESSON {currentLessonIndex + 1 >= 0 ? currentLessonIndex + 1 : 1}
              {estimatedHours > 0 ? ` · ${estimatedHours}H` : ""}
            </span>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-semibold font-heading text-white tracking-tight mt-1.5 m-0">
              {resolvedHeroTitle}
            </h2>
          </div>
        </div>

        {/* Right half: Learning Objective banner (only when real objective data exists) */}
        {objectiveText && (
          <div className="lg:col-span-5 bg-[#EBF3FA] p-6 sm:p-7 lg:p-8 flex flex-col justify-center border-t lg:border-t-0 lg:border-l border-blue-100/80">
            <span className="text-[11px] lg:text-xs font-bold text-[#0A65A0] tracking-wider uppercase mb-2 flex items-center gap-1.5">
              LEARNING OBJECTIVE
            </span>
            <p className="text-xs sm:text-sm lg:text-base font-medium text-slate-800 leading-relaxed m-0">
              {objectiveText}
            </p>
          </div>
        )}
      </div>
    );
  };

  // ── Loading ───────────────────────────────────────────────────────────────
  if (isLoading || isReportLoading) {
    return (
      <div className="min-h-screen bg-[#F2F5FB] flex h-[100dvh]">
        <div className="hidden lg:flex w-84 xl:w-96 h-full bg-white border-r border-[#E1E7F1] p-5 flex-col gap-3">
          <Skeleton className="h-8 w-36 mb-2" />
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-10 w-full rounded-xl" />
          ))}
        </div>
        <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          <Skeleton className="h-[220px] w-full rounded-2xl" />
          <Skeleton className="h-8 w-2/3 rounded-xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F2F5FB] p-6 text-center">
        <h2 className="text-2xl lg:text-3xl font-heading font-bold text-slate-900 mb-2">
          Course not found
        </h2>
        <p className="text-sm lg:text-base text-slate-500 mb-6 max-w-md">
          We couldn&apos;t find the course you&apos;re looking for.
        </p>
        <Button onClick={() => navigate("/dashboard")} className="rounded-xl h-11 px-6 bg-[#0A65A0] text-white text-sm lg:text-base font-semibold">
          Return to My Learning
        </Button>
      </div>
    );
  }

  if (!enrollmentsLoading && !isEnrolled && !isPrivilegedReviewer) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F2F5FB] p-6 text-center">
        <div className="w-20 h-20 bg-amber-50 rounded-2xl flex items-center justify-center mb-6 border border-amber-200 shadow-xs">
          <Lock className="w-10 h-10 text-amber-500" />
        </div>
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-heading font-bold text-slate-900 mb-2 tracking-tight">
          Access Restricted
        </h2>
        <p className="text-slate-500 mb-8 max-w-md leading-relaxed text-sm lg:text-base">
          {enrollment?.status === "PENDING"
            ? "Your enrollment is pending. Payment or approval may be required."
            : "You are not enrolled in this course. Enroll to get access."}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <Button
            onClick={() => navigate(`/courses/${id}`)}
            className="rounded-xl h-11 px-6 bg-[#0A65A0] hover:bg-[#084B78] text-white font-semibold text-sm lg:text-base"
          >
            {enrollment?.status === "PENDING"
              ? "View Enrollment Status"
              : "Go to Enrollment Page"}
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("/dashboard")}
            className="rounded-xl h-11 px-6 font-semibold text-sm lg:text-base border-slate-200"
          >
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const handleToggleChecklistContent = async (
    contentItem: any,
    checked: boolean,
  ) => {
    const lessonId = activeLesson?.id || activeLessonId;
    const modId = activeModuleId || currentModule?.id;
    const contentId = Number(contentItem?.id);
    if (
      !course?.id ||
      !lessonId ||
      !modId ||
      !contentId ||
      isNaN(contentId) ||
      isReadOnlyPreview ||
      isPrivilegedReviewer ||
      togglingChecklistContentId !== null
    ) {
      return;
    }
    if (isActiveLessonInstructorLocked) {
      toast.info(
        "Item O-1 (Welcome session) must be verified by an instructor or admin.",
      );
      return;
    }

    const cKey = String(contentId);
    const allChecklistDoneAfterToggle = activeLessonChecklistContents.every(
      (c: any) => {
        const itemIdStr = String(c?.id || "");
        if (itemIdStr === cKey) return checked;
        return isContentCompleted(c?.id);
      },
    );

    setTogglingChecklistContentId(cKey);
    try {
      await updateContentMutation.mutateAsync({
        courseId: Number(course.id),
        moduleId: Number(modId),
        lessonId: Number(lessonId),
        contentId,
        status: checked ? "COMPLETED" : "NOT_STARTED",
      });
      setCompletedContents((prev) => {
        const next = new Set(prev);
        if (checked) next.add(cKey);
        else next.delete(cKey);
        return next;
      });

      if (!checked) {
        markedLessonsRef.current.delete(String(lessonId));
        setCompletedLessons((prev) => {
          if (!prev.has(String(lessonId))) return prev;
          const next = new Set(prev);
          next.delete(String(lessonId));
          return next;
        });
        if (
          isHealth &&
          cohortId &&
          activeOrientationItem &&
          !activeOrientationItem.instructorOnly &&
          activeOrientationItem.completed
        ) {
          await updateOrientationItemMutation.mutateAsync({
            cohortId,
            itemKey: activeOrientationItem.code,
            completed: false,
          });
        }
      } else if (allChecklistDoneAfterToggle) {
        try {
          const checkResult = await academyService.checkLessonComplete(
            course.id,
            lessonId,
          );
          if (
            checkResult?.completed ||
            checkResult?.isCompleted ||
            checkResult === true
          ) {
            setCompletedLessons((prev) => new Set(prev).add(String(lessonId)));
            await syncOrientationForLesson(lessonId);
          }
        } catch {
          // Best-effort lesson completion check
        }
      }
    } catch {
      toast.error("Failed to save checklist item.");
    } finally {
      setTogglingChecklistContentId(null);
    }
  };

  const renderLessonChecklistItems = () => {
    if (
      activeLessonChecklistContents.length === 0 ||
      (isHealth && activeOrientationItem)
    ) {
      return null;
    }
    const checkedCount = activeLessonChecklistContents.filter((c: any) =>
      isContentCompleted(c?.id),
    ).length;

    return (
      <div className="bg-white rounded-2xl border border-[#E1E7F1] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-base font-heading font-semibold text-[#0F1B34] m-0">
              Lesson Checklist
            </h3>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 w-fit">
            {checkedCount}/{activeLessonChecklistContents.length} completed
          </span>
        </div>

        <div className="space-y-2.5">
          {activeLessonChecklistContents.map((c: any) => {
            const cid = String(c?.id || "");
            const isChecked = isContentCompleted(c?.id);
            const isRowBusy = togglingChecklistContentId === cid;
            const isRowDisabled =
              isReadOnlyPreview ||
              isPrivilegedReviewer ||
              isActiveLessonInstructorLocked ||
              isRowBusy;

            return (
              <label
                key={cid}
                className={cn(
                  "flex items-start gap-3 p-3.5 rounded-xl border transition-all select-none",
                  isChecked
                    ? "border-emerald-200 bg-emerald-50/50"
                    : "border-[#E1E7F1] bg-[#F8FAFC] hover:border-[#0A65A0]/40 hover:bg-blue-50/30",
                  isRowDisabled
                    ? "cursor-not-allowed opacity-85"
                    : "cursor-pointer",
                )}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={isRowDisabled}
                  onChange={(e) =>
                    void handleToggleChecklistContent(c, e.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A65A0] focus:ring-[#0A65A0] shrink-0 disabled:opacity-60"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-[13px] font-medium text-[#0F1B34] leading-snug block">
                      {c?.title}
                    </span>
                    {isRowBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0A65A0] shrink-0" />
                    ) : isChecked ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : null}
                  </div>
                  {c?.body && (
                    <p className="text-[11px] sm:text-xs text-[#5A6B8C] whitespace-pre-wrap m-0">
                      {c.body}
                    </p>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </div>
    );
  };

  const renderOrientationAgreementCard = () => {
    if (!isHealth || !activeOrientationItem) return null;
    const { agreementPrompt } = extractLessonOrientationConfig(
      activeLesson as any,
    );
    const subChecklistItems: LessonSubChecklistItem[] =
      activeLessonChecklistContents.map((c: any) => ({
        id: String(c?.id || ""),
        title: String(c?.title || ""),
        body: c?.body || null,
        completed: isContentCompleted(c?.id),
        lessonId: String(activeLesson?.id || activeLessonId || ""),
        moduleId: String(activeModuleId || currentModule?.id || ""),
      }));
    const extraBlockerMessage =
      needsMoreVideoSeatTime || hasUnfinishedVideoInLesson
        ? "Watch the lesson video before confirming"
        : null;

    return (
      <OrientationItemAgreementCard
        item={activeOrientationItem}
        variant="lesson"
        canVerifyInstructorOnly={isInstructor}
        isOrientationComplete={isOrientationComplete}
        isUpdating={updatingOrientationCode === activeOrientationItem.code}
        isReadOnlyPreview={isReadOnlyPreview || isPrivilegedReviewer}
        hasCohort={Boolean(cohortId)}
        cohortId={cohortId}
        completedCount={orientationCompletedCount}
        totalItems={orientationTotalCount}
        agreementLabel={agreementPrompt || undefined}
        lessonDescription={
          (activeLesson as { description?: string | null } | undefined)
            ?.description
        }
        subChecklistItems={subChecklistItems}
        togglingSubItemId={togglingChecklistContentId}
        onToggleSubItem={(sub, checked) =>
          handleToggleChecklistContent({ id: sub.id }, checked)
        }
        extraBlockerMessage={extraBlockerMessage}
        onToggle={handleToggleOrientationAgreement}
      />
    );
  };

  // ── Content renderer ──────────────────────────────────────────────────────
  const renderActiveContent = () => {
    if (
      isHealth &&
      isUnitOneGateBlocked &&
      activeLessonId &&
      isModuleUnitOneOrHigher(currentModule, currentModuleIndex)
    ) {
      return (
        <div className="rounded-2xl bg-white border border-amber-200 shadow-xs p-5 sm:p-8 text-center space-y-5 max-w-2xl mx-auto my-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] lg:text-xs font-bold uppercase tracking-wider">
              WABON Compliance Gate
            </Badge>
            <h3 className="text-lg lg:text-xl font-heading font-bold text-slate-900 m-0">
              Complete Orientation &amp; Enrollment Agreement to Unlock Unit 1+
            </h3>
            <p className="text-xs sm:text-sm lg:text-base text-slate-600 max-w-md mx-auto leading-relaxed">
              Module 0 remains accessible, while Units 1–9 require both your Orientation Checklist and signed Enrollment Agreement.
            </p>
          </div>
          <div className="max-w-sm mx-auto rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs lg:text-sm space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Orientation Checklist</span>
              <span className={isOrientationComplete ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"}>
                {isOrientationComplete
                  ? "Completed"
                  : orientationCompletedCount > 0
                    ? `${orientationCompletedCount}/9 verified${!orientationChecklistMap["O-1"] && orientationCompletedCount >= 8 ? " (awaiting O-1)" : ""}`
                    : "Incomplete"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Enrollment Agreement</span>
              <span className={isAgreementSigned ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"}>
                {isAgreementSigned ? "Signed" : "Pending Signature"}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!isOrientationComplete && (
              <Button
                onClick={() =>
                  navigate(
                    `/orientation?cohortId=${cohortId}&redirect=${encodeURIComponent(`/learn/${course.id}`)}`,
                  )
                }
                className="bg-[#0A65A0] hover:bg-[#084B78] text-white text-xs lg:text-sm font-semibold rounded-xl h-9 lg:h-10 px-4"
              >
                Go to Orientation
              </Button>
            )}
            {!isAgreementSigned && (
              <Button
                variant="outline"
                onClick={() => navigate(`/admissions?cohortId=${cohortId}`)}
                className="border-amber-300 text-amber-800 hover:bg-amber-50 text-xs lg:text-sm font-semibold rounded-xl h-9 lg:h-10 px-4"
              >
                Sign Agreement
              </Button>
            )}
          </div>
        </div>
      );
    }

    if (
      isHealth &&
      activeItem &&
      activeItemType !== "quiz" &&
      activeItemType !== "discussion" &&
      isContentLockedUntilSubmitted(activeItem, activeLessonId)
    ) {
      return (
        <div className="rounded-2xl bg-white border border-amber-200 shadow-xs p-5 sm:p-8 text-center space-y-4 max-w-2xl mx-auto my-6">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] lg:text-xs font-bold uppercase">
              Answer Key Locked
            </Badge>
            <h3 className="text-base lg:text-lg font-heading font-bold text-slate-900 m-0">
              {activeItem.title}
            </h3>
            <p className="text-xs sm:text-sm lg:text-base text-slate-600 max-w-md mx-auto leading-relaxed">
              Submit this lesson&apos;s activity or quiz first to unlock the KEY answer video and solution walkthrough.
            </p>
          </div>
        </div>
      );
    }

    // ── Quiz ─────────────────────────────────────────────────────────────
    if (activeItemType === "quiz") {
      const rawExercises = detailedExercises || [];
      const exercisesList = quizSubmitted
        ? rawExercises
        : rawExercises.map((ex: any) => {
            const scrubbed = { ...ex };
            delete scrubbed.correctAnswer;
            return scrubbed;
          });

      return (
        <div className="space-y-6 pb-20">
          {/* Quiz summary card */}
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 lg:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-[#8B5CF6] border border-purple-200/80 shrink-0">
                <HelpCircle size={24} />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] lg:text-xs font-bold tracking-wider uppercase text-[#8B5CF6] bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                  Assessment
                </span>
                <h3 className="text-base sm:text-lg lg:text-xl font-bold text-slate-900 font-heading m-0 mt-1">
                  {activeItem?.title || "Lesson Assessment"}
                </h3>
                {quizSubmitted ? (
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-xs sm:text-sm lg:text-base font-semibold text-emerald-600">
                      Score: {quizScore} / {exercisesList.length}
                    </span>
                    <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px] lg:text-xs px-2 py-0.5">
                      {exercisesList.length > 0
                        ? `${Math.round((quizScore / exercisesList.length) * 100)}%`
                        : "0%"}
                    </Badge>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm lg:text-base text-slate-500 font-medium mt-1 m-0">
                    {exercisesList.length} Questions · Answer all questions to submit.
                  </p>
                )}
              </div>
            </div>

            {/* Monitored Security Status indicators */}
            {!quizSubmitted && isExamAttested && (
              <div className="flex items-center flex-wrap gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs lg:text-sm font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                  <span>Monitored</span>
                </div>
                {tabSwitchViolations > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs lg:text-sm font-semibold animate-pulse">
                    <AlertTriangle className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                    <span>{tabSwitchViolations} Warning(s)</span>
                  </div>
                )}
                {timeRemainingSeconds !== null && (
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs lg:text-sm font-mono font-semibold">
                    <Clock className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-slate-500" />
                    <span>
                      {Math.floor(timeRemainingSeconds / 60)}:
                      {String(timeRemainingSeconds % 60).padStart(2, "0")}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {renderOrientationAgreementCard()}

          {/* Pre-quiz Unit Security Check (HEALTH courses only) */}
          {isHealth && currentUnitExamStatus && !quizSubmitted && (
            <div
              className={cn(
                "rounded-xl border p-4 text-xs sm:text-sm lg:text-base flex flex-col sm:flex-row sm:items-center justify-between gap-3",
                isUnitExamBlockedBySecurity
                  ? "bg-rose-50 border-rose-200 text-rose-900"
                  : "bg-blue-50/70 border-blue-200 text-blue-900",
              )}
            >
              <div className="flex items-start gap-2.5">
                {isUnitExamBlockedBySecurity ? (
                  <Lock className="w-4 h-4 lg:w-5 lg:h-5 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <ShieldCheck className="w-4 h-4 lg:w-5 lg:h-5 text-blue-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold block">
                    {isUnitExamBlockedBySecurity
                      ? "Unit Exam Pre-Check Blocked"
                      : "WABON Pre-Quiz Security Check Passed"}
                  </span>
                  <span className="text-[11px] sm:text-xs lg:text-sm">
                    {currentUnitExamStatus.blockedReason ||
                      currentUnitExamStatus.message ||
                      (isUnitExamBlockedBySecurity
                        ? "This unit assessment is currently locked by exam security rules."
                        : "Tab-switch and window-blur telemetry will be logged during this assessment.")}
                  </span>
                </div>
              </div>
              {currentUnitExamStatus.attemptsUsed !== undefined && (
                <Badge variant="outline" className="bg-white text-[11px] lg:text-xs font-semibold shrink-0 self-start sm:self-auto">
                  Attempts: {currentUnitExamStatus.attemptsUsed}
                  {currentUnitExamStatus.maxAttempts
                    ? ` / ${currentUnitExamStatus.maxAttempts}`
                    : ""}
                </Badge>
              )}
            </div>
          )}

          {/* Student Identity Verification Gate */}
          {isUnitExamBlockedBySecurity ? (
            <div className="rounded-2xl bg-white border border-rose-200 p-6 sm:p-8 text-center space-y-3 shadow-xs">
              <Lock className="w-8 h-8 text-rose-500 mx-auto" />
              <h4 className="text-sm sm:text-base lg:text-lg font-bold text-slate-900 m-0">
                Quiz Locked by Unit Exam Security
              </h4>
              <p className="text-xs sm:text-sm lg:text-base text-slate-600 max-w-md mx-auto">
                {currentUnitExamStatus?.blockedReason ||
                  "You cannot begin this unit assessment right now. Please contact your instructor if you need a reset."}
              </p>
            </div>
          ) : !quizSubmitted && !isExamAttested ? (
            <ExamIdentityVerificationCard
              key={currentQuizKey ?? "quiz-verification"}
              user={user}
              questionsCount={exercisesList.length}
              attestationChecked={attestationChecked}
              onAttestationChange={(checked) => {
                const quizKey = currentQuizKey;
                if (!quizKey) return;
                setAttestationCheckedKeys((prev) => ({
                  ...prev,
                  [quizKey]: checked,
                }));
              }}
              isReadOnlyPreview={isReadOnlyPreview}
              isStartingExam={isStartingExam}
              onBeginExam={async ({ idPhotoUrl, webcamSnapUrl }) => {
                const quizKey = currentQuizKey;
                if (!quizKey) return;
                if (isReadOnlyPreview) {
                  setAttestedQuizKeys((prev) => ({
                    ...prev,
                    [quizKey]: true,
                  }));
                  return;
                }
                if (!idPhotoUrl || !webcamSnapUrl) {
                  toast.error(
                    "Government Photo ID and Candidate Webcam Snapshot are both required before beginning the exam."
                  );
                  return;
                }
                const targetExerciseId = exercisesList[0]?.id;
                if (!targetExerciseId) {
                  toast.error("No assessment questions found for this lesson.");
                  return;
                }
                setIsStartingExam(true);
                try {
                  const session = await examSecurityService.startSession({
                    exerciseId: targetExerciseId,
                    idPhotoUrl,
                    webcamSnapUrl,
                    honorCodeAccepted: true,
                    userAgent: navigator.userAgent,
                  });
                  const sid = session?.sessionId ?? session?.id;
                  if (sid) {
                    setExamSessionsByKey((prev) => ({
                      ...prev,
                      [quizKey]: sid,
                    }));
                  }
                  setTabSwitchViolations(0);
                  setTimeRemainingSeconds(
                    Math.max(exercisesList.length * 120, 300)
                  );
                  setAttestedQuizKeys((prev) => ({
                    ...prev,
                    [quizKey]: true,
                  }));
                  toast.success(
                    "Identity verified. Monitored examination session started."
                  );
                } catch (err) {
                  console.warn(
                    "[ExamSecurity] Failed to register proctored exam session:",
                    err
                  );
                  const rawApiMsg =
                    err &&
                    typeof err === "object" &&
                    "response" in err
                      ? (
                          err as {
                            response?: {
                              data?: { message?: string | string[] };
                            };
                          }
                        ).response?.data?.message
                      : undefined;
                  const apiMsg =
                    typeof rawApiMsg === "string"
                      ? rawApiMsg
                      : Array.isArray(rawApiMsg)
                        ? rawApiMsg.join(", ")
                        : null;
                  const message =
                    apiMsg ||
                    (err instanceof Error ? err.message : null) ||
                    "Failed to start monitored exam session. Please verify your uploads and try again.";
                  toast.error(message);
                } finally {
                  setIsStartingExam(false);
                }
              }}
            />
          ) : (
            <>
              {/* First-Week Attendance Gate Notice */}
              {exercisesList.some((ex: any) => ex.isWeekOneAttendanceGate) && (
                <div className="p-4 rounded-xl bg-emerald-50/90 border border-emerald-200/90 text-emerald-900 text-xs sm:text-sm lg:text-base flex items-start sm:items-center gap-3 shadow-xs">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                  <div>
                    <span className="font-semibold block text-emerald-950">
                      First-Week Academic Attendance Verification Gate
                    </span>
                    <span className="text-[11px] sm:text-xs lg:text-sm text-emerald-800">
                      Submitting this designated exercise confirms your active academic engagement and automatically verifies your present attendance on the cohort enrollment census.
                    </span>
                  </div>
                </div>
              )}

              {/* Questions */}
              {exercisesList.map((exercise: any, index: number) => {
                const options = parseOptions(exercise.options);
                return (
                  <div
                    key={exercise.id}
                    className="rounded-2xl bg-white border border-slate-200/80 shadow-xs p-4 sm:p-6 lg:p-7 select-none space-y-4"
                    onCopy={(e) => {
                      if (!quizSubmitted) {
                        e.preventDefault();
                        toast.error("Copying questions is disabled during secure examination sessions.");
                      }
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] lg:text-xs font-bold text-purple-700 uppercase tracking-wider bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-md">
                          Question {index + 1}
                        </span>
                        {exercise.isWeekOneAttendanceGate && (
                          <Badge className="bg-emerald-50 text-emerald-800 border-emerald-300 text-[10px] lg:text-xs font-medium">
                            Week 1 Attendance Gate
                          </Badge>
                        )}
                      </div>
                      {exercise.rubric && (
                        <Badge className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] lg:text-xs font-medium">
                          Rubric Assessed ({exercise.points} pts)
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm sm:text-base lg:text-lg font-bold text-slate-900 leading-snug font-heading">
                      {exercise.question}
                    </div>

                    {exercise.rubric && (
                      <div className="mb-2">
                        <RubricCriteriaTable rubric={exercise.rubric} compact />
                      </div>
                    )}

                    {isMaslowExercise(exercise) ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <label className="text-[11px] lg:text-xs font-semibold text-[#0A65A0] uppercase tracking-wider">
                            Maslow&apos;s Hierarchy of Needs · 5-Level Pyramid Response
                          </label>
                          {autosaveStatus[exercise.id] === "saving" && (
                            <span className="text-[11px] lg:text-xs text-slate-500 font-medium">
                              Saving draft...
                            </span>
                          )}
                          {autosaveStatus[exercise.id] === "saved" && (
                            <span className="text-[11px] lg:text-xs text-emerald-600 font-semibold">
                              Autosaved
                            </span>
                          )}
                          {autosaveStatus[exercise.id] === "error" && (
                            <span className="text-[11px] lg:text-xs text-rose-600 font-medium">
                              Autosave failed
                            </span>
                          )}
                        </div>
                        <div className="space-y-2.5">
                          {MASLOW_LEVELS.map((lvl) => {
                            const maslowValues = parseMaslowAnswer(
                              selectedAnswers[exercise.id],
                            );
                            return (
                              <div
                                key={lvl.key}
                                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 lg:p-4 space-y-1.5"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                                  <span className="text-xs sm:text-sm lg:text-base font-bold text-slate-800">
                                    {lvl.label}
                                  </span>
                                  <span className="text-[11px] lg:text-xs text-slate-500">
                                    {lvl.hint}
                                  </span>
                                </div>
                                <textarea
                                  value={maslowValues[lvl.key] || ""}
                                  disabled={quizSubmitted || isReadOnlyPreview}
                                  onChange={(e) =>
                                    handleMaslowLevelChange(
                                      exercise.id,
                                      lvl.key,
                                      e.target.value,
                                    )
                                  }
                                  placeholder={`Identify resident needs and CNA actions for ${lvl.label}...`}
                                  className="w-full min-h-[72px] text-xs sm:text-sm lg:text-base bg-white rounded-lg border border-slate-200 p-2.5 lg:p-3 resize-y focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : options.length === 0 ? (
                      <div className="space-y-2">
                        <label className="text-[11px] lg:text-xs font-medium text-slate-500 uppercase tracking-wider block">
                          {isHealth ? "Your Clinical Response" : "Your Response"}
                        </label>
                        <textarea
                          value={selectedAnswers[exercise.id] || ""}
                          disabled={quizSubmitted}
                          onChange={(e) => handleOptionSelect(exercise.id, e.target.value)}
                          placeholder={
                            isHealth
                              ? "Type your response with clinical rationales and evidence..."
                              : "Type your response..."
                          }
                          className="w-full min-h-[96px] text-xs sm:text-sm lg:text-base bg-white rounded-xl border border-slate-200 p-3 lg:p-3.5 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    ) : (
                      <RadioGroup
                        value={selectedAnswers[exercise.id] || ""}
                        onValueChange={(v) =>
                          !quizSubmitted && handleOptionSelect(exercise.id, v)
                        }
                        className="flex flex-col gap-2.5 lg:gap-3"
                        disabled={quizSubmitted}
                      >
                        {options.map((option, idx) => {
                          const isSelected =
                            selectedAnswers[exercise.id] === option;
                          const optionResult = quizResults[exercise.id];
                          const sub = exercise.mySubmission || exercise.submission;
                          const reportEx = currentReportLesson?.exercises?.find(
                            (rex: any) => Number(rex.exerciseId) === Number(exercise.id),
                          );

                          const questionIsCorrect = Boolean(
                            optionResult?.isCorrect ??
                            sub?.isCorrect ??
                            reportEx?.isCorrect ??
                            (sub?.score && sub.score > 0) ??
                            (reportEx?.score && reportEx.score > 0),
                          );

                          const knownCorrectAnswer = quizSubmitted
                            ? (optionResult?.correctAnswer || sub?.correctAnswer || exercise.correctAnswer)
                            : undefined;

                          const isCorrect = quizSubmitted && (
                            knownCorrectAnswer
                              ? knownCorrectAnswer === option
                              : (questionIsCorrect && isSelected)
                          );

                          const isWrong = quizSubmitted && isSelected && !questionIsCorrect;

                          let cls =
                            "border-slate-200 bg-white hover:bg-slate-50 text-slate-800";
                          if (quizSubmitted) {
                            if (isCorrect)
                              cls =
                                "border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold";
                            else if (isWrong)
                              cls = "border-red-400 bg-red-50 text-red-900 font-semibold";
                            else
                              cls =
                                "border-slate-200 bg-slate-50 opacity-60";
                          } else if (isSelected) {
                            cls =
                              "border-[#0A65A0] bg-blue-50/70 text-[#0A65A0] font-semibold ring-1 ring-[#0A65A0]";
                          }

                          return (
                            <Label
                              key={idx}
                              htmlFor={`q${exercise.id}-o${idx}`}
                              className={cn(
                                "flex items-center gap-3 rounded-xl border p-3.5 lg:p-4 transition-all duration-150 text-xs sm:text-sm lg:text-base font-medium",
                                !quizSubmitted
                                  ? "cursor-pointer"
                                  : "cursor-default",
                                cls,
                              )}
                            >
                              {!quizSubmitted ? (
                                <RadioGroupItem
                                  value={option}
                                  id={`q${exercise.id}-o${idx}`}
                                  className={cn(
                                    "transition-colors shrink-0",
                                    isSelected
                                      ? "text-[#0A65A0] border-[#0A65A0]"
                                      : "",
                                  )}
                                />
                              ) : isCorrect ? (
                                <CheckCircle2
                                  size={18}
                                  className="text-emerald-600 shrink-0"
                                />
                              ) : isWrong ? (
                                <X size={18} className="text-red-500 shrink-0" />
                              ) : (
                                <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                              )}
                              <span>{option}</span>
                            </Label>
                          );
                        })}
                      </RadioGroup>
                    )}
                  </div>
                );
              })}

              {!quizSubmitted && !isReadOnlyPreview && (
                <div className="flex justify-center pt-3">
                  <Button
                    onClick={() => {
                      const allAnswered = exercisesList.every((ex: any) => {
                        const val = selectedAnswers[ex.id];
                        if (!val) return false;
                        if (isMaslowExercise(ex)) {
                          const parsed = parseMaslowAnswer(val);
                          return MASLOW_LEVELS.every(
                            (lvl) => (parsed[lvl.key] || "").trim().length > 0,
                          );
                        }
                        return String(val).trim().length > 0;
                      });
                      if (!allAnswered) {
                        toast.error(
                          exercisesList.some((ex: any) => isMaslowExercise(ex))
                            ? "Please complete all 5 Maslow levels and questions before submitting."
                            : "Please answer all questions.",
                        );
                        return;
                      }
                      (async () => {
                        try {
                          const delay = (ms: number) =>
                            new Promise((res) => setTimeout(res, ms));
                          const submitResults: Record<
                            string,
                            { isCorrect: boolean; correctAnswer?: string }
                          > = {};
                          for (const idx in exercisesList) {
                            const ex = exercisesList[idx];
                            const result =
                              await submitExerciseMutation.mutateAsync({
                                exerciseId: ex.id,
                                answer: selectedAnswers[ex.id],
                              });
                            const isCorrect = Boolean(
                              result?.isCorrect ?? (result?.score > 0),
                            );
                            submitResults[ex.id] = {
                              isCorrect,
                              correctAnswer: result?.correctAnswer,
                            };
                            if (ex) {
                              ex.mySubmission = {
                                ...ex.mySubmission,
                                ...result,
                                isCorrect,
                              };
                            }
                            if (Number(idx) < exercisesList.length - 1) {
                              await delay(500);
                            }
                          }
                          const serverScore = Object.values(submitResults).filter(
                            (r) => r.isCorrect,
                          ).length;
                          setQuizResults(submitResults);
                          setQuizScore(serverScore);
                          setQuizSubmitted(true);

                          if (examSessionId) {
                            const percentScore =
                              exercisesList.length > 0
                                ? Math.round((serverScore / exercisesList.length) * 100)
                                : 0;
                            examSecurityService
                              .endSession({ sessionId: examSessionId, score: percentScore })
                              .catch((err) => {
                                console.warn("[ExamSecurity] Failed to cleanly end session:", err);
                              });
                          }

                          const showCelebration = () => {
                            const isModuleEnd = isLastItemInModule();
                            setCelebration({
                              isOpen: true,
                              title: isModuleEnd
                                ? "Module Mastered!"
                                : "Quiz submitted",
                              message: isModuleEnd
                                ? "Excellent progress, keep up the momentum!"
                                : "Your answers have been recorded.",
                              isLastItem:
                                currentItemIndex === allItems.length - 1,
                            });
                          };

                          if (!isLessonCompleted && activeLessonId) {
                            const lessonKey = String(activeLessonId);
                            if (!markedLessonsRef.current.has(lessonKey)) {
                              markedLessonsRef.current.add(lessonKey);
                              markCompleteMutation.mutate(
                                {
                                  courseId: course.id,
                                  lessonId: activeLessonId,
                                },
                                {
                                  onSuccess: () => {
                                    setCompletedLessons((prev) =>
                                      new Set(prev).add(String(activeLessonId)),
                                    );
                                    showCelebration();
                                  },
                                },
                              );
                            } else {
                              showCelebration();
                            }
                          } else {
                            showCelebration();
                          }
                        } catch (e) {
                          toast.error("Failed to submit some answers properly.");
                        }
                      })();
                    }}
                    disabled={submitExerciseMutation.isPending}
                    className="h-11 lg:h-12 px-8 rounded-xl bg-[#F16A1C] hover:bg-[#D75812] text-white font-semibold text-sm lg:text-base shadow-sm w-full sm:w-auto"
                  >
                    Submit Quiz
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      );
    }

    // ── Empty lesson fallback (e.g. Orientation / checklist session without uploaded items) ──
    if (!activeItem && activeItemType !== "discussion") {
      if (!activeLesson) return null;
      const isDone = checkLessonCompleted(activeLesson.id);
      const hasPendingChecklistItems = activeLessonChecklistContents.some(
        (c: any) => !isContentCompleted(c?.id),
      );
      if (isHealth && activeOrientationItem) {
        return (
          <div className="space-y-6 pb-20">
            {renderHeroObjectiveBox(
              activeLesson.title,
              (activeLesson as { description?: string | null })?.description ??
                undefined,
            )}
            {renderOrientationAgreementCard()}
          </div>
        );
      }
      if (activeLessonChecklistContents.length > 0) {
        return (
          <div className="space-y-6 pb-20">
            {renderHeroObjectiveBox(
              activeLesson.title,
              (activeLesson as { description?: string | null })?.description ??
                undefined,
            )}
            {renderLessonChecklistItems()}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {isDone ? (
                <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-xs sm:text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Lesson completed</span>
                </div>
              ) : hasPendingChecklistItems ? (
                <span className="text-xs sm:text-sm text-amber-800 font-medium">
                  Complete all checklist items above before completing this lesson.
                </span>
              ) : (
                <span className="text-xs sm:text-sm text-slate-500">
                  All checklist items complete.
                </span>
              )}
              {!isDone && !isReadOnlyPreview && (
                <Button
                  size="sm"
                  disabled={
                    hasPendingChecklistItems ||
                    markCompleteMutation.isPending ||
                    updateOrientationItemMutation.isPending
                  }
                  onClick={() => {
                    void completeLessonAndSync(activeLesson.id);
                  }}
                  className="h-9 lg:h-10 text-xs lg:text-sm font-semibold gap-1.5 bg-[#F16A1C] hover:bg-[#D75812] text-white rounded-xl shadow-xs w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Check className="w-4 h-4" /> Mark as Completed
                </Button>
              )}
            </div>
          </div>
        );
      }
      return (
        <div className="space-y-6 pb-20">
          {renderHeroObjectiveBox(activeLesson.title, (activeLesson as any)?.description)}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 lg:p-7 shadow-xs space-y-4">
            <p className="text-xs sm:text-sm lg:text-base text-slate-600 leading-relaxed">
              {(activeLesson as any)?.description ||
                "No video or reading attachments have been added to this lesson yet."}
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              {isDone ? (
                <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-xs sm:text-sm lg:text-base">
                  <CheckCircle2 className="w-4 h-4 lg:w-5 lg:h-5 text-emerald-600" />
                  <span>Lesson completed</span>
                </div>
              ) : isActiveLessonInstructorLocked ? (
                <span className="text-xs sm:text-sm lg:text-base text-amber-700 font-medium">
                  Attendance for O-1 (Welcome session) must be verified by your instructor or admin.
                </span>
              ) : (
                <span className="text-xs sm:text-sm lg:text-base text-slate-500">
                  Review this step and mark it complete when finished.
                </span>
              )}
              {!isDone && !isReadOnlyPreview && (
                isActiveLessonInstructorLocked ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold w-fit">
                    <Lock className="w-3.5 h-3.5" /> Awaiting Faculty Verification (O-1)
                  </span>
                ) : (
                  <Button
                    size="sm"
                    disabled={
                      markCompleteMutation.isPending ||
                      updateOrientationItemMutation.isPending
                    }
                    onClick={() => {
                      void completeLessonAndSync(activeLesson.id);
                    }}
                    className="h-9 lg:h-10 text-xs lg:text-sm font-semibold gap-1.5 bg-[#F16A1C] hover:bg-[#D75812] text-white rounded-xl shadow-xs w-full sm:w-auto"
                  >
                    <Check className="w-4 h-4" /> Mark as Completed
                  </Button>
                )
              )}
            </div>
          </div>
        </div>
      );
    }

    // ── Video ─────────────────────────────────────────────────────────────
    if (activeItemType === "video") {
      const videoNotesHtml = activeItem?.content || (activeItem as any)?.body || "";
      return (
        <div className="space-y-6 pb-20">
          {renderHeroObjectiveBox(activeLesson?.title || activeItem?.title, (activeLesson as any)?.description)}

          {/* Video Player Card */}
          <div id="video-content-card" className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 lg:p-7 shadow-xs">
            <div className="relative w-full aspect-video bg-slate-950 rounded-xl overflow-hidden shadow-sm mb-5 sm:mb-6">
              {isYouTube((activeItem as any)?.url) ? (
                <iframe
                  className="absolute inset-0 w-full h-full border-0 z-10"
                  src={getYouTubeEmbedUrl((activeItem as any)?.url || "")}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  src={getFullUrl((activeItem as any)?.url) || undefined}
                  controls
                  controlsList="nodownload"
                  disablePictureInPicture={isHealth && (activeItem as any)?.isDownloadable === false}
                  onContextMenu={
                    isHealth && (activeItem as any)?.isDownloadable === false
                      ? (e) => e.preventDefault()
                      : undefined
                  }
                  className="absolute inset-0 w-full h-full object-contain z-10 bg-slate-950"
                  onEnded={() => {
                    if (activeItem?.id) {
                      setWatchedVideos((prev) => new Set(prev).add(activeItem.id));
                    }
                    if (
                      !isActiveLessonInstructorLocked &&
                      (!isHealth || isPrivilegedReviewer || activeLessonSeconds >= 30)
                    ) {
                      handleMarkContentComplete(activeItem);
                    }
                  }}
                />
              )}
            </div>

            {/* Video completion action bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50/80 border border-slate-200/80 rounded-xl mb-5 sm:mb-6">
              <div className="flex items-center gap-2 flex-wrap">
                {isContentCompleted(activeItem?.id) ? (
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-xs sm:text-sm lg:text-base">
                    <CheckCircle2 className="w-4 h-4 lg:w-5 lg:h-5 text-emerald-600" />
                    <span>Video completed</span>
                  </div>
                ) : isActiveLessonInstructorLocked ? (
                  <span className="text-xs sm:text-sm lg:text-base text-amber-700 font-medium">
                    Attendance for O-1 (Welcome session) must be verified by your instructor or admin.
                  </span>
                ) : (
                  <span className="text-xs sm:text-sm lg:text-base text-slate-500 font-medium">
                    {isHealth && !isPrivilegedReviewer && activeLessonSeconds < 30
                      ? `Active focus required: ${activeLessonSeconds}s / 30s minimum before completion.`
                      : watchedVideos.has(activeItem?.id) || isPrivilegedReviewer
                        ? "Video watched. Click to record completion."
                        : "Please watch the video completely to record completion."}
                  </span>
                )}
                {isHealth && (activeItem as any)?.isDownloadable === false && (
                  <Badge variant="outline" className="text-[10px] lg:text-xs bg-white text-slate-500">
                    Download Disabled
                  </Badge>
                )}
              </div>
              {!isContentCompleted(activeItem?.id) && !isReadOnlyPreview && (
                isActiveLessonInstructorLocked ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold shrink-0">
                    <Lock className="w-3.5 h-3.5" /> Awaiting Faculty (O-1)
                  </span>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => handleMarkContentComplete(activeItem)}
                    disabled={
                      updateContentMutation.isPending ||
                      (!watchedVideos.has(activeItem?.id) && !isPrivilegedReviewer) ||
                      (isHealth && !isPrivilegedReviewer && activeLessonSeconds < 30)
                    }
                    className="h-9 lg:h-10 text-xs lg:text-sm font-semibold gap-1.5 bg-[#F16A1C] hover:bg-[#D75812] text-white rounded-xl shadow-xs disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto shrink-0"
                  >
                    <Check className="w-4 h-4" /> Mark as Completed
                  </Button>
                )
              )}
            </div>

            {videoNotesHtml && (
              <div className="rounded-xl border border-slate-200/70 p-5 sm:p-6 bg-white space-y-3">
                <h3 className="text-sm sm:text-base lg:text-lg font-bold text-slate-900 font-heading m-0">
                  About this lesson
                </h3>
                <div className="text-xs sm:text-sm lg:text-base text-slate-600 leading-relaxed font-medium prose lg:prose-lg max-w-none">
                  <div dangerouslySetInnerHTML={{ __html: videoNotesHtml }} />
                </div>
              </div>
            )}
          </div>

          {renderLessonChecklistItems()}

          {renderOrientationAgreementCard()}

          {renderRequiredReadings()}

          {/* Unit Discussion Callout */}
          <div className="p-4 sm:p-5 lg:p-6 rounded-2xl bg-gradient-to-r from-blue-50/70 to-indigo-50/40 border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-md bg-blue-100 text-blue-700">
                  <MessageSquare className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                </span>
                <span className="text-xs sm:text-sm lg:text-base font-bold text-slate-900 font-heading">
                  Unit Discussion Forum &bull; {currentModule?.title || "This Unit"}
                </span>
              </div>
              <p className="text-xs sm:text-sm lg:text-base text-slate-600 m-0">
                Participate in rubric-guided discussion with peers in this unit.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setActiveItemType("discussion");
                if (currentModule?.id) setActiveModuleId(currentModule.id);
                setActiveItemId(`discussion-${currentModule?.id || "unit"}`);
                mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="bg-[#0A65A0] hover:bg-[#084B78] text-white font-medium text-xs lg:text-sm h-9 lg:h-10 px-4 rounded-xl w-full sm:w-auto shrink-0 shadow-xs"
            >
              <MessageSquare className="w-3.5 h-3.5 lg:w-4 lg:h-4 mr-1.5" /> Go to Unit Discussion
            </Button>
          </div>
        </div>
      );
    }

    // ── Reading / Chapter Material ─────────────────────────────────────────
    if (activeItemType === "reading") {
      const url = getFullUrl((activeItem as any)?.url);
      const readingBodyHtml = activeItem?.content || (activeItem as any)?.body || "";
      const lessonTitle = activeLesson?.title?.trim() || "";
      const itemTitle = activeItem?.title?.trim() || "";
      const heroTitle = lessonTitle || itemTitle || "Lesson";
      const showReadingSubtitle = Boolean(
        itemTitle && !areTitlesRedundant(lessonTitle, itemTitle),
      );
      const showBodyHeading = Boolean(
        itemTitle && !areTitlesRedundant(heroTitle, itemTitle),
      );

      return (
        <div className="space-y-6 pb-20">
          {renderHeroObjectiveBox(heroTitle, (activeLesson as any)?.description)}

          {/* Reading Material Card */}
          <div id="reading-content-card" className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 lg:p-7 shadow-xs">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 sm:pb-5 border-b border-slate-100">
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg lg:text-xl font-bold text-slate-900 font-heading m-0">
                  Reading material
                </h3>
                {showReadingSubtitle && (
                  <p className="text-xs sm:text-sm lg:text-base text-slate-500 font-medium m-0 mt-0.5 truncate">
                    {itemTitle}
                  </p>
                )}
              </div>
              <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2 flex-wrap shrink-0">
                {isPdf && pdfTotalPages > 0 && (
                  <span className="text-xs lg:text-sm font-semibold text-[#0A65A0] bg-blue-50 border border-blue-200/60 px-3 py-1 rounded-lg">
                    Page {pdfCurrentPage} of {pdfTotalPages}
                  </span>
                )}
                {isPdf && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsPdfViewerOpen(true)}
                    className="h-9 lg:h-10 text-xs lg:text-sm font-medium gap-1.5 border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg ml-auto sm:ml-0"
                  >
                    <Expand className="w-3.5 h-3.5 lg:w-4 lg:h-4" /> Expand
                  </Button>
                )}
              </div>
            </div>

            {/* Reading Content */}
            <div className="pt-5 sm:pt-6">
              {isPdf ? (
                <div className="relative w-full min-h-[380px] sm:min-h-[500px] lg:min-h-[600px] bg-white rounded-xl overflow-hidden border border-slate-200 flex flex-col mb-4">
                  <InlinePdfViewer
                    fileUrl={url}
                    onPageChange={(current, total) => {
                      setPdfCurrentPage(current);
                      setPdfTotalPages(total);
                      if (
                        current === total &&
                        total > 1 &&
                        !isActiveLessonInstructorLocked
                      ) {
                        handleMarkContentComplete(activeItem);
                      }
                    }}
                    onDocumentLoad={(total) => setPdfTotalPages(total)}
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200/70 p-5 sm:p-6 lg:p-8 bg-[#F8FAFC] space-y-4">
                  {showBodyHeading && (
                    <h4 className="text-base sm:text-lg lg:text-xl font-bold text-slate-900 font-heading m-0">
                      {itemTitle}
                    </h4>
                  )}
                  <div className="text-sm sm:text-base lg:text-[17px] text-slate-700 font-medium leading-relaxed prose lg:prose-lg max-w-none">
                    {readingBodyHtml ? (
                      <div dangerouslySetInnerHTML={{ __html: readingBodyHtml }} />
                    ) : (activeLesson as any)?.description ? (
                      <p>{(activeLesson as any).description}</p>
                    ) : (
                      <p className="text-slate-500">
                        No written study text has been added to this section yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Reading Action Footer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-5 border-t border-slate-100 mt-6">
              <div className="flex items-center gap-2">
                {isContentCompleted(activeItem?.id) ? (
                  <span className="flex items-center gap-1.5 text-xs sm:text-sm lg:text-base font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 lg:w-5 lg:h-5 text-emerald-600" /> Reading recorded as completed
                  </span>
                ) : isActiveLessonInstructorLocked ? (
                  <span className="text-xs sm:text-sm lg:text-base font-medium text-amber-700">
                    Verified by your instructor or admin after Welcome Session (O-1) attendance
                  </span>
                ) : (
                  <span className="text-xs sm:text-sm lg:text-base font-medium text-slate-500">
                    Finish reading to record completion
                  </span>
                )}
              </div>

              <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2.5 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActiveItemType("discussion");
                    if (currentModule?.id) setActiveModuleId(currentModule.id);
                    setActiveItemId(`discussion-${currentModule?.id || "unit"}`);
                    mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="h-9 lg:h-10 px-3.5 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs lg:text-sm font-medium gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0A65A0]" /> Unit discussion
                </Button>

                {isContentCompleted(activeItem?.id) ? (
                  <span className="h-9 lg:h-10 px-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs lg:text-sm font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Completed
                  </span>
                ) : !isReadOnlyPreview && isActiveLessonInstructorLocked ? (
                  <span className="h-9 lg:h-10 px-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> Awaiting Faculty (O-1)
                  </span>
                ) : !isReadOnlyPreview ? (
                  <Button
                    size="sm"
                    onClick={() => handleMarkContentComplete(activeItem)}
                    disabled={updateContentMutation.isPending}
                    className="h-9 lg:h-10 px-4 rounded-xl bg-[#0A65A0] hover:bg-[#084B78] text-white font-semibold text-xs lg:text-sm gap-1.5 shadow-xs"
                  >
                    <Check className="w-4 h-4" /> Mark as read
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          {renderLessonChecklistItems()}

          {renderOrientationAgreementCard()}

          {renderRequiredReadings()}

          {/* Unit Discussion Callout */}
          <div className="p-4 sm:p-5 lg:p-6 rounded-2xl bg-gradient-to-r from-blue-50/70 to-indigo-50/40 border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-md bg-blue-100 text-blue-700">
                  <MessageSquare className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                </span>
                <span className="text-xs sm:text-sm lg:text-base font-bold text-slate-900 font-heading">
                  Unit Discussion Forum &bull; {currentModule?.title || "This Unit"}
                </span>
              </div>
              <p className="text-xs sm:text-sm lg:text-base text-slate-600 m-0">
                Engage in substantive discussions and review evaluation criteria.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setActiveItemType("discussion");
                if (currentModule?.id) setActiveModuleId(currentModule.id);
                setActiveItemId(`discussion-${currentModule?.id || "unit"}`);
                mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="bg-[#0A65A0] hover:bg-[#084B78] text-white font-medium text-xs lg:text-sm h-9 lg:h-10 px-4 rounded-xl w-full sm:w-auto shrink-0 shadow-xs"
            >
              <MessageSquare className="w-3.5 h-3.5 lg:w-4 lg:h-4 mr-1.5" /> Go to Unit Discussion
            </Button>
          </div>
        </div>
      );
    }

    // ── Unit Discussion Forum (WAC 246-841A-440) ───────────────────────────
    if (activeItemType === "discussion") {
      const activeMod =
        orderedModules.find(
          (m) => String(m.id) === String(activeModuleId),
        ) ||
        orderedModules.find((m) =>
          m.lessons?.some((l) => String(l.id) === String(activeLessonId)),
        ) ||
        orderedModules[0];

      return (
        <div className="space-y-6 pb-20 w-full">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-6 lg:p-8 shadow-xs">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] lg:text-xs font-bold tracking-wider uppercase text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded flex items-center gap-1.5">
                <MessageSquare size={13} /> Unit Asynchronous Discussion
              </span>
            </div>

            <p className="text-xs sm:text-sm lg:text-base text-slate-500 font-medium m-0 mb-1">
              {course?.title || "Course"} &bull; {activeMod?.title || "Unit"}
            </p>

            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 font-heading m-0">
              {activeMod?.title || "Unit"}: Discussion &amp; Peer Responses
            </h3>

            <div className="mt-6 w-full">
              {activeMod?.id ? (
                <DiscussionForumView
                  moduleId={activeMod.id}
                  isInstructor={isInstructor}
                  canCreateTopic={false}
                  enforcePostFirst={isHealth}
                  className="w-full"
                />
              ) : (
                <div className="p-8 rounded-xl border border-dashed border-slate-200 text-center text-xs sm:text-sm lg:text-base text-slate-500">
                  Select a module lesson to load its unit discussion forum.
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  // ── Main layout ───────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen h-[100dvh] overflow-hidden bg-[#F2F5FB] flex flex-col font-sans">
      <AnimatePresence>
        {isPdfViewerOpen && isPdf && (
          <PdfViewer
            url={getFullUrl((activeItem as any)?.url || activeItem?.content)}
            title={activeItem?.title || "Document"}
            isDownloadable={isHealth ? (activeItem as any)?.isDownloadable !== false : true}
            onClose={() => setIsPdfViewerOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Course Header ─────────────────────────────────────────────────── */}
      <header className="h-16 lg:h-[70px] px-3 sm:px-6 lg:px-8 bg-white border-b border-[#E1E7F1] flex items-center justify-between gap-2 shrink-0 z-30 shadow-2xs">
        <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 min-w-0 flex-1">
          <button
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors shrink-0"
            aria-label="Toggle course menu"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            <Menu size={20} strokeWidth={1.8} />
          </button>
          <button
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors shrink-0"
            aria-label="Return to dashboard"
            onClick={() =>
              navigate(isAuditor ? "/health/reviewer/curriculum" : "/dashboard")
            }
          >
            <ArrowLeft size={19} strokeWidth={1.8} />
          </button>

          <div className="h-5 w-px bg-slate-200 hidden sm:block mx-1 shrink-0" />

          {/* Breadcrumbs */}
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs lg:text-sm min-w-0 flex-1 overflow-hidden">
            <Link
              to="/dashboard"
              className="text-slate-500 hover:text-slate-800 transition-colors font-medium hidden sm:inline shrink-0"
            >
              My Learning
            </Link>
            <ChevronRight size={14} className="text-slate-400 hidden sm:inline shrink-0" />
            <span className="text-slate-900 font-semibold truncate">
              {course.title}
            </span>
          </div>

          {isReadOnlyPreview && (
            <Badge className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] lg:text-xs font-medium shrink-0 hidden sm:inline-flex">
              Read-Only Inspection
            </Badge>
          )}
        </div>

        {/* Profile Dropdown */}
        <div className="relative shrink-0" ref={profileRef}>
          <button
            className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200"
            aria-label="Open profile menu"
            onClick={() => setProfileOpen(!profileOpen)}
          >
            <div className="w-8 h-8 lg:w-9 lg:h-9 rounded-full bg-[#0A65A0] text-white flex items-center justify-center font-bold text-xs lg:text-sm font-heading">
              {userInitials}
            </div>
            <ChevronDown size={14} className="text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute top-12 right-0 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-2 text-xs lg:text-sm z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-3 py-2 border-b border-slate-100 mb-1">
                <strong className="block font-semibold text-slate-900 text-sm lg:text-base truncate">
                  {user ? `${user.firstname} ${user.lastname}` : "Account"}
                </strong>
                {user?.email && (
                  <span className="text-slate-500 text-[11px] lg:text-xs truncate block">
                    {user.email}
                  </span>
                )}
              </div>
              <button
                onClick={() => {
                  navigate("/dashboard");
                  setProfileOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-slate-700 hover:bg-slate-50 font-medium transition-colors"
              >
                View dashboard
              </button>
              <button
                onClick={() => {
                  navigate("/profile");
                  setProfileOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-slate-700 hover:bg-slate-50 font-medium transition-colors"
              >
                View profile
              </button>
              <button
                onClick={() => {
                  logout();
                  setProfileOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-red-600 hover:bg-red-50 font-semibold transition-colors mt-1"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ── Main Workspace Body ────────────────────────────────────────────── */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Left Outline Sidebar */}
        <aside
          className={cn(
            "w-[85vw] max-w-80 lg:w-80 xl:w-96 shrink-0 bg-white border-r border-[#E1E7F1] flex flex-col h-full transition-all duration-300",
            "fixed inset-y-0 left-0 z-50 lg:static lg:z-20",
            isSidebarOpen
              ? "translate-x-0 shadow-2xl lg:shadow-none"
              : "-translate-x-full pointer-events-none lg:pointer-events-auto lg:translate-x-0 lg:w-0 lg:max-w-0 lg:border-r-0 lg:overflow-hidden",
          )}
        >
          {/* Overall Course Progress Bar Header */}
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center gap-3 bg-white shrink-0">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs lg:text-sm">
                <span className="font-semibold text-slate-700">Course Progress</span>
                <span className="font-bold text-[#0A65A0] tabular-nums">
                  {overallCourseProgress}%
                </span>
              </div>
              <div
                className="w-full h-2 rounded-full bg-slate-100 overflow-hidden"
                role="progressbar"
                aria-valuenow={overallCourseProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Overall course progress"
              >
                <div
                  className="h-full rounded-full bg-[#0A65A0] transition-all duration-500 ease-out"
                  style={{ width: `${overallCourseProgress}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
              aria-label="Close course content"
            >
              <X size={18} />
            </button>
          </div>

          {/* Theory Seat-Time Indicator */}
          {(isHealth || Boolean(seatTimeSummary)) && (
            <div className="px-3.5 py-2.5 mx-3 my-2 rounded-xl bg-blue-50/70 border border-blue-100 text-xs lg:text-sm space-y-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2 font-semibold text-blue-950">
                <span className="flex items-center gap-1.5 shrink-0">
                  <Clock size={14} className="text-[#0A65A0] shrink-0" />
                  <span>Seat-Time</span>
                </span>
                <span className="tabular-nums whitespace-nowrap text-xs lg:text-sm font-bold text-[#0A65A0]">
                  {((seatTimeSummary?.totalActiveTimeSeconds ?? 0) / 3600).toFixed(1)} hrs (
                  {seatTimeSummary?.totalActiveTimeMinutes ??
                    Math.round((seatTimeSummary?.totalActiveTimeSeconds ?? 0) / 60)}
                  m)
                  {(seatTimeSummary?.totalRequiredSeconds ?? 0) > 0 &&
                    ` / ${(seatTimeSummary!.totalRequiredSeconds! / 3600).toFixed(1)}h`}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] lg:text-xs pt-1 border-t border-blue-100/80">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Heartbeat Active
                </span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="text-blue-600/90">Auto-pauses on blur</span>
              </div>
            </div>
          )}

          {/* Module & Lesson Outline list */}
          <nav className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3" aria-label="Course lessons">
            {orderedModules.map((module: any, moduleIdx: number) => {
              const moduleLessons = module.lessons || [];
              const modParts = formatModuleHeaderParts(module, moduleIdx, false);
              const hasTargetHours =
                isHealth &&
                ((module.targetTheoryHours ?? 0) > 0 || (module.targetLabHours ?? 0) > 0);
              const moduleGateLocked =
                isUnitOneGateBlocked && isModuleUnitOneOrHigher(module, moduleIdx);
              const isModuleExpanded = Boolean(expandedModules[String(module.id)]);
              const isActiveModule =
                String(activeModuleId ?? currentModule?.id) === String(module.id) ||
                moduleLessons.some((l: { id?: string | number }) => String(l.id) === String(activeLessonId));

              return (
                <div key={module.id} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => toggleModuleAccordion(module.id)}
                    aria-expanded={isModuleExpanded}
                    className={cn(
                      "w-full flex items-start justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors text-left group",
                      "outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A65A0]/25 focus-visible:border-blue-200/80",
                      isActiveModule
                        ? "bg-slate-50/90 border-slate-200/80"
                        : "border-transparent hover:bg-slate-50/70 hover:border-slate-200/60",
                    )}
                  >
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <ChevronDown
                        size={16}
                        className={cn(
                          "text-slate-400 group-hover:text-slate-700 shrink-0 mt-0.5 transition-transform duration-200",
                          !isModuleExpanded && "-rotate-90",
                        )}
                      />
                      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                        {modParts.unitLabel && modParts.title && (
                          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase leading-tight">
                            {modParts.unitLabel}
                          </span>
                        )}
                        <span
                          className={cn(
                            "text-sm leading-snug break-words",
                            isActiveModule
                              ? "font-semibold text-slate-900"
                              : "font-medium text-slate-700",
                          )}
                        >
                          {modParts.title || modParts.unitLabel}
                        </span>
                      </div>
                    </div>
                    {moduleGateLocked && (
                      <Lock
                        size={14}
                        className="text-amber-600 shrink-0 mt-1"
                        aria-label="Locked until orientation and agreement are completed"
                      />
                    )}
                  </button>

                  {isModuleExpanded && (
                    <div className="space-y-1.5 pl-1">
                      {hasTargetHours && (
                        <div className="flex items-center flex-wrap gap-1.5 px-1 pb-1">
                          {(module.targetTheoryHours ?? 0) > 0 && (
                            <span className="text-[11px] lg:text-xs font-medium px-2 py-0.5 rounded-md bg-blue-50 text-[#0A65A0] border border-blue-100">
                              {module.targetTheoryHours}h Theory
                            </span>
                          )}
                          {(module.targetLabHours ?? 0) > 0 && (
                            <span className="text-[11px] lg:text-xs font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100">
                              {module.targetLabHours}h Lab
                            </span>
                          )}
                        </div>
                      )}

                      {module.lessons?.map((lesson: any) => {
                        const isActiveLesson = activeLessonId === lesson.id;
                        const isFinished = checkLessonCompleted(lesson.id);
                        const isUnlocked = isLessonUnlocked(lesson.id);
                        const visibleLessonContents = (lesson.contents || []).filter(
                          (c: any) =>
                            !isContentHiddenByVisibility(c) &&
                            !isChecklistContent(c),
                        );
                        const lessonQuizItems = allItems.filter(
                          (i) => String(i.lessonId) === String(lesson.id) && i.itemType === "quiz",
                        );
                        const totalSubItems =
                          visibleLessonContents.length + lessonQuizItems.length;

                        return (
                          <div key={lesson.id} className="space-y-1">
                            <button
                              onClick={() => {
                                if (!isUnlocked) {
                                  toast.error("Please complete preceding lessons in order before opening this lesson.");
                                  return;
                                }
                                setActiveLessonId(lesson.id);
                                setActiveModuleId(module.id);
                                const items = allItems.filter(
                                  (i) => String(i.lessonId) === String(lesson.id),
                                );
                                if (items.length > 0) {
                                  setActiveItemId(items[0].id);
                                  setActiveItemType(items[0].itemType);
                                } else {
                                  setActiveItemId(null);
                                  setActiveItemType("reading");
                                }
                                mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                                if (window.innerWidth < 1024) setIsSidebarOpen(false);
                              }}
                              disabled={!isUnlocked}
                              className={cn(
                                "w-full flex items-center gap-2.5 px-3 py-2.5 lg:py-3 rounded-xl text-left text-xs lg:text-sm font-medium transition-all",
                                isActiveLesson
                                  ? "bg-[#FFF7ED] border border-[#FDBA74]/80 text-[#9A3412] font-semibold shadow-2xs"
                                  : isFinished
                                    ? "text-slate-700 hover:bg-slate-50"
                                    : !isUnlocked
                                      ? "text-slate-400 opacity-60 cursor-not-allowed hover:bg-transparent"
                                      : "text-slate-600 hover:bg-slate-50",
                              )}
                            >
                              {isFinished ? (
                                <CheckCircle2 size={16} className="text-[#10B981] shrink-0" />
                              ) : isActiveLesson ? (
                                <span className="w-5 h-5 rounded-full bg-[#F16A1C] text-white flex items-center justify-center shrink-0">
                                  <Play size={10} className="fill-white ml-0.5" />
                                </span>
                              ) : !isUnlocked ? (
                                <LockKeyhole size={15} className="text-slate-400 shrink-0" />
                              ) : (
                                <span className="w-4 h-4 rounded-full border-2 border-slate-300 shrink-0" />
                              )}
                              <span className="leading-snug line-clamp-2 flex-1">{lesson.title}</span>
                            </button>

                            {/* Sub-items when lesson has multiple items */}
                            {isActiveLesson && totalSubItems > 1 && (
                              <div className="flex flex-col gap-1 pl-4 pr-1 py-1">
                                {visibleLessonContents.map((content: any) => {
                                  const isActiveItem = activeItemId === content.id;
                                  const isContentDone = isContentCompleted(content.id);
                                  const isItemLocked = isContentLockedUntilSubmitted(
                                    content,
                                    lesson.id,
                                  );
                                  return (
                                    <button
                                      key={content.id}
                                      onClick={() => {
                                        if (isItemLocked) {
                                          toast.info(
                                            "Submit the lesson activity first to unlock this KEY answer video.",
                                          );
                                          return;
                                        }
                                        setActiveItemId(content.id);
                                        setActiveItemType(
                                          content.type === "VIDEO"
                                            ? "video"
                                            : "reading",
                                        );
                                        mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                                        if (window.innerWidth < 1024)
                                          setIsSidebarOpen(false);
                                      }}
                                      className={cn(
                                        "w-full flex items-center gap-2 px-2.5 py-2 lg:py-2.5 rounded-lg text-left text-xs lg:text-sm transition-colors",
                                        isItemLocked
                                          ? "text-slate-400 opacity-70 cursor-not-allowed"
                                          : isActiveItem
                                            ? "bg-blue-50 text-[#0A65A0] font-semibold border border-blue-200/80 shadow-2xs"
                                            : "text-slate-600 hover:bg-slate-50 border border-transparent",
                                      )}
                                    >
                                      {isItemLocked ? (
                                        <LockKeyhole size={14} className="text-amber-500 shrink-0" />
                                      ) : isContentDone ? (
                                        <CheckCircle2 size={14} className="text-[#10B981] shrink-0" />
                                      ) : content.type === "VIDEO" ? (
                                        <PlaySquare size={14} className="text-slate-400 shrink-0" />
                                      ) : (
                                        <FileText size={14} className="text-slate-400 shrink-0" />
                                      )}
                                      <span className="truncate flex-1">{content.title}</span>
                                      {isItemLocked && (
                                        <span className="text-[10px] lg:text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                                          KEY
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}

                                {lessonQuizItems.map((quizItem) => {
                                  const isActiveQuiz = activeItemId === quizItem.id;
                                  const isQuizDone =
                                    checkLessonCompleted(lesson.id) ||
                                    (quizItem.exercises &&
                                      quizItem.exercises.length > 0 &&
                                      quizItem.exercises.every(
                                        (ex: any) =>
                                          quizResults[ex.id] ||
                                          ex.mySubmission?.isCorrect !== undefined ||
                                          detailedExercisesMap[ex.id]?.mySubmission,
                                      ));

                                  return (
                                    <button
                                      key={quizItem.id}
                                      onClick={() => {
                                        setActiveItemId(quizItem.id);
                                        setActiveItemType("quiz");
                                        mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                                        if (window.innerWidth < 1024)
                                          setIsSidebarOpen(false);
                                      }}
                                      className={cn(
                                        "w-full flex items-center gap-2 px-2.5 py-2 lg:py-2.5 rounded-lg text-left text-xs lg:text-sm transition-colors",
                                        isActiveQuiz
                                          ? "bg-purple-50 text-[#8B5CF6] font-semibold border border-purple-200/80 shadow-2xs"
                                          : "text-slate-600 hover:bg-slate-50 border border-transparent",
                                      )}
                                    >
                                      {isQuizDone ? (
                                        <CheckCircle2 size={14} className="text-[#10B981] shrink-0" />
                                      ) : (
                                        <HelpCircle size={14} className="text-[#8B5CF6] shrink-0" />
                                      )}
                                      <span className="truncate flex-1">{quizItem.title}</span>
                                      <span className="text-[10px] lg:text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-purple-100 text-[#8B5CF6] border border-purple-200 shrink-0">
                                        Quiz
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Unit Discussion Forum Button */}
                      <div className="pt-1 border-t border-slate-100">
                        <button
                          onClick={() => {
                            setActiveItemType("discussion");
                            setActiveModuleId(module.id);
                            setActiveLessonId(null);
                            setActiveItemId(`discussion-${module.id}`);
                            mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                            if (window.innerWidth < 1024) setIsSidebarOpen(false);
                          }}
                          className={cn(
                            "w-full flex items-center gap-2 px-2.5 py-2 lg:py-2.5 rounded-lg text-left text-xs lg:text-sm transition-colors",
                            activeItemType === "discussion" && String(activeModuleId) === String(module.id)
                              ? "bg-sky-50 text-[#0284C7] font-semibold border border-sky-200 shadow-2xs"
                              : "text-slate-600 hover:bg-slate-50 border border-transparent",
                          )}
                        >
                          <MessageSquare size={14} className="text-[#0284C7] shrink-0" />
                          <span className="truncate flex-1 font-medium">Unit Discussion</span>
                          <span className="text-[10px] lg:text-[11px] font-medium px-1.5 py-0.5 rounded bg-sky-100 text-[#0284C7] border border-sky-200/60 shrink-0">
                            WAC
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Backdrop */}
        {isSidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Learning Area */}
        <section className="flex-1 flex flex-col min-w-0 bg-[#F2F5FB] overflow-hidden">
          {/* Subheader / Toolbar Action Bar */}
          <div className="px-4 sm:px-6 lg:px-8 py-3.5 lg:py-4 bg-white border-b border-[#E1E7F1] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 shadow-2xs">
            <div className="min-w-0 flex-1">
              {(() => {
                const subModParts = formatModuleHeaderParts(
                  currentModule,
                  currentModuleIndex,
                  false,
                );
                const subModText = [subModParts.unitLabel, subModParts.title]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <h2 className="text-base sm:text-lg lg:text-xl font-semibold font-heading text-[#0F1B34] m-0 truncate">
                    {activeItemType === "discussion"
                      ? `${subModText || "Unit"}: Discussion Forum`
                      : subModText || formatLessonDisplayTitle(activeLesson, currentLessonIndex)}
                  </h2>
                );
              })()}
            </div>

            <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2.5 flex-wrap shrink-0">
              <div className="flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                <button
                  disabled={currentItemIndex <= 0 || activeItemType === "discussion"}
                  onClick={handlePrevItem}
                  className="h-9 lg:h-10 px-3.5 lg:px-4 text-xs lg:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1 border-r border-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft size={15} /> Prev
                </button>
                <button
                  disabled={
                    currentItemIndex === -1 ||
                    currentItemIndex === allItems.length - 1 ||
                    activeItemType === "discussion" ||
                    Boolean(nextItem?.lessonId && nextItem.lessonId !== activeLessonId && !isLessonUnlocked(nextItem.lessonId))
                  }
                  onClick={handleNextItem}
                  className="h-9 lg:h-10 px-3.5 lg:px-4 text-xs lg:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next <ChevronRight size={15} />
                </button>
              </div>

              {activeItemType !== "quiz" && activeItemType !== "discussion" && !isReadOnlyPreview && (
                !isLessonCompleted && isActiveLessonInstructorLocked ? (
                  <span
                    title="Only an Instructor or Admin can verify Welcome Session (O-1) attendance."
                    className="h-9 lg:h-10 px-3.5 lg:px-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold text-xs lg:text-sm flex items-center gap-1.5 shrink-0"
                  >
                    <Lock size={14} /> Awaiting Faculty (O-1)
                  </span>
                ) : (
                  <button
                    onClick={handleMarkComplete}
                    disabled={
                      isLessonCompleted ||
                      markCompleteMutation.isPending ||
                      updateOrientationItemMutation.isPending ||
                      updatingOrientationCode !== null ||
                      hasUnfinishedVideoInLesson ||
                      needsMoreVideoSeatTime
                    }
                    title={
                      needsMoreVideoSeatTime
                        ? `Active seat-time required: ${activeLessonSeconds}s / 30s`
                        : hasUnfinishedVideoInLesson
                          ? "Please watch all video content before marking the lesson complete"
                          : undefined
                    }
                    className={cn(
                      "h-9 lg:h-10 px-4 lg:px-5 rounded-xl font-semibold text-xs lg:text-sm flex items-center gap-1.5 transition-all shadow-xs",
                      isLessonCompleted
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                        : hasUnfinishedVideoInLesson || needsMoreVideoSeatTime
                          ? "bg-slate-200 text-slate-500 cursor-not-allowed opacity-60"
                          : "bg-[#F16A1C] hover:bg-[#D75812] text-white",
                    )}
                  >
                    {isLessonCompleted ? (
                      <>
                        <Check size={15} /> Completed
                      </>
                    ) : markCompleteMutation.isPending ? (
                      "..."
                    ) : (
                      <>
                        <Check size={15} /> Mark complete
                      </>
                    )}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Main content scroll container */}
          <div ref={mainContentRef} className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            <div className="max-w-5xl xl:max-w-6xl mx-auto space-y-6">
              {renderActiveContent()}
            </div>
          </div>
        </section>
      </div>

      <CelebrationModal
        isOpen={celebration.isOpen}
        title={
          celebration.title ||
          `Lesson ${currentLessonIndex + 1 >= 0 ? currentLessonIndex + 1 : 1} complete!`
        }
        message={celebration.message}
        isLastItem={!nextItem}
        courseTitle={course?.title}
        lessonTitle={activeLesson?.title}
        nextItemTitle={nextItem?.title}
        nextItemType={nextItem?.itemType}
        progressPercent={overallCourseProgress}
        completedCount={completedCourseLessonCount}
        totalCount={flatLessons.length}
        seatTimeHours={((seatTimeSummary?.totalActiveTimeSeconds ?? 0) / 3600).toFixed(1)}
        onClose={() => setCelebration((prev) => ({ ...prev, isOpen: false }))}
        onContinue={() => {
          setCelebration((prev) => ({ ...prev, isOpen: false }));
          handleNextItem();
        }}
      />
    </div>
  );
};

export default LmsLearn;
