import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import StudentLayout from "@/features/student/components/StudentLayout";
import { useEnrollments, isHealthCourse } from "@/hooks/useAcademy";
import {
  useOrientationStatus,
  useCompleteOrientationMutation,
  useUpdateOrientationItemMutation,
} from "../hooks/useOrientation";
import { ORIENTATION_CHECKLIST_ITEMS } from "../types";
import { useUser } from "@/features/auth/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/shared/ProgressRing";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  GraduationCap,
  MonitorCheck,
  RefreshCw,
  Loader2,
  Play,
  Clock,
  FileText,
  Check,
  Info,
  Sparkles,
  ExternalLink,
  ChevronDown,
  Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const OrientationChecklistPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { data: user } = useUser();
  const { data: enrollments } = useEnrollments();

  // Find relevant cohorts from student enrollments (prioritize HEALTH cohorts)
  const cohortOptions = React.useMemo(() => {
    if (!enrollments) return [];
    const map = new Map<
      number,
      { cohortId: number; name: string; courseTitle: string; isHealth: boolean }
    >();
    enrollments.forEach((e: any) => {
      const cId = Number(e.cohortId || e.cohort?.id);
      const healthFlag =
        isHealthCourse(e.course) || isHealthCourse(e.cohort?.course);
      if (cId && !map.has(cId)) {
        map.set(cId, {
          cohortId: cId,
          name: e.cohort?.name || `Cohort #${cId}`,
          courseTitle: e.course?.title || e.cohort?.name || "Course",
          isHealth: healthFlag,
        });
      } else if (cId && healthFlag) {
        const existing = map.get(cId)!;
        map.set(cId, { ...existing, isHealth: true });
      }
    });
    return Array.from(map.values()).sort(
      (a, b) => Number(b.isHealth) - Number(a.isHealth),
    );
  }, [enrollments]);

  // Determine active cohort ID: url param -> first enrolled cohort
  const paramCohort = searchParams.get("cohortId");
  const redirectTarget = searchParams.get("redirect") || "/learning";

  const [selectedCohortId, setSelectedCohortId] = useState<number>(() => {
    if (paramCohort && !isNaN(Number(paramCohort))) {
      return Number(paramCohort);
    }
    return 0;
  });

  useEffect(() => {
    if (cohortOptions.length > 0 && (!paramCohort || isNaN(Number(paramCohort)))) {
      setSelectedCohortId(cohortOptions[0].cohortId);
    }
  }, [cohortOptions, paramCohort]);

  // Fetch status for this cohort
  const {
    data: status,
    isLoading: statusLoading,
    isError,
    error,
    refetch,
  } = useOrientationStatus(selectedCohortId);

  const completeMutation = useCompleteOrientationMutation();
  const updateItemMutation = useUpdateOrientationItemMutation();

  const canVerifyInstructorOnly =
    user?.academyRole === "INSTRUCTOR" ||
    user?.academyActiveRole === "INSTRUCTOR" ||
    user?.academyRole === "ADMIN" ||
    user?.globalRole === "ADMIN";

  // Checklist states (single source of truth: O-1..O-9)
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});

  // Modal dialog states
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isTourModalOpen, setIsTourModalOpen] = useState(false);
  const [tourStep, setTourStep] = useState(1);
  const [isNetiquetteModalOpen, setIsNetiquetteModalOpen] = useState(false);

  // Reset local checklist state when switching cohorts
  useEffect(() => {
    setChecklistState({});
  }, [selectedCohortId]);

  // Sync O-1..O-9 state from DB without wiping locally toggled items if summary-only response arrives
  useEffect(() => {
    if (!status) return;
    const normalizeCode = (raw: string) =>
      raw.toUpperCase().replace(/^O(\d)$/, "O-$1");

    const parsedFromStatus: Record<string, boolean> = {};
    const rawItems =
      status.items ||
      status.checklist ||
      status.checklistItems ||
      status.orientationItems;

    if (Array.isArray(rawItems)) {
      rawItems.forEach((it) => {
        if (typeof it === "string") {
          parsedFromStatus[normalizeCode(it)] = true;
          return;
        }
        const rawCode = it?.code || it?.itemKey || it?.itemCode || it?.key || it?.id;
        if (rawCode) {
          const val =
            it.completed ??
            it.isCompleted ??
            it.checked ??
            it.done ??
            (it.status ? String(it.status).toUpperCase() === "COMPLETED" : false);
          parsedFromStatus[normalizeCode(String(rawCode))] = Boolean(val);
        }
      });
    } else if (rawItems && typeof rawItems === "object") {
      Object.entries(rawItems).forEach(([k, v]) => {
        parsedFromStatus[normalizeCode(k)] = Boolean(v);
      });
    }

    if (Array.isArray(status.completedItems)) {
      status.completedItems.forEach((code) => {
        parsedFromStatus[normalizeCode(String(code))] = true;
      });
    }

    if (status.orientationCompleted) {
      ORIENTATION_CHECKLIST_ITEMS.forEach((item) => {
        if (parsedFromStatus[item.code] === undefined) {
          parsedFromStatus[item.code] = true;
        }
      });
    } else {
      if (status.orientationAttendedAt && parsedFromStatus["O-1"] === undefined) {
        parsedFromStatus["O-1"] = true;
      }
      if (status.lmsTutorialCompleted && parsedFromStatus["O-3"] === undefined) {
        parsedFromStatus["O-3"] = true;
      }
      if (status.netiquetteSigned && parsedFromStatus["O-5"] === undefined) {
        parsedFromStatus["O-5"] = true;
      }
    }

    setChecklistState((prev) => ({
      ...prev,
      ...parsedFromStatus,
    }));
  }, [status]);

  const handleToggleChecklistItem = async (
    itemCode: string,
    completed: boolean,
    instructorOnly?: boolean
  ) => {
    if (!selectedCohortId) return;
    if (instructorOnly && !canVerifyInstructorOnly) {
      toast.info("Item O-1 (Welcome session) must be verified by an instructor or admin.");
      return;
    }
    setChecklistState((prev) => ({ ...prev, [itemCode]: completed }));

    try {
      await updateItemMutation.mutateAsync({
        cohortId: selectedCohortId,
        itemKey: itemCode,
        completed,
      });
    } catch {
      setChecklistState((prev) => ({ ...prev, [itemCode]: !completed }));
    }
  };

  const isCompleted = Boolean(status?.orientationCompleted);
  const completedCount = ORIENTATION_CHECKLIST_ITEMS.filter((item) =>
    Boolean(checklistState[item.code] || isCompleted),
  ).length;
  const totalChecklistItems = ORIENTATION_CHECKLIST_ITEMS.length;
  const progressPercent = Math.round((completedCount / totalChecklistItems) * 100);
  const allStudentItemsChecked = ORIENTATION_CHECKLIST_ITEMS.filter(
    (item) => !item.instructorOnly,
  ).every((item) => Boolean(checklistState[item.code] || isCompleted));
  const allChecked = ORIENTATION_CHECKLIST_ITEMS.every((item) =>
    Boolean(checklistState[item.code] || isCompleted),
  );

  const currentCohort = cohortOptions.find((c) => c.cohortId === selectedCohortId);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!allChecked || !selectedCohortId) {
      toast.error(
        "All 9 items (O-1 verified by instructor/admin and O-2 to O-9 completed by student) are required.",
      );
      return;
    }

    await completeMutation.mutateAsync({
      cohortId: selectedCohortId,
      orientationAttended: true,
      lmsTutorialCompleted: true,
      netiquetteSigned: true,
    });
  };

  return (
    <StudentLayout>
      <div className="min-h-[calc(100vh-4rem)] bg-[#F2F5FB] py-6 sm:py-8">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* ── Top Header Bar ── */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex-1 min-w-0 pr-4">
              {/* Page Title & Subtitle */}
              <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#0F1B34] tracking-tight">
                Student Orientation
              </h1>
              <p className="text-xs sm:text-sm text-[#5A6B8C] mt-1 font-normal">
                Required before you can open curriculum lessons
              </p>
            </div>

            {/* Action Group: Dropdown Button (matching peer styling) + Primary CTA Button */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              {/* Cohort Dropdown Button */}
              {cohortOptions.length > 1 && (
                <div className="relative inline-flex items-center w-full sm:w-auto">
                  <select
                    id="cohort-select"
                    aria-label="Select cohort"
                    value={selectedCohortId}
                    onChange={(e) => setSelectedCohortId(Number(e.target.value))}
                    className="h-10 pl-4 pr-9 rounded-xl text-xs font-semibold text-[#0F1B34] bg-white border border-[#E1E7F1] hover:bg-slate-50 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#F16A1C] cursor-pointer appearance-none transition-all w-full sm:w-auto sm:max-w-[200px] truncate"
                  >
                    {cohortOptions.map((opt) => (
                      <option key={opt.cohortId} value={opt.cohortId}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#5A6B8C] absolute right-3 pointer-events-none" />
                </div>
              )}

              {/* Orientation Status / Action Button (Aliko Orange #F16A1C matching Admissions Clearance) */}
              {isCompleted ? (
                <div
                  className="h-10 px-5 rounded-xl text-xs font-semibold shadow-2xs inline-flex items-center justify-center bg-[#F16A1C] text-white select-none cursor-default w-full sm:w-auto whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                  Orientation Complete
                </div>
              ) : (
                <Button
                  type="button"
                  onClick={() => handleSubmit()}
                  disabled={!allChecked || completeMutation.isPending || statusLoading}
                  className={cn(
                    "h-10 px-5 rounded-xl text-xs font-semibold shadow-2xs transition-all w-full sm:w-auto justify-center whitespace-nowrap",
                    allChecked
                      ? "bg-[#F16A1C] hover:bg-[#D95507] text-white cursor-pointer"
                      : "bg-slate-200 text-slate-500 cursor-not-allowed"
                  )}
                >
                  {completeMutation.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin shrink-0" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <ArrowRight className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                      Complete orientation
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

        {/* ── API Error Alert (if error) ── */}
        {isError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <p className="text-xs font-bold">Failed to load orientation status</p>
                <p className="text-xs text-rose-700 mt-0.5">
                  {error instanceof Error ? error.message : "Network error contacting Academy service."}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="bg-white border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-bold h-8 rounded-xl shrink-0"
            >
              <RefreshCw className="w-3 h-3 mr-1" /> Retry
            </Button>
          </div>
        )}

        {/* ── Hero / Progress Card (O-1..O-9 Unified WABON Checklist) ── */}
        <div className="bg-white rounded-2xl border border-[#E1E7F1] p-6 shadow-2xs relative overflow-hidden flex flex-col md:flex-row md:items-center gap-6 justify-between">
          <div className="flex items-center gap-6 min-w-0">
            {/* Circular Progress Ring (Green #10B981) */}
            <div className="shrink-0">
              <ProgressRing
                percentage={progressPercent}
                value={`${completedCount}/${totalChecklistItems}`}
                color="#10B981"
                size={76}
                strokeWidth={7}
                trackColor="#E1E7F1"
                valueClassName="font-heading font-bold text-base text-[#0F1B34]"
              />
            </div>

            {/* Dynamic Status Headline & Description */}
            <div className="space-y-1 min-w-0">
              <h2 className="text-base sm:text-lg font-heading font-bold text-[#0F1B34] truncate">
                {isCompleted || completedCount === totalChecklistItems
                  ? "Orientation Complete! You're ready to learn."
                  : allStudentItemsChecked && !checklistState["O-1"]
                  ? "Student checklist done — awaiting O-1 instructor verification"
                  : completedCount > 0
                  ? `${completedCount} of ${totalChecklistItems} orientation items completed`
                  : "Let's get started with orientation"}
              </h2>
              <p className="text-xs sm:text-sm text-[#5A6B8C] leading-relaxed">
                {isCompleted
                  ? "All 9 WABON orientation items are verified. Unit 1+ theory modules and clinical lessons are unlocked."
                  : "Instructor/Admin verifies O-1 (Welcome session). Students complete items O-2 through O-9."}
              </p>
            </div>
          </div>

          {/* Right Action CTA in banner */}
          <div className="shrink-0 self-start md:self-center">
            {isCompleted ? (
              <Button
                type="button"
                onClick={() => navigate(redirectTarget)}
                className="bg-[#2B5E9C] hover:bg-[#204777] text-white text-xs font-semibold px-5 h-10 rounded-xl shadow-2xs flex items-center gap-2 cursor-pointer"
              >
                Go to My Learning <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <div className="text-right hidden sm:block">
                <span className="text-xs font-semibold text-[#0F1B34] block">
                  Checklist Progress: {completedCount} of {totalChecklistItems}
                </span>
                <span className="text-[11px] text-[#5A6B8C]">
                  {totalChecklistItems - completedCount} item{totalChecklistItems - completedCount === 1 ? "" : "s"} remaining
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ── WABON O-1..O-9 Orientation Checklist (PATCH /orientation/item) ── */}
        <div className="bg-white rounded-2xl border border-[#E1E7F1] shadow-2xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#E1E7F1] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/60">
            <div>
              <h3 className="text-sm sm:text-base font-semibold font-heading text-[#0F1B34]">
                WABON Orientation Checklist (O-1 to O-9)
              </h3>
              <p className="text-xs text-[#5A6B8C] mt-0.5">
                Item O-1 (Welcome session) is verified by your Instructor or Admin. Complete items O-2 through O-9 below.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#0F1B34] bg-white border border-[#E1E7F1] px-3 py-1 rounded-full w-fit">
              {completedCount} / {totalChecklistItems} completed
            </span>
          </div>

          <div className="divide-y divide-[#E1E7F1]">
            {ORIENTATION_CHECKLIST_ITEMS.map((item) => {
              const isItemDone = Boolean(checklistState[item.code] || isCompleted);
              const isLockedForStudent = Boolean(item.instructorOnly && !canVerifyInstructorOnly);

              return (
                <div
                  key={item.code}
                  className={cn(
                    "px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors",
                    isLockedForStudent ? "bg-slate-50/70" : "hover:bg-slate-50/40"
                  )}
                >
                  <label
                    className={cn(
                      "flex items-start gap-3 flex-1 min-w-0 select-none",
                      isLockedForStudent || isCompleted ? "cursor-not-allowed" : "cursor-pointer"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isItemDone}
                      disabled={
                        isLockedForStudent ||
                        isCompleted ||
                        updateItemMutation.isPending ||
                        !selectedCohortId
                      }
                      onChange={(e) =>
                        handleToggleChecklistItem(
                          item.code,
                          e.target.checked,
                          item.instructorOnly
                        )
                      }
                      className="mt-0.5 rounded border-[#CBD5E1] text-[#2B5E9C] focus:ring-[#2B5E9C] w-4 h-4 disabled:opacity-60"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-[#0F1B34] border border-slate-200">
                          {item.code}
                        </span>
                        <span className="text-xs sm:text-sm font-semibold text-[#0F1B34]">
                          {item.title}
                        </span>
                        {item.instructorOnly ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            <Lock className="w-2.5 h-2.5" /> Instructor / Admin Only
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                            Student Item
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5A6B8C] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </label>

                  <div className="flex items-center gap-2 shrink-0 ml-7 sm:ml-0">
                    {item.code === "O-1" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIsVideoModalOpen(true)}
                        className="h-8 px-3 rounded-lg text-[11px] font-semibold text-[#0F1B34] bg-white border-[#E1E7F1] hover:bg-slate-50"
                      >
                        <Play className="w-3 h-3 mr-1 text-[#5A6B8C]" /> Recording
                      </Button>
                    )}
                    {item.code === "O-3" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setTourStep(1);
                          setIsTourModalOpen(true);
                        }}
                        className="h-8 px-3 rounded-lg text-[11px] font-semibold text-[#0F1B34] bg-white border-[#E1E7F1] hover:bg-slate-50"
                      >
                        <Sparkles className="w-3 h-3 mr-1 text-[#2B5E9C]" /> Tour
                      </Button>
                    )}
                    {item.code === "O-5" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIsNetiquetteModalOpen(true)}
                        className="h-8 px-3 rounded-lg text-[11px] font-semibold text-[#0F1B34] bg-white border-[#E1E7F1] hover:bg-slate-50"
                      >
                        <FileText className="w-3 h-3 mr-1 text-[#6D28D9]" /> Policy
                      </Button>
                    )}
                    <span
                      className={cn(
                        "text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 border",
                        isItemDone
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : isLockedForStudent
                          ? "bg-slate-100 text-slate-600 border-slate-200"
                          : "bg-blue-50 text-blue-700 border-blue-200"
                      )}
                    >
                      {isItemDone ? "Verified" : isLockedForStudent ? "Awaiting Faculty" : "Pending"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── V2 Footer Notice Banner (Exact V2 Design) ── */}
        <div className="bg-white rounded-2xl border border-[#E1E7F1] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#2B5E9C] flex items-center justify-center shrink-0">
              <Info className="w-4 h-4" />
            </div>
            <p className="text-xs text-[#0F1B34] leading-relaxed">
              <span className="font-bold text-[#0F1B34]">Non-credit prerequisite.</span>{" "}
              <span className="text-[#5A6B8C]">
                Orientation doesn't affect your grade, but lessons stay locked until all three items are acknowledged.
              </span>
            </p>
          </div>

          <Link
            to={`/admissions?cohortId=${selectedCohortId}`}
            className="text-xs font-semibold text-[#2B5E9C] hover:text-[#204777] hover:underline inline-flex items-center gap-1 shrink-0 ml-10 sm:ml-0"
          >
            Learn more <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* ── Bottom Submit Bar (Sticky/Fixed at bottom when incomplete) ── */}
        {!isCompleted && (
          <div className="bg-white rounded-2xl border border-[#E1E7F1] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h4 className="text-sm font-semibold text-[#0F1B34] font-heading">
                Ready to confirm orientation?
              </h4>
              <p className="text-xs text-[#5A6B8C]">
                {allChecked
                  ? "All 9 requirements (O-1 through O-9) are verified. Submit to unlock Unit 1+ lessons immediately."
                  : allStudentItemsChecked && !checklistState["O-1"]
                  ? "You've completed O-2 through O-9. Your instructor or admin must verify O-1 (Welcome session) before unlocking."
                  : `${totalChecklistItems - completedCount} item${totalChecklistItems - completedCount === 1 ? "" : "s"} still require completion.`}
              </p>
            </div>

            <Button
              type="button"
              onClick={() => handleSubmit()}
              disabled={!allChecked || completeMutation.isPending || statusLoading}
              className={cn(
                "h-10 px-6 rounded-xl text-xs font-semibold shadow-2xs transition-all cursor-pointer shrink-0",
                allChecked
                  ? "bg-[#F16A1C] hover:bg-[#D95507] text-white"
                  : "bg-slate-200 text-slate-500 cursor-not-allowed"
              )}
            >
              {completeMutation.isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                  Recording Verification...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                  Confirm &amp; Unlock Curriculum
                </>
              )}
            </Button>
          </div>
        )}

        {/* ──────────────────────────────────────────────────────────
            MODAL 1: Live Cohort Orientation Video Recording
        ────────────────────────────────────────────────────────── */}
        <Dialog open={isVideoModalOpen} onOpenChange={setIsVideoModalOpen}>
          <DialogContent className="max-w-2xl p-6 rounded-2xl">
            <DialogTitle className="text-base font-semibold text-[#0F1B34] font-heading flex items-center gap-2">
              <Play className="w-4 h-4 text-[#0183C7]" />
              Cohort Kickoff &amp; Orientation Session
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6B8C]">
              {currentCohort?.name || "CNA Cohort"} · Recorded faculty orientation
            </DialogDescription>

            <div className="space-y-4 my-2">
              {/* Video Player Display */}
              <div className="aspect-video w-full rounded-xl bg-slate-900 flex flex-col items-center justify-center text-white relative overflow-hidden group">
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="w-14 h-14 rounded-full bg-[#0183C7] hover:bg-[#0284C7] text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform cursor-pointer z-10">
                  <Play className="w-6 h-6 ml-1" />
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs z-10 text-white/90 font-medium">
                  <span>Aliko Academy · Orientation &amp; Program Syllabus Overview</span>
                  <span>42:15</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-[#E1E7F1] rounded-xl p-3 text-xs text-[#5A6B8C] space-y-1">
                <span className="font-semibold text-[#0F1B34] block">Key Agenda Items Covered:</span>
                <p>1. Program prerequisites, background check and TB clearance deadlines.</p>
                <p>2. Attendance expectations: 100% attendance required under WAC 246-841A.</p>
                <p>3. Skills lab schedule and clinical rotation partner health systems.</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E1E7F1]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsVideoModalOpen(false)}
                className="rounded-xl text-xs font-semibold"
              >
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setIsVideoModalOpen(false);
                }}
                className="bg-[#2B5E9C] hover:bg-[#204777] text-white text-xs font-semibold rounded-xl"
              >
                <Check className="w-3.5 h-3.5 mr-1.5" />
                Done Watching
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ──────────────────────────────────────────────────────────
            MODAL 2: Interactive Platform Walkthrough Tour
        ────────────────────────────────────────────────────────── */}
        <Dialog open={isTourModalOpen} onOpenChange={setIsTourModalOpen}>
          <DialogContent className="max-w-xl p-6 rounded-2xl">
            <DialogTitle className="text-base font-semibold text-[#0F1B34] font-heading flex items-center gap-2">
              <MonitorCheck className="w-4 h-4 text-[#0183C7]" />
              Platform Navigation Walkthrough (Step {tourStep} of 4)
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6B8C]">
              Learn how to navigate lessons, check-in for seat-time, and submit assignments.
            </DialogDescription>

            <div className="space-y-4 my-2">
              {tourStep === 1 && (
                <div className="space-y-3 p-4 rounded-xl bg-sky-50/50 border border-sky-100">
                  <h4 className="text-sm font-semibold text-[#0F1B34]">1. Accessing Courses &amp; Lessons</h4>
                  <p className="text-xs text-[#5A6B8C] leading-relaxed">
                    Navigate to <strong>My Learning</strong> from the sidebar. Each course is organized into sequential modules and chapters. Lessons unlock automatically as you complete prerequisites.
                  </p>
                </div>
              )}

              {tourStep === 2 && (
                <div className="space-y-3 p-4 rounded-xl bg-sky-50/50 border border-sky-100">
                  <h4 className="text-sm font-semibold text-[#0F1B34]">2. Active Seat-Time &amp; WABON Compliance</h4>
                  <p className="text-xs text-[#5A6B8C] leading-relaxed">
                    Under Washington State WAC regulations, active seat-time is measured while interacting with curriculum materials. Avoid leaving lesson pages idle. Periodic engagement check-ins ensure your hours are certified.
                  </p>
                </div>
              )}

              {tourStep === 3 && (
                <div className="space-y-3 p-4 rounded-xl bg-sky-50/50 border border-sky-100">
                  <h4 className="text-sm font-semibold text-[#0F1B34]">3. Quizzes, Grades &amp; Knowledge Checks</h4>
                  <p className="text-xs text-[#5A6B8C] leading-relaxed">
                    End-of-chapter quizzes require an 80% passing score to advance. You can retake practice assessments, and grades sync immediately with your instructor's census roster.
                  </p>
                </div>
              )}

              {tourStep === 4 && (
                <div className="space-y-3 p-4 rounded-xl bg-sky-50/50 border border-sky-100">
                  <h4 className="text-sm font-semibold text-[#0F1B34]">4. Messaging &amp; Instructor Support</h4>
                  <p className="text-xs text-[#5A6B8C] leading-relaxed">
                    Use the <strong>Chat</strong> and <strong>Support Desk</strong> channels to communicate directly with your primary instructor and cohort peers.
                  </p>
                </div>
              )}

              {/* Step indicator dots */}
              <div className="flex items-center justify-center gap-2 pt-2">
                {[1, 2, 3, 4].map((s) => (
                  <div
                    key={s}
                    className={cn(
                      "w-2.5 h-2.5 rounded-full transition-all",
                      tourStep === s ? "bg-[#0183C7] w-6" : "bg-slate-200"
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E1E7F1]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={tourStep === 1}
                onClick={() => setTourStep((prev) => Math.max(1, prev - 1))}
                className="rounded-xl text-xs font-semibold"
              >
                Previous
              </Button>

              {tourStep < 4 ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setTourStep((prev) => Math.min(4, prev + 1))}
                  className="bg-[#0183C7] hover:bg-[#0284C7] text-white text-xs font-semibold rounded-xl"
                >
                  Next Step <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    handleToggleChecklistItem("O-3", true);
                    setIsTourModalOpen(false);
                    toast.success("Platform tutorial acknowledged (O-3)");
                  }}
                  className="bg-[#2B5E9C] hover:bg-[#204777] text-white text-xs font-semibold rounded-xl"
                >
                  <Check className="w-3.5 h-3.5 mr-1" />
                  Complete Walkthrough
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* ──────────────────────────────────────────────────────────
            MODAL 3: Netiquette & Academic Integrity Policy
        ────────────────────────────────────────────────────────── */}
        <Dialog open={isNetiquetteModalOpen} onOpenChange={setIsNetiquetteModalOpen}>
          <DialogContent className="max-w-2xl p-6 rounded-2xl">
            <DialogTitle className="text-base font-semibold text-[#0F1B34] font-heading flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#7C3AED]" />
              Healthcare Netiquette &amp; Academic Honesty Policy
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6B8C]">
              Review the statutory and ethical standards governing clinical student conduct.
            </DialogDescription>

            <div className="space-y-3.5 my-2 max-h-96 overflow-y-auto pr-2 text-xs text-[#5A6B8C]">
              <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-100 space-y-1">
                <span className="font-semibold text-[#0F1B34] block">1. HIPAA &amp; Patient Confidentiality</span>
                <p>
                  No protected health information (PHI), patient identifiers, or real clinical scenarios containing identifying details may ever be posted, shared, or recorded on online platforms or discussion forums.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-100 space-y-1">
                <span className="font-semibold text-[#0F1B34] block">2. Professional Online Communication</span>
                <p>
                  Maintain respectful, courteous, and culturally competent communication with peers, faculty, and clinical lab partners. Discriminatory, harassing, or abusive language will result in immediate administrative review.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-100 space-y-1">
                <span className="font-semibold text-[#0F1B34] block">3. Academic Integrity &amp; Authentic Work</span>
                <p>
                  All submitted quiz responses, written case reflections, and skills documentation must represent your own authentic effort. Plagiarism, unauthorized collaboration, or falsification of training records is grounds for dismissal.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E1E7F1]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsNetiquetteModalOpen(false)}
                className="rounded-xl text-xs font-semibold"
              >
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  handleToggleChecklistItem("O-5", true);
                  setIsNetiquetteModalOpen(false);
                  toast.success("Netiquette & integrity pledge acknowledged (O-5)");
                }}
                className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold rounded-xl"
              >
                <Check className="w-3.5 h-3.5 mr-1.5" />
                I Agree &amp; Acknowledge Pledge
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  </StudentLayout>
);
};

export default OrientationChecklistPage;
