import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  format,
  startOfDay,
  endOfDay,
  differenceInCalendarDays,
} from "date-fns";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FlaskConical,
  GraduationCap,
  Layers,
  ListChecks,
  MapPin,
  MessageSquare,
  PlayCircle,
  Stethoscope,
  Users,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type {
  CohortClinicalShiftItem,
  HealthCohortScheduleResponse,
  LiveAndLabSessionItem,
  WeeklyCalendarWeek,
} from "@/types/academy";

export interface CourseWithoutCohortSummary {
  courseId: number;
  title: string;
  domain?: string;
  category?: string;
  cohortName?: string;
}

export interface LiveSessionCapacityMeta {
  id?: number | string;
  registeredCount?: number;
  capacity?: number;
  maxLiveCapacity?: number;
  maxCapacity?: number;
  spotsRemaining?: number;
  isFull?: boolean;
  isRegistered?: boolean;
  _count?: { registrations?: number };
  registrations?: unknown[];
}

interface StructuredLearningScheduleProps {
  schedules: HealthCohortScheduleResponse[];
  liveSessionsById: Map<string, LiveSessionCapacityMeta>;
  isLoading: boolean;
  onSelectSession: (
    session: LiveAndLabSessionItem | CohortClinicalShiftItem,
    kind: "SESSION" | "CLINICAL",
    context: { courseId: number; courseTitle: string; cohortName: string },
  ) => void;
  onRegisterSession: (scheduleId: number) => void;
  isRegisteringSession?: boolean;
  registeringScheduleId?: number | string | null;
  coursesWithoutCohort?: CourseWithoutCohortSummary[];
}

type PlanSectionTab = "roadmap" | "units" | "sessions";
type DeadlineFilter = "pending" | "overdue" | "dueSoon" | "completed" | "all";
type WeekRangeFilter = "upcoming" | "all";

interface FlattenedActivityItem {
  key: string;
  kind: "LESSON" | "DISCUSSION";
  id: number;
  title: string;
  typeLabel: string;
  moduleId: number;
  unitNumber: number | null;
  unitTitle: string;
  isOrientationModule: boolean;
  weekNumber: number;
  estimatedHours: number | null;
  instructorDueDate: string | null;
  effectiveDueDate: string;
  completed: boolean;
}

const parseSafeDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatDateShort = (value?: string | null): string => {
  const d = parseSafeDate(value);
  return d ? format(d, "MMM d") : "—";
};

const formatDateWithYear = (value?: string | null): string => {
  const d = parseSafeDate(value);
  return d ? format(d, "MMM d, yyyy") : "—";
};

const formatTimeRange = (start?: string | null, end?: string | null): string => {
  const s = parseSafeDate(start);
  const e = parseSafeDate(end);
  if (!s) return "";
  if (!e || s.getTime() === e.getTime()) return format(s, "EEE, MMM d · h:mm a");
  return `${format(s, "EEE, MMM d · h:mm a")} – ${format(e, "h:mm a")}`;
};

const formatUnitBadge = (
  unitNumber: number | null,
  isOrientation?: boolean,
): string => {
  if (isOrientation || unitNumber === 0) return "Module 0 · Orientation";
  if (unitNumber != null) return `Unit ${unitNumber}`;
  return "Module";
};

export const StructuredLearningSchedule = ({
  schedules,
  liveSessionsById,
  isLoading,
  onSelectSession,
  onRegisterSession,
  isRegisteringSession,
  registeringScheduleId,
  coursesWithoutCohort = [],
}: StructuredLearningScheduleProps) => {
  const [selectedCohortId, setSelectedCohortId] = useState<number | null>(null);
  const [sectionTab, setSectionTab] = useState<PlanSectionTab>("roadmap");
  const [deadlineFilter, setDeadlineFilter] =
    useState<DeadlineFilter>("pending");
  const [selectedActivityType, setSelectedActivityType] =
    useState<string>("ALL");
  const [selectedUnitId, setSelectedUnitId] = useState<string>("ALL");
  const [selectedPhase, setSelectedPhase] = useState<string>("ALL");
  const [selectedSessionCategory, setSelectedSessionCategory] =
    useState<string>("ALL");
  const [weekRangeFilter, setWeekRangeFilter] =
    useState<WeekRangeFilter>("upcoming");
  const [expandedWeeksByCohort, setExpandedWeeksByCohort] = useState<
    Record<number, number[]>
  >({});
  const [expandedUnitsByCohort, setExpandedUnitsByCohort] = useState<
    Record<number, number[]>
  >({});

  const handleCohortChange = (value: string) => {
    setSelectedCohortId(Number(value));
    setSelectedActivityType("ALL");
    setSelectedUnitId("ALL");
    setSelectedPhase("ALL");
    setSelectedSessionCategory("ALL");
  };

  // Pick first schedule when loaded or when selected cohort disappears
  const activeSchedule = useMemo(() => {
    if (!schedules.length) return null;
    if (selectedCohortId != null) {
      const match = schedules.find((s) => s.cohortId === selectedCohortId);
      if (match) return match;
    }
    return schedules[0];
  }, [schedules, selectedCohortId]);

  const todayStart = useMemo(() => startOfDay(new Date()), []);

  // Determine the current cohort week directly from backend startDate/endDate bounds
  const currentWeekNumber = useMemo(() => {
    if (!activeSchedule?.weeklyCalendar?.length) return 1;
    const referenceNow = new Date();
    const activeWeek = activeSchedule.weeklyCalendar.find((w) => {
      const start = parseSafeDate(w.startDate);
      const end = parseSafeDate(w.endDate);
      if (!start || !end) return false;
      return referenceNow >= startOfDay(start) && referenceNow <= endOfDay(end);
    });
    if (activeWeek) return activeWeek.weekNumber;

    // Fallback: first week that has uncompleted due items or future end date
    const firstOpen = activeSchedule.weeklyCalendar.find((w) => {
      const end = parseSafeDate(w.endDate);
      return (
        (end && endOfDay(end) >= referenceNow) ||
        w.dueItems.some((item) => !item.completed)
      );
    });
    return firstOpen?.weekNumber ?? activeSchedule.weeklyCalendar[0].weekNumber;
  }, [activeSchedule]);

  const expandedWeekNumbers = useMemo(() => {
    if (!activeSchedule) return new Set<number>();
    const stored = expandedWeeksByCohort[activeSchedule.cohortId];
    if (stored !== undefined) return new Set(stored);
    return new Set([currentWeekNumber]);
  }, [activeSchedule, expandedWeeksByCohort, currentWeekNumber]);

  const expandedUnitIds = useMemo(() => {
    if (!activeSchedule) return new Set<number>();
    const stored = expandedUnitsByCohort[activeSchedule.cohortId];
    if (stored !== undefined) return new Set(stored);
    const firstPendingUnit =
      activeSchedule.pacedUnitSchedule.find((u) => !u.isCompleted) ??
      activeSchedule.pacedUnitSchedule[0];
    return firstPendingUnit ? new Set([firstPendingUnit.moduleId]) : new Set<number>();
  }, [activeSchedule, expandedUnitsByCohort]);

  // Aggregate unit lesson completion across the active cohort
  const overallTotals = useMemo(() => {
    if (!activeSchedule) {
      return { totalLessons: 0, completedLessons: 0, percent: 0 };
    }
    const totalLessons = activeSchedule.pacedUnitSchedule.reduce(
      (sum, u) => sum + (u.totalLessons || 0),
      0,
    );
    const completedLessons = activeSchedule.pacedUnitSchedule.reduce(
      (sum, u) => sum + (u.completedLessons || 0),
      0,
    );
    const percent =
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
    return { totalLessons, completedLessons, percent };
  }, [activeSchedule]);

  // Flatten all paced lessons & discussions from backend into an actionable due queue
  const allActivities = useMemo<FlattenedActivityItem[]>(() => {
    if (!activeSchedule) return [];
    const items: FlattenedActivityItem[] = [];

    activeSchedule.pacedUnitSchedule.forEach((unit) => {
      unit.lessons.forEach((lesson) => {
        const effectiveDue = lesson.dueDate || lesson.pacedDueDate;
        items.push({
          key: `lesson-${lesson.id}`,
          kind: "LESSON",
          id: lesson.id,
          title: lesson.title,
          typeLabel: lesson.type || "LESSON",
          moduleId: unit.moduleId,
          unitNumber: unit.unitNumber,
          unitTitle: unit.title,
          isOrientationModule: unit.isOrientationModule,
          weekNumber: lesson.weekNumber || unit.weekNumber,
          estimatedHours: lesson.estimatedHours,
          instructorDueDate: lesson.dueDate,
          effectiveDueDate: effectiveDue,
          completed: Boolean(lesson.completed),
        });
      });

      unit.discussions.forEach((disc) => {
        const effectiveDue = disc.dueDate || disc.pacedDueDate;
        items.push({
          key: `discussion-${disc.id}`,
          kind: "DISCUSSION",
          id: disc.id,
          title: disc.title,
          typeLabel: "DISCUSSION",
          moduleId: unit.moduleId,
          unitNumber: unit.unitNumber,
          unitTitle: unit.title,
          isOrientationModule: unit.isOrientationModule,
          weekNumber: disc.weekNumber || unit.weekNumber,
          estimatedHours: null,
          instructorDueDate: disc.dueDate,
          effectiveDueDate: effectiveDue,
          completed: false,
        });
      });
    });

    items.sort((a, b) => {
      const da = parseSafeDate(a.effectiveDueDate)?.getTime() ?? 0;
      const db = parseSafeDate(b.effectiveDueDate)?.getTime() ?? 0;
      if (da !== db) return da - db;
      return a.weekNumber - b.weekNumber;
    });

    return items;
  }, [activeSchedule]);

  const urgentAndFilteredActivities = useMemo(() => {
    const overdueCount = allActivities.filter((item) => {
      if (item.completed) return false;
      const due = parseSafeDate(item.effectiveDueDate);
      return due ? endOfDay(due) < todayStart : false;
    }).length;

    const dueWithin7DaysCount = allActivities.filter((item) => {
      if (item.completed) return false;
      const due = parseSafeDate(item.effectiveDueDate);
      if (!due) return false;
      const diff = differenceInCalendarDays(due, todayStart);
      return diff >= 0 && diff <= 7;
    }).length;

    const completedCount = allActivities.filter((i) => i.completed).length;
    const pendingCount = allActivities.filter((i) => !i.completed).length;

    const activityTypes = Array.from(
      new Set(allActivities.map((i) => i.typeLabel).filter(Boolean)),
    );

    const statusOptions: Array<{ key: DeadlineFilter; label: string }> = [
      { key: "all", label: `All (${allActivities.length})` },
      ...(pendingCount > 0
        ? [{ key: "pending" as const, label: `To Complete (${pendingCount})` }]
        : []),
      ...(overdueCount > 0
        ? [{ key: "overdue" as const, label: `Overdue (${overdueCount})` }]
        : []),
      ...(dueWithin7DaysCount > 0
        ? [
            {
              key: "dueSoon" as const,
              label: `Due Soon (${dueWithin7DaysCount})`,
            },
          ]
        : []),
      ...(completedCount > 0
        ? [
            {
              key: "completed" as const,
              label: `Completed (${completedCount})`,
            },
          ]
        : []),
    ];

    const effectiveDeadlineFilter: DeadlineFilter = statusOptions.some(
      (opt) => opt.key === deadlineFilter,
    )
      ? deadlineFilter
      : statusOptions[0]?.key ?? "all";

    const filtered = allActivities.filter((item) => {
      if (
        selectedActivityType !== "ALL" &&
        item.typeLabel !== selectedActivityType
      ) {
        return false;
      }
      if (
        selectedUnitId !== "ALL" &&
        String(item.moduleId) !== selectedUnitId
      ) {
        return false;
      }
      if (effectiveDeadlineFilter === "completed") return item.completed;
      if (effectiveDeadlineFilter === "pending") return !item.completed;
      if (effectiveDeadlineFilter === "overdue") {
        if (item.completed) return false;
        const due = parseSafeDate(item.effectiveDueDate);
        return due ? endOfDay(due) < todayStart : false;
      }
      if (effectiveDeadlineFilter === "dueSoon") {
        if (item.completed) return false;
        const due = parseSafeDate(item.effectiveDueDate);
        if (!due) return false;
        const delta = differenceInCalendarDays(due, todayStart);
        return delta >= 0 && delta <= 7;
      }
      return true;
    });

    return {
      overdueCount,
      dueWithin7DaysCount,
      completedCount,
      pendingCount,
      activityTypes,
      statusOptions,
      effectiveDeadlineFilter,
      filtered,
    };
  }, [
    allActivities,
    deadlineFilter,
    selectedActivityType,
    selectedUnitId,
    todayStart,
  ]);

  const availablePhases = useMemo(() => {
    if (!activeSchedule?.weeklyCalendar) return [];
    return Array.from(
      new Set(
        activeSchedule.weeklyCalendar
          .map((w) => w.programPhase)
          .filter(Boolean),
      ),
    );
  }, [activeSchedule]);

  const visibleWeeks = useMemo<WeeklyCalendarWeek[]>(() => {
    if (!activeSchedule?.weeklyCalendar) return [];
    const phaseFiltered =
      selectedPhase === "ALL"
        ? activeSchedule.weeklyCalendar
        : activeSchedule.weeklyCalendar.filter(
            (w) => w.programPhase === selectedPhase,
          );
    if (weekRangeFilter === "all") return phaseFiltered;
    // Current week minus 1 week (context) up to remaining weeks or weeks with pending items
    const filtered = phaseFiltered.filter(
      (w) =>
        w.weekNumber >= Math.max(1, currentWeekNumber - 1) ||
        w.dueItems.some((item) => !item.completed),
    );
    return filtered.length > 0 ? filtered : phaseFiltered;
  }, [activeSchedule, weekRangeFilter, currentWeekNumber, selectedPhase]);

  const availableSessionCategories = useMemo(() => {
    if (!activeSchedule?.liveAndLabSessions) return [];
    return Array.from(
      new Set(
        activeSchedule.liveAndLabSessions
          .map((s) => s.sessionCategory)
          .filter(Boolean),
      ),
    );
  }, [activeSchedule]);

  const filteredLiveAndLabSessions = useMemo(() => {
    if (!activeSchedule?.liveAndLabSessions) return [];
    if (selectedSessionCategory === "ALL") {
      return activeSchedule.liveAndLabSessions;
    }
    return activeSchedule.liveAndLabSessions.filter(
      (s) => s.sessionCategory === selectedSessionCategory,
    );
  }, [activeSchedule, selectedSessionCategory]);

  const toggleWeek = (weekNumber: number) => {
    if (!activeSchedule) return;
    const cohortId = activeSchedule.cohortId;
    setExpandedWeeksByCohort((prev) => {
      const current = new Set(prev[cohortId] ?? [currentWeekNumber]);
      if (current.has(weekNumber)) current.delete(weekNumber);
      else current.add(weekNumber);
      return { ...prev, [cohortId]: Array.from(current) };
    });
  };

  const toggleUnit = (moduleId: number) => {
    if (!activeSchedule) return;
    const cohortId = activeSchedule.cohortId;
    const firstPendingId =
      (
        activeSchedule.pacedUnitSchedule.find((u) => !u.isCompleted) ??
        activeSchedule.pacedUnitSchedule[0]
      )?.moduleId ?? null;
    setExpandedUnitsByCohort((prev) => {
      const current = new Set(
        prev[cohortId] ?? (firstPendingId != null ? [firstPendingId] : []),
      );
      if (current.has(moduleId)) current.delete(moduleId);
      else current.add(moduleId);
      return { ...prev, [cohortId]: Array.from(current) };
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!activeSchedule) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold font-heading text-slate-900 m-0">
              No Cohort Learning Schedule Assigned
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
              {coursesWithoutCohort.length > 0
                ? "Your active courses are self-paced and do not have cohort pacing deadlines."
                : "Enroll in a cohort-based course to view weekly modules, paced activity deadlines, lab days, and clinical shifts."}
            </p>
          </div>
        </div>

        {coursesWithoutCohort.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {coursesWithoutCohort.map((course) => (
              <Link
                key={course.courseId}
                to={`/learn/${course.courseId}`}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate m-0">
                    {course.title}
                  </p>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    Self-paced course
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  const isHealth = activeSchedule.domain === "HEALTH";
  const windowAlert = activeSchedule.windowStatus.alertState;
  const windowBadgeStyle =
    windowAlert === "CRITICAL_7D" || windowAlert === "EXPIRED"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : windowAlert === "WARNING_21D"
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-slate-100 text-slate-700 border-slate-200";

  const renderSessionCapacityAction = (session: LiveAndLabSessionItem) => {
    const liveMeta = liveSessionsById.get(String(session.id));
    const enrolledCount =
      liveMeta?.registeredCount ??
      session.liveCapacity?.enrolledCount ??
      0;
    const capacity =
      liveMeta?.capacity ??
      liveMeta?.maxLiveCapacity ??
      session.liveCapacity?.maxLiveCapacity ??
      activeSchedule.maxLiveCapacity;
    const isFull =
      typeof liveMeta?.isFull === "boolean"
        ? liveMeta.isFull
        : typeof session.liveCapacity?.isFull === "boolean"
          ? session.liveCapacity.isFull
          : capacity > 0 && enrolledCount >= capacity;
    const isRegistered = Boolean(liveMeta?.isRegistered);
    const isBusy =
      Boolean(isRegisteringSession) &&
      String(registeringScheduleId) === String(session.id);

    const canRegister = session.sessionCategory === "LIVE_QA" || liveMeta != null;

    return (
      <div className="flex items-center gap-2 shrink-0">
        {capacity > 0 && (
          <span
            className={cn(
              "text-[11px] font-semibold px-2 py-0.5 rounded-full border",
              isFull
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : "bg-slate-100 text-slate-600 border-slate-200",
            )}
          >
            {enrolledCount}/{capacity} seats
          </span>
        )}
        {canRegister && (
          <Button
            size="sm"
            variant={isRegistered ? "outline" : "default"}
            disabled={isRegistered || isFull || isBusy}
            onClick={(e) => {
              e.stopPropagation();
              onRegisterSession(session.id);
            }}
            className={cn(
              "h-7 px-2.5 rounded-lg text-[11px] font-semibold",
              isRegistered
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : isFull
                  ? "bg-slate-100 text-slate-400"
                  : "bg-[#0A65A0] hover:bg-[#084B78] text-white",
            )}
          >
            {isRegistered
              ? "Registered"
              : isFull
                ? "Full"
                : isBusy
                  ? "Saving..."
                  : "Register"}
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* ── Program & Pacing Summary Banner (Strict Backend Data) ──────────── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[220px] max-w-full">
                <Select
                  value={String(activeSchedule.cohortId)}
                  onValueChange={handleCohortChange}
                >
                  <SelectTrigger
                    aria-label="Select cohort"
                    className="h-8 rounded-xl border-blue-200 bg-blue-50/70 text-[#0A65A0] text-xs font-bold gap-2"
                  >
                    <SelectValue placeholder="Choose cohort" />
                  </SelectTrigger>
                  <SelectContent>
                    {schedules.map((sch) => (
                      <SelectItem
                        key={sch.cohortId}
                        value={String(sch.cohortId)}
                        className="text-xs font-medium"
                      >
                        {sch.cohortName} · {sch.courseTitle}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                Week {currentWeekNumber} of {activeSchedule.totalWeeks}
              </span>
              <span
                className={cn(
                  "text-[11px] font-semibold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1",
                  windowBadgeStyle,
                )}
              >
                {windowAlert !== "NORMAL" && (
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                )}
                {activeSchedule.windowStatus.daysRemaining > 0
                  ? `${activeSchedule.windowStatus.daysRemaining}d left (${activeSchedule.windowStatus.maxWindowDays}-day limit)`
                  : `Window expired (${activeSchedule.windowStatus.maxWindowDays}d limit)`}
              </span>
            </div>

            <h2 className="text-lg font-bold font-heading text-slate-900 m-0 pt-1">
              {activeSchedule.courseTitle}
            </h2>
            <p className="text-xs text-slate-500 m-0">
              Cohort dates: {formatDateWithYear(activeSchedule.startDate)} –{" "}
              {formatDateWithYear(activeSchedule.endDate)} · Deadline{" "}
              {formatDateWithYear(activeSchedule.windowStatus.deadline)}
            </p>
          </div>

          <Button
            asChild
            size="sm"
            className="h-9 px-4 rounded-xl bg-[#0A65A0] hover:bg-[#084B78] text-white text-xs font-semibold gap-1.5 shrink-0"
          >
            <Link to={`/learn/${activeSchedule.courseId}`}>
              <BookOpen className="w-3.5 h-3.5" />
              Open Course Player
            </Link>
          </Button>
        </div>

        {/* Progress & Domain Metrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">
                Lessons Completed
              </span>
              <span className="font-bold text-slate-900">
                {overallTotals.completedLessons}/{overallTotals.totalLessons} (
                {overallTotals.percent}%)
              </span>
            </div>
            <div className="h-2 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0A65A0] rounded-full transition-all"
                style={{ width: `${overallTotals.percent}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/70 flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-700 block">
                Overdue / Due ≤ 7d
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                {urgentAndFilteredActivities.pendingCount} total activities remaining
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {urgentAndFilteredActivities.overdueCount > 0 && (
                <span className="px-2 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-700">
                  {urgentAndFilteredActivities.overdueCount} late
                </span>
              )}
              <span className="px-2 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-800">
                {urgentAndFilteredActivities.dueWithin7DaysCount} due
              </span>
            </div>
          </div>

          {isHealth ? (
            <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Clinical Hours
                </span>
                <span className="font-bold text-slate-900">
                  {activeSchedule.clinicalSummary.completedHours}h /{" "}
                  {activeSchedule.clinicalSummary.targetHours}h
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  Cohort: {activeSchedule.capacityAndRatios.activeStudentCount}/
                  {activeSchedule.capacityAndRatios.maxCapacity}
                </span>
                <span>
                  Lab Ratio{" "}
                  {activeSchedule.capacityAndRatios.currentStudentToInstructorRatio}{" "}
                  (max {activeSchedule.capacityAndRatios.maxLabAndClinicalRatio})
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/70 flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-slate-700 block">
                  Scheduled Sessions
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Cohort size {activeSchedule.capacityAndRatios.activeStudentCount}/
                  {activeSchedule.capacityAndRatios.maxCapacity}
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-100 text-[#0A65A0]">
                {activeSchedule.liveAndLabSessions.length} sessions
              </span>
            </div>
          )}
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          {[
            {
              key: "roadmap" as const,
              label: "Deadlines & Weekly Plan",
              icon: ListChecks,
            },
            {
              key: "units" as const,
              label: `Units & Syllabus (${activeSchedule.pacedUnitSchedule.length})`,
              icon: Layers,
            },
            {
              key: "sessions" as const,
              label: isHealth
                ? `Labs, Live & Clinical (${activeSchedule.liveAndLabSessions.length + activeSchedule.clinicalShifts.length})`
                : `Live & Lab Sessions (${activeSchedule.liveAndLabSessions.length})`,
              icon: Video,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = sectionTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setSectionTab(tab.key)}
                className={cn(
                  "px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer border",
                  active
                    ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50",
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: DEADLINES QUEUE + WEEKLY STRUCTURED ROADMAP                    */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {sectionTab === "roadmap" && (
        <div className="space-y-5">
          {/* Action Queue: Required Lessons & Discussions with Due Dates */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold font-heading text-slate-900 m-0">
                  Required Activities & Due Dates
                </h3>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  Lessons and discussions ordered by upcoming instructor or cohort-paced due dates
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeSchedule.pacedUnitSchedule.length > 1 && (
                  <Select
                    value={selectedUnitId}
                    onValueChange={setSelectedUnitId}
                  >
                    <SelectTrigger
                      aria-label="Filter by unit"
                      className="h-8 w-[170px] rounded-lg border-slate-200 bg-slate-50 text-xs font-medium"
                    >
                      <SelectValue placeholder="All Units" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL" className="text-xs">
                        All Units
                      </SelectItem>
                      {activeSchedule.pacedUnitSchedule.map((unit) => (
                        <SelectItem
                          key={unit.moduleId}
                          value={String(unit.moduleId)}
                          className="text-xs"
                        >
                          {formatUnitBadge(
                            unit.unitNumber,
                            unit.isOrientationModule,
                          )}
                          : {unit.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {urgentAndFilteredActivities.activityTypes.length > 1 && (
                  <Select
                    value={selectedActivityType}
                    onValueChange={setSelectedActivityType}
                  >
                    <SelectTrigger
                      aria-label="Filter by activity type"
                      className="h-8 w-[140px] rounded-lg border-slate-200 bg-slate-50 text-xs font-medium"
                    >
                      <SelectValue placeholder="All Types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL" className="text-xs">
                        All Types
                      </SelectItem>
                      {urgentAndFilteredActivities.activityTypes.map(
                        (typeLabel) => (
                          <SelectItem
                            key={typeLabel}
                            value={typeLabel}
                            className="text-xs"
                          >
                            {typeLabel}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {urgentAndFilteredActivities.statusOptions.map((pill) => (
                    <button
                      key={pill.key}
                      onClick={() => setDeadlineFilter(pill.key)}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer",
                        urgentAndFilteredActivities.effectiveDeadlineFilter ===
                          pill.key
                          ? "bg-blue-50 text-[#0A65A0] border-blue-200"
                          : "bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100",
                      )}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {urgentAndFilteredActivities.filtered.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200/70">
                <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700 m-0">
                  No activities match the active backend filters.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200/70 rounded-xl overflow-hidden">
                {urgentAndFilteredActivities.filtered.map((item) => {
                  const due = parseSafeDate(item.effectiveDueDate);
                  const isOverdue =
                    !item.completed && due ? endOfDay(due) < todayStart : false;
                  const daysDelta = due
                    ? differenceInCalendarDays(due, todayStart)
                    : null;
                  const isDueSoon =
                    !item.completed &&
                    !isOverdue &&
                    daysDelta != null &&
                    daysDelta <= 7;

                  const learnHref =
                    item.kind === "LESSON"
                      ? `/learn/${activeSchedule.courseId}?lessonId=${item.id}`
                      : `/learn/${activeSchedule.courseId}`;

                  return (
                    <div
                      key={item.key}
                      className={cn(
                        "p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-slate-50/80 transition-colors",
                        isOverdue && "bg-rose-50/40",
                      )}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border",
                            item.completed
                              ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                              : isOverdue
                                ? "bg-rose-50 text-rose-600 border-rose-200"
                                : isDueSoon
                                  ? "bg-amber-50 text-amber-600 border-amber-200"
                                  : "bg-slate-50 text-slate-500 border-slate-200",
                          )}
                        >
                          {item.completed ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : item.kind === "DISCUSSION" ? (
                            <MessageSquare className="w-4 h-4" />
                          ) : item.typeLabel === "QUIZ" ? (
                            <GraduationCap className="w-4 h-4" />
                          ) : item.typeLabel === "VIDEO" ? (
                            <PlayCircle className="w-4 h-4" />
                          ) : (
                            <BookOpen className="w-4 h-4" />
                          )}
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                              {formatUnitBadge(
                                item.unitNumber,
                                item.isOrientationModule,
                              )}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-[#0A65A0]">
                              {item.typeLabel}
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium">
                              Week {item.weekNumber}
                            </span>
                            {item.estimatedHours != null && (
                              <span className="text-[11px] text-slate-400 font-medium">
                                · ~{item.estimatedHours}h
                              </span>
                            )}
                          </div>

                          <p className="text-sm font-semibold text-slate-900 m-0 truncate">
                            {item.title}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <span
                            className={cn(
                              "text-xs font-bold block",
                              item.completed
                                ? "text-emerald-700"
                                : isOverdue
                                  ? "text-rose-700"
                                  : isDueSoon
                                    ? "text-amber-700"
                                    : "text-slate-700",
                            )}
                          >
                            {item.completed
                              ? "Completed"
                              : isOverdue
                                ? `Overdue · Due ${formatDateShort(item.effectiveDueDate)}`
                                : daysDelta === 0
                                  ? "Due Today"
                                  : `Due ${formatDateShort(item.effectiveDueDate)}`}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            {item.instructorDueDate
                              ? "Instructor due date"
                              : `Paced deadline (Wk ${item.weekNumber})`}
                          </span>
                        </div>

                        {item.isOrientationModule && isHealth ? (
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="h-8 px-3 rounded-lg text-xs font-semibold gap-1 border-slate-200"
                          >
                            <Link to="/orientation">
                              Checklist <ArrowRight className="w-3 h-3" />
                            </Link>
                          </Button>
                        ) : (
                          <Button
                            asChild
                            size="sm"
                            variant={item.completed ? "outline" : "default"}
                            className={cn(
                              "h-8 px-3 rounded-lg text-xs font-semibold gap-1",
                              item.completed
                                ? "border-slate-200 text-slate-700"
                                : "bg-[#0A65A0] hover:bg-[#084B78] text-white",
                            )}
                          >
                            <Link to={learnHref}>
                              {item.completed ? "Review" : "Start"}{" "}
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Weekly Paced Roadmap (from weeklyCalendar) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold font-heading text-slate-900 m-0">
                  Week-by-Week Learning Plan
                </h3>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  Weekly program phases, opening modules, due milestones, lab days, and clinical rotations
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {availablePhases.length > 1 && (
                  <Select
                    value={selectedPhase}
                    onValueChange={setSelectedPhase}
                  >
                    <SelectTrigger
                      aria-label="Filter weeks by program phase"
                      className="h-8 w-[180px] rounded-lg border-slate-200 bg-slate-50 text-xs font-medium"
                    >
                      <SelectValue placeholder="All Phases" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL" className="text-xs">
                        All Phases
                      </SelectItem>
                      {availablePhases.map((phase) => (
                        <SelectItem
                          key={phase}
                          value={phase}
                          className="text-xs"
                        >
                          {phase}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                <button
                  onClick={() => setWeekRangeFilter("upcoming")}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors",
                    weekRangeFilter === "upcoming"
                      ? "bg-blue-50 text-[#0A65A0] border-blue-200"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100",
                  )}
                >
                  Current & Upcoming
                </button>
                <button
                  onClick={() => setWeekRangeFilter("all")}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors",
                    weekRangeFilter === "all"
                      ? "bg-blue-50 text-[#0A65A0] border-blue-200"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100",
                  )}
                >
                  All {activeSchedule.weeklyCalendar.length} Weeks
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {visibleWeeks.map((week) => {
                const isCurrent = week.weekNumber === currentWeekNumber;
                const isExpanded = expandedWeekNumbers.has(week.weekNumber);
                const completedDue = week.dueItems.filter(
                  (d) => d.completed,
                ).length;
                const totalDue = week.dueItems.length;
                const totalEventsCount =
                  week.liveSessions.length +
                  week.labDays.length +
                  week.clinicalShifts.length;

                return (
                  <div
                    key={week.weekNumber}
                    className={cn(
                      "rounded-2xl border overflow-hidden transition-colors",
                      isCurrent
                        ? "border-[#0A65A0]/40 bg-blue-50/20"
                        : "border-slate-200/80 bg-white",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleWeek(week.weekNumber)}
                      className="w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold font-heading text-slate-900">
                            Week {week.weekNumber}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#0A65A0] text-white">
                              Current Week
                            </span>
                          )}
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {week.programPhase}
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatDateShort(week.startDate)} –{" "}
                            {formatDateShort(week.endDate)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {totalDue > 0 && (
                          <span
                            className={cn(
                              "text-[11px] font-semibold px-2 py-0.5 rounded-full border",
                              completedDue === totalDue
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200",
                            )}
                          >
                            {completedDue}/{totalDue} due items
                          </span>
                        )}
                        {totalEventsCount > 0 && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                            {totalEventsCount} live/lab/clinical
                          </span>
                        )}
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-1 border-t border-slate-100 space-y-3 bg-white">
                        {/* Units opening this week */}
                        {week.unitsOpening.length > 0 && (
                          <div className="pt-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0 mb-1.5">
                              Modules & Units Scheduled to Open
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {week.unitsOpening.map((u) => (
                                <span
                                  key={u.moduleId}
                                  className={cn(
                                    "inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border",
                                    u.isCompleted
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                      : "bg-slate-50 text-slate-800 border-slate-200",
                                  )}
                                >
                                  <BookOpen className="w-3.5 h-3.5 text-[#0A65A0]" />
                                  {formatUnitBadge(u.unitNumber, u.unitNumber === 0)}
                                  : {u.title} ({u.percentComplete}%)
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Due Items */}
                        {week.dueItems.length > 0 && (
                          <div className="pt-1 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">
                              Activities Due This Week
                            </p>
                            <div className="space-y-1.5">
                              {week.dueItems.map((item) => (
                                <Link
                                  key={`${item.moduleId}-${item.lessonId}`}
                                  to={`/learn/${activeSchedule.courseId}?lessonId=${item.lessonId}`}
                                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200/70 bg-slate-50/70 hover:bg-slate-100/70 transition-colors"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <CheckCircle2
                                      className={cn(
                                        "w-4 h-4 shrink-0",
                                        item.completed
                                          ? "text-emerald-600"
                                          : "text-slate-300",
                                      )}
                                    />
                                    <span className="text-xs font-semibold text-slate-800 truncate">
                                      {item.title}
                                    </span>
                                    <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500 shrink-0">
                                      {item.type}
                                    </span>
                                  </div>
                                  <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                                    Due {formatDateShort(item.dueDate)}
                                  </span>
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Live & Lab Sessions */}
                        {(week.liveSessions.length > 0 ||
                          week.labDays.length > 0) && (
                          <div className="pt-1 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">
                              Live Sessions & Skills Lab Days
                            </p>
                            <div className="space-y-2">
                              {[...week.labDays, ...week.liveSessions].map(
                                (session) => (
                                  <div
                                    key={session.id}
                                    onClick={() =>
                                      onSelectSession(session, "SESSION", {
                                        courseId: activeSchedule.courseId,
                                        courseTitle: activeSchedule.courseTitle,
                                        cohortName: activeSchedule.cohortName,
                                      })
                                    }
                                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-100/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <div className="min-w-0 space-y-0.5">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span
                                          className={cn(
                                            "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded",
                                            session.sessionCategory === "LAB_DAY"
                                              ? "bg-orange-100 text-orange-800"
                                              : session.sessionCategory === "LIVE_QA"
                                                ? "bg-rose-100 text-rose-700"
                                                : "bg-sky-100 text-sky-700",
                                          )}
                                        >
                                          {session.sessionCategory === "LAB_DAY"
                                            ? "Skills Lab"
                                            : session.sessionCategory ===
                                                "LIVE_QA"
                                              ? "Live Q&A"
                                              : "Recording"}
                                        </span>
                                        {session.labRatio && (
                                          <span className="text-[10px] font-medium text-slate-500">
                                            Ratio {session.labRatio.currentRatio}{" "}
                                            (max {session.labRatio.maxAllowedRatio})
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-xs font-bold text-slate-900 m-0 truncate">
                                        {session.title}
                                      </p>
                                      <p className="text-[11px] text-slate-500 m-0">
                                        {formatTimeRange(
                                          session.startTime,
                                          session.endTime,
                                        )}
                                      </p>
                                    </div>
                                    {renderSessionCapacityAction(session)}
                                  </div>
                                ),
                              )}
                            </div>
                          </div>
                        )}

                        {/* Clinical Shifts */}
                        {week.clinicalShifts.length > 0 && (
                          <div className="pt-1 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">
                              Clinical Rotations
                            </p>
                            <div className="space-y-2">
                              {week.clinicalShifts.map((shift) => (
                                <div
                                  key={shift.id}
                                  onClick={() =>
                                    onSelectSession(shift, "CLINICAL", {
                                      courseId: activeSchedule.courseId,
                                      courseTitle: activeSchedule.courseTitle,
                                      cohortName: activeSchedule.cohortName,
                                    })
                                  }
                                  className="p-3 rounded-xl border border-purple-200/80 bg-purple-50/40 hover:bg-purple-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                                >
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <Stethoscope className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                      <span className="text-xs font-bold text-slate-900 truncate">
                                        {shift.facilityName}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-600 m-0">
                                      {formatTimeRange(
                                        shift.startTime || shift.shiftDate,
                                        shift.endTime,
                                      )}{" "}
                                      · {shift.hoursCredited}h credited
                                    </p>
                                  </div>
                                  <span
                                    className={cn(
                                      "text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0",
                                      shift.myAttendance?.passed
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : shift.myAttendance
                                          ? "bg-blue-50 text-[#0A65A0] border-blue-200"
                                          : "bg-white text-slate-600 border-slate-200",
                                    )}
                                  >
                                    {shift.myAttendance
                                      ? `${shift.myAttendance.hoursCompleted}h logged${shift.myAttendance.passed ? " ✓" : ""}`
                                      : `Ratio ${shift.enrolledStudents} · max ${shift.maxRatio}`}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {week.unitsOpening.length === 0 &&
                          week.dueItems.length === 0 &&
                          week.liveSessions.length === 0 &&
                          week.labDays.length === 0 &&
                          week.clinicalShifts.length === 0 && (
                            <p className="text-xs text-slate-400 py-2 m-0">
                              No scheduled deadlines, sessions, or shifts in this week.
                            </p>
                          )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: UNIT-BY-UNIT PACED SYLLABUS                                    */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {sectionTab === "units" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold font-heading text-slate-900 m-0">
              Unit-by-Unit Pacing & Syllabus
            </h3>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Scheduled module open dates, target instructional hours, and per-lesson due dates
            </p>
          </div>

          <div className="space-y-3">
            {activeSchedule.pacedUnitSchedule.map((unit) => {
              const isExpanded = expandedUnitIds.has(unit.moduleId);
              return (
                <div
                  key={unit.moduleId}
                  className="rounded-2xl border border-slate-200/80 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleUnit(unit.moduleId)}
                    className="w-full p-4 bg-slate-50/60 hover:bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-[#0A65A0] border border-blue-200">
                          {formatUnitBadge(
                            unit.unitNumber,
                            unit.isOrientationModule,
                          )}
                        </span>
                        <span className="text-xs text-slate-500 font-medium">
                          Week {unit.weekNumber} · Opens{" "}
                          {formatDateShort(
                            unit.scheduledOpenDate || unit.effectiveOpenDate,
                          )}
                        </span>
                        {unit.targetTheoryHours != null && (
                          <span className="text-[11px] text-slate-500">
                            · Theory {unit.targetTheoryHours}h
                          </span>
                        )}
                        {unit.targetLabHours != null && (
                          <span className="text-[11px] text-slate-500">
                            · Lab {unit.targetLabHours}h
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 font-heading m-0 truncate">
                        {unit.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <span className="text-xs font-bold text-slate-900 block">
                          {unit.completedLessons}/{unit.totalLessons} lessons (
                          {unit.percentComplete}%)
                        </span>
                        <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              unit.isCompleted
                                ? "bg-emerald-500"
                                : "bg-[#0A65A0]",
                            )}
                            style={{ width: `${unit.percentComplete}%` }}
                          />
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="p-4 border-t border-slate-100 space-y-2.5 bg-white">
                      {unit.lessons.map((lesson) => {
                        const effectiveDue = lesson.dueDate || lesson.pacedDueDate;
                        return (
                          <div
                            key={lesson.id}
                            className="p-3 rounded-xl border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CheckCircle2
                                className={cn(
                                  "w-4 h-4 shrink-0",
                                  lesson.completed
                                    ? "text-emerald-600"
                                    : "text-slate-300",
                                )}
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 m-0 truncate">
                                  {lesson.title}
                                </p>
                                <p className="text-[11px] text-slate-500 m-0">
                                  {lesson.type} · Week {lesson.weekNumber}
                                  {lesson.estimatedHours != null
                                    ? ` · ${lesson.estimatedHours}h`
                                    : ""}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="text-xs font-medium text-slate-600">
                                Due {formatDateShort(effectiveDue)}
                              </span>
                              <Link
                                to={
                                  unit.isOrientationModule && isHealth
                                    ? "/orientation"
                                    : `/learn/${activeSchedule.courseId}?lessonId=${lesson.id}`
                                }
                                className="text-xs font-semibold text-[#0A65A0] hover:underline inline-flex items-center gap-1"
                              >
                                {lesson.completed ? "Review" : "Open"}
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        );
                      })}

                      {unit.discussions.map((disc) => (
                        <div
                          key={`disc-${disc.id}`}
                          className="p-3 rounded-xl border border-blue-100 bg-blue-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MessageSquare className="w-4 h-4 text-[#0A65A0] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 m-0 truncate">
                                {disc.title}
                              </p>
                              <p className="text-[11px] text-slate-500 m-0">
                                Graded Discussion · Week {disc.weekNumber}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="text-xs font-medium text-slate-600">
                              Due{" "}
                              {formatDateShort(
                                disc.dueDate || disc.pacedDueDate,
                              )}
                            </span>
                            <Link
                              to={`/learn/${activeSchedule.courseId}`}
                              className="text-xs font-semibold text-[#0A65A0] hover:underline inline-flex items-center gap-1"
                            >
                              Participate <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>
                        </div>
                      ))}

                      {unit.lessons.length === 0 &&
                        unit.discussions.length === 0 && (
                          <p className="text-xs text-slate-400 m-0 py-1">
                            No scheduled lessons or discussions in this unit yet.
                          </p>
                        )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: LAB DAYS, LIVE SESSIONS & CLINICAL ROTATIONS                   */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {sectionTab === "sessions" && (
        <div className="space-y-5">
          {isHealth && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold font-heading text-slate-900 m-0 flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-purple-600" />
                    Clinical Training Shifts
                  </h3>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    Logged {activeSchedule.clinicalSummary.completedHours}h of{" "}
                    {activeSchedule.clinicalSummary.targetHours}h required (
                    {activeSchedule.clinicalSummary.totalScheduledHours}h scheduled)
                  </p>
                </div>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-xl text-xs font-semibold border-slate-200"
                >
                  <Link to="/clinical">Open Clinical Logbook</Link>
                </Button>
              </div>

              {activeSchedule.clinicalShifts.length === 0 ? (
                <p className="text-xs text-slate-500 m-0 p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                  No clinical shifts scheduled for this cohort yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeSchedule.clinicalShifts.map((shift) => (
                    <div
                      key={shift.id}
                      onClick={() =>
                        onSelectSession(shift, "CLINICAL", {
                          courseId: activeSchedule.courseId,
                          courseTitle: activeSchedule.courseTitle,
                          cohortName: activeSchedule.cohortName,
                        })
                      }
                      className="p-3.5 rounded-xl border border-purple-200/70 bg-purple-50/30 hover:bg-purple-50/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                            Week {shift.weekNumber}
                          </span>
                          <span className="text-xs font-bold text-slate-900 flex items-center gap-1 truncate">
                            <MapPin className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                            {shift.facilityName}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 m-0">
                          {formatTimeRange(
                            shift.startTime || shift.shiftDate,
                            shift.endTime,
                          )}{" "}
                          · {shift.hoursCredited}h credited
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 inline-flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          max {shift.maxRatio}
                        </span>
                        <span
                          className={cn(
                            "text-[11px] font-semibold px-2.5 py-0.5 rounded-full border",
                            shift.myAttendance?.passed
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200",
                          )}
                        >
                          {shift.myAttendance
                            ? `${shift.myAttendance.hoursCompleted}h completed${shift.myAttendance.passed ? " · Passed" : ""}`
                            : "Scheduled"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold font-heading text-slate-900 m-0 flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-[#0A65A0]" />
                  Skills Lab Days & Live Sessions
                </h3>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  Register for capped live Q&A sessions and track skills lab attendance requirements
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {availableSessionCategories.length > 1 && (
                  <Select
                    value={selectedSessionCategory}
                    onValueChange={setSelectedSessionCategory}
                  >
                    <SelectTrigger
                      aria-label="Filter sessions by category"
                      className="h-8 w-[155px] rounded-lg border-slate-200 bg-slate-50 text-xs font-medium"
                    >
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL" className="text-xs">
                        All Categories
                      </SelectItem>
                      {availableSessionCategories.map((cat) => (
                        <SelectItem
                          key={cat}
                          value={cat}
                          className="text-xs"
                        >
                          {cat.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {isHealth && (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-xl text-xs font-semibold border-slate-200"
                  >
                    <Link to="/skills-lab">Skills Matrix</Link>
                  </Button>
                )}
              </div>
            </div>

            {filteredLiveAndLabSessions.length === 0 ? (
              <p className="text-xs text-slate-500 m-0 p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                No live sessions or lab days match the current selection.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredLiveAndLabSessions.map((session) => (
                  <div
                    key={session.id}
                    onClick={() =>
                      onSelectSession(session, "SESSION", {
                        courseId: activeSchedule.courseId,
                        courseTitle: activeSchedule.courseTitle,
                        cohortName: activeSchedule.cohortName,
                      })
                    }
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-100/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                          Week {session.weekNumber}
                        </span>
                        <span
                          className={cn(
                            "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded",
                            session.sessionCategory === "LAB_DAY"
                              ? "bg-orange-100 text-orange-800"
                              : session.sessionCategory === "LIVE_QA"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-sky-100 text-sky-700",
                          )}
                        >
                          {session.sessionCategory.replace(/_/g, " ")}
                        </span>
                        {session.recordingPolicy && (
                          <span className="text-[11px] text-slate-500 truncate">
                            {session.recordingPolicy}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 m-0 truncate">
                        {session.title}
                      </h4>
                      <p className="text-xs text-slate-500 m-0 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        {formatTimeRange(session.startTime, session.endTime)}
                      </p>
                    </div>
                    {renderSessionCapacityAction(session)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

