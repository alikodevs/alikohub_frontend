import React, { useEffect, useMemo, useState } from "react";
import StudentLayout from "@/features/student/components/StudentLayout";
import InstructorLayout from "@/features/instructor/components/InstructorLayout";
import { usePortalMode } from "@/features/auth/hooks/useAuth";
import { useEnrollments } from "@/hooks/useAcademy";
import { useInstructorCohortsList } from "@/features/rubric/hooks/useSeatTime";
import {
  useMyEvaluationSurvey,
  useCohortEvaluations,
  useSubmitEvaluationMutation,
} from "@/features/rubric/hooks/useEvaluations";
import {
  Star,
  Loader2,
  MessageSquareText,
  CheckCircle2,
  MessageSquare,
  BarChart3,
  Inbox,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

// ── Rating Star Selector ──────────────────────────────────────────────────
const RatingInput: React.FC<{
  label: string;
  description: string;
  value: number;
  onChange: (val: number) => void;
}> = ({ label, description, value, onChange }) => (
  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
    <div>
      <span className="text-sm font-semibold text-[#0F1B34] block">{label}</span>
      <span className="text-xs text-slate-500">{description}</span>
    </div>
    <div className="flex items-center gap-2 pt-1">
      {[1, 2, 3, 4, 5].map((score) => (
        <button
          key={score}
          type="button"
          onClick={() => onChange(score)}
          className={cn(
            "flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all",
            value === score
              ? "bg-[#FF9147] text-white border-[#FF9147] shadow-2xs"
              : value > score
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
          )}
        >
          <Star className={cn("w-3.5 h-3.5", value >= score ? "fill-current" : "")} />
          {score}
        </button>
      ))}
    </div>
  </div>
);

// ── Main Page Component ───────────────────────────────────────────────────
export const ProgramEvaluationsPage: React.FC = () => {
  const { isInstructorView } = usePortalMode();
  const { data: enrollments = [] } = useEnrollments();
  const { data: staffCohorts = [] } = useInstructorCohortsList(isInstructorView);

  const studentCohorts = useMemo(
    () =>
      enrollments
        .filter((e: any) => Boolean(e.cohortId || e.cohort?.id))
        .map((e: any) => ({
          id: Number(e.cohortId || e.cohort?.id),
          name: `${e.course?.title || "Course"} · ${e.cohort?.name || `Cohort #${e.cohortId}`}`,
          courseTitle: e.course?.title || "Course",
        })),
    [enrollments],
  );

  const cohortOptions = isInstructorView ? staffCohorts : studentCohorts;
  const [selectedCohortId, setSelectedCohortId] = useState<string>("");

  const activeCohortId = useMemo(() => {
    if (selectedCohortId) return selectedCohortId;
    if (cohortOptions.length > 0) return String(cohortOptions[0].id);
    return "";
  }, [selectedCohortId, cohortOptions]);

  const activeCourseName = useMemo(() => {
    const found = studentCohorts.find((c) => String(c.id) === activeCohortId);
    return found?.courseTitle || found?.name || "Program";
  }, [studentCohorts, activeCohortId]);

  // Student queries & form state (Backend as source of truth)
  const { data: mySurvey, isLoading: isMyLoading } = useMyEvaluationSurvey(
    !isInstructorView ? activeCohortId : null,
  );
  const submitMutation = useSubmitEvaluationMutation();

  const [courseRating, setCourseRating] = useState(5);
  const [platformRating, setPlatformRating] = useState(5);
  const [instructorRating, setInstructorRating] = useState(5);
  const [comments, setComments] = useState("");

  useEffect(() => {
    if (mySurvey) {
      setCourseRating(mySurvey.courseRating || 5);
      setPlatformRating(mySurvey.platformRating || 5);
      setInstructorRating(mySurvey.instructorRating || 5);
      setComments(mySurvey.comments || "");
    } else {
      setCourseRating(5);
      setPlatformRating(5);
      setInstructorRating(5);
      setComments("");
    }
  }, [mySurvey, activeCohortId]);

  // Cohort metrics query
  const { data: cohortMetrics, isLoading: isMetricsLoading } = useCohortEvaluations(
    activeCohortId,
    Boolean(activeCohortId),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCohortId) return;
    await submitMutation.mutateAsync({
      cohortId: Number(activeCohortId),
      courseRating,
      platformRating,
      instructorRating,
      comments: comments.trim() || undefined,
    });
  };

  const inner = (
    <div className="min-h-screen bg-[#F2F5FB] py-6 sm:py-8">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

        {/* ── Top Header Bar (Matching Admissions Clearance Page Title & Dropdown) ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 min-w-0 pr-0 sm:pr-4">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#0F1B34] tracking-tight">
              Program &amp; Platform Evaluations
            </h1>
            <p className="text-xs sm:text-sm text-[#5A6B8C] mt-1 font-normal">
              {isInstructorView
                ? "Student evaluation metrics covering curriculum, LMS platform, and instructor support"
                : "Feedback on course quality, platform usability and instructor experience"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
            {cohortOptions.length > 0 && (
              <div className="relative inline-flex items-center w-full sm:w-auto">
                <select
                  id="cohort-select"
                  aria-label="Select cohort"
                  value={activeCohortId}
                  onChange={(e) => setSelectedCohortId(e.target.value)}
                  className="h-10 pl-4 pr-9 rounded-xl text-xs font-semibold text-[#0F1B34] bg-white border border-[#E1E7F1] hover:bg-slate-50 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#F16A1C] cursor-pointer appearance-none transition-all w-full sm:w-auto sm:max-w-[200px] truncate"
                >
                  {cohortOptions.map((opt: any) => (
                    <option key={opt.id} value={String(opt.id)}>
                      {opt.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#5A6B8C] absolute right-3 pointer-events-none" />
              </div>
            )}
          </div>
        </div>

        {!activeCohortId ? (
          <div className="bg-white rounded-2xl border border-[#E1E7F2] p-12 text-center text-xs text-slate-500 shadow-xs">
            <Inbox className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-600">No active cohort available for evaluations.</p>
          </div>
        ) : !isInstructorView ? (
          /* ── Student View ── */
          <div className="space-y-6">
            {/* ── 1. "Your voice shapes Aliko Academy" Orange Gradient Banner (V1 Page 33) ── */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#FF8A00] to-[#FF5E00] text-white p-6 sm:p-7 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <MessageSquare className="w-5 h-5 text-white" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg sm:text-xl font-heading font-bold text-white tracking-tight">
                      Your voice shapes Aliko Academy
                    </h2>
                    <p className="text-xs sm:text-sm text-white/90 font-normal leading-relaxed">
                      Evaluations are anonymous. Your feedback helps improve course curriculum, platform usability, and instructor guidance.
                    </p>
                  </div>
                </div>

                {mySurvey && (
                  <div className="shrink-0 self-start sm:self-center">
                    <span className="inline-flex items-center gap-1.5 text-xs text-white font-semibold bg-white/20 border border-white/30 px-3.5 py-1.5 rounded-xl">
                      <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                      Submitted{" "}
                      {mySurvey.submittedAt
                        ? format(new Date(mySurvey.submittedAt), "MMM d")
                        : ""}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* ── 2. Student Evaluation Form ── */}
            {isMyLoading ? (
              <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-[#E1E7F2] shadow-xs">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                <p className="text-xs font-medium">Loading your evaluation...</p>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="bg-white rounded-2xl border border-[#E1E7F2] p-6 sm:p-7 space-y-5 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-heading font-bold text-[#0F1B34] tracking-tight">
                      {mySurvey ? "Update Your Evaluation" : "Submit Your Evaluation"}
                    </h2>
                    <p className="text-xs text-slate-500 font-medium mt-0.5 truncate" title={activeCourseName}>
                      {activeCourseName}
                    </p>
                  </div>

                  {mySurvey && (
                    <span className="text-xs text-slate-500 font-medium">
                      Last updated:{" "}
                      {mySurvey.submittedAt
                        ? format(new Date(mySurvey.submittedAt), "MMM d, yyyy")
                        : "on record"}
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <RatingInput
                    label="Course Curriculum & Theory Content"
                    description="Alignment of online lessons, textbook readings, discussions, and quizzes."
                    value={courseRating}
                    onChange={setCourseRating}
                  />

                  <RatingInput
                    label="Online Learning Platform & Technical Reliability"
                    description="LMS navigation, mobile responsiveness, speed, and video player reliability."
                    value={platformRating}
                    onChange={setPlatformRating}
                  />

                  <RatingInput
                    label="Instructor Supervision & Feedback"
                    description="Responsiveness, individualized feedback, skills lab coaching, and clinical guidance."
                    value={instructorRating}
                    onChange={setInstructorRating}
                  />

                  <div className="space-y-1.5 pt-1">
                    <label className="text-xs font-semibold text-slate-800 block">
                      Additional Comments &amp; Suggestions (Optional)
                    </label>
                    <Textarea
                      rows={4}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      placeholder="Share what worked well or how we can strengthen future cohorts..."
                      className="text-xs rounded-xl border-slate-200"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-100">
                  <Button
                    type="submit"
                    disabled={submitMutation.isPending || !activeCohortId}
                    className="bg-[#FF9147] hover:bg-[#F25C05] text-white font-semibold text-xs h-10 rounded-xl shadow-xs px-6 transition-all"
                  >
                    {submitMutation.isPending && (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    )}
                    {mySurvey ? "Update Program Evaluation" : "Submit Program Evaluation"}
                  </Button>
                </div>
              </form>
            )}

            {/* ── 3. Real Cohort Average Ratings (Rendered only when real cohort data exists) ── */}
            {cohortMetrics && cohortMetrics.totalSurveys > 0 && (
              <div className="bg-white rounded-2xl border border-[#E1E7F2] p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-heading font-bold text-[#0F1B34] tracking-tight">
                      What students said · Cohort results
                    </h2>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Average ratings from {cohortMetrics.totalSurveys} submitted evaluation{cohortMetrics.totalSurveys > 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-slate-500 font-medium">
                    <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
                    <span>Real-time cohort aggregate</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Course Content Quality */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">Course content quality</span>
                      <span className="font-bold text-[#0F1B34] flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-[#EA8A00] text-[#EA8A00]" />
                        {Number(cohortMetrics.averageCourseRating || 0).toFixed(1)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#10B981] transition-all"
                        style={{
                          width: `${Math.min(100, Math.round(((cohortMetrics.averageCourseRating || 0) / 5) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Platform Ease of Use */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">Platform ease of use</span>
                      <span className="font-bold text-[#0F1B34] flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-[#EA8A00] text-[#EA8A00]" />
                        {Number(cohortMetrics.averagePlatformRating || 0).toFixed(1)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0284C7] transition-all"
                        style={{
                          width: `${Math.min(100, Math.round(((cohortMetrics.averagePlatformRating || 0) / 5) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Instructor Support */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">Instructor support</span>
                      <span className="font-bold text-[#0F1B34] flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-[#EA8A00] text-[#EA8A00]" />
                        {Number(cohortMetrics.averageInstructorRating || 0).toFixed(1)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#7C3AED] transition-all"
                        style={{
                          width: `${Math.min(100, Math.round(((cohortMetrics.averageInstructorRating || 0) / 5) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ── Instructor / Auditor View ── */
          <div className="space-y-6">
            {isMetricsLoading ? (
              <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-[#E1E7F2] shadow-xs">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                <p className="text-xs font-medium">Loading cohort evaluation metrics...</p>
              </div>
            ) : (
              <>
                {/* 4 Vivid KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl border border-[#E1E7F2] p-4 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Total Surveys
                    </span>
                    <div className="text-2xl font-heading font-bold text-[#0F1B34] mt-1">
                      {cohortMetrics?.totalSurveys ?? 0}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E1E7F2] p-4 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Avg Course Rating
                    </span>
                    <div className="text-2xl font-heading font-bold text-emerald-600 mt-1">
                      {Number(cohortMetrics?.averageCourseRating ?? 0).toFixed(1)}{" "}
                      <span className="text-xs text-slate-400 font-normal">/ 5</span>
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E1E7F2] p-4 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Avg Platform Rating
                    </span>
                    <div className="text-2xl font-heading font-bold text-sky-600 mt-1">
                      {Number(cohortMetrics?.averagePlatformRating ?? 0).toFixed(1)}{" "}
                      <span className="text-xs text-slate-400 font-normal">/ 5</span>
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E1E7F2] p-4 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Avg Instructor Rating
                    </span>
                    <div className="text-2xl font-heading font-bold text-amber-600 mt-1">
                      {Number(cohortMetrics?.averageInstructorRating ?? 0).toFixed(1)}{" "}
                      <span className="text-xs text-slate-400 font-normal">/ 5</span>
                    </div>
                  </div>
                </div>

                {/* Submitted Cohort Surveys */}
                <div className="bg-white rounded-2xl border border-[#E1E7F2] p-6 space-y-4 shadow-xs">
                  <h2 className="text-sm font-heading font-semibold text-[#0F1B34] flex items-center gap-2">
                    <MessageSquareText className="w-4 h-4 text-primary" />
                    Submitted Cohort Surveys
                  </h2>
                  {cohortMetrics?.surveys?.length ? (
                    <div className="space-y-3">
                      {cohortMetrics.surveys.map((s) => (
                        <div
                          key={s.id}
                          className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="bg-white">
                                Course: {s.courseRating}/5
                              </Badge>
                              <Badge variant="outline" className="bg-white">
                                Platform: {s.platformRating}/5
                              </Badge>
                              <Badge variant="outline" className="bg-white">
                                Instructor: {s.instructorRating}/5
                              </Badge>
                            </div>
                            <span className="text-[11px] text-slate-400 font-medium">
                              {s.submittedAt
                                ? format(new Date(s.submittedAt), "MMM d, yyyy")
                                : ""}
                            </span>
                          </div>
                          {s.comments && (
                            <p className="text-xs text-slate-700 leading-relaxed italic">
                              &ldquo;{s.comments}&rdquo;
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      No evaluation surveys submitted yet for this cohort.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

      </div>
    </div>
  );

  return isInstructorView ? (
    <InstructorLayout>{inner}</InstructorLayout>
  ) : (
    <StudentLayout>{inner}</StudentLayout>
  );
};

export default ProgramEvaluationsPage;
