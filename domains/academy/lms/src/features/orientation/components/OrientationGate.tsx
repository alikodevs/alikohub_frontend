import React from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { useUser, usePortalMode } from "@/features/auth/hooks/useAuth";
import { useEnrollments, useCourseDetails, isHealthCourse } from "@/hooks/useAcademy";
import { useOrientationStatus } from "../hooks/useOrientation";
import {
  countCompletedOrientationItems,
  extractOrientationChecklistMap,
  getTotalOrientationItemsCount,
} from "../utils";
import { useMyAdmissionsApplication } from "@/features/admissions/hooks/useAdmissions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Lock,
  GraduationCap,
  ShieldAlert,
  ArrowRight,
  RefreshCw,
  Loader2,
  LayoutDashboard,
} from "lucide-react";

interface OrientationGateProps {
  children: React.ReactNode;
}

export const OrientationGate: React.FC<OrientationGateProps> = ({ children }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: user, isLoading: userLoading } = useUser();
  const { isAuditor } = usePortalMode();
  const { data: enrollments, isLoading: enrollmentsLoading } = useEnrollments();
  const { data: course, isLoading: courseLoading } = useCourseDetails(id || "");

  // Instructor, Admin, and Commission Auditor bypass student orientation gating
  const isPrivileged =
    isAuditor ||
    user?.academyRole === "INSTRUCTOR" ||
    user?.academyActiveRole === "INSTRUCTOR" ||
    user?.academyRole === "COMMISSION_AUDITOR" ||
    user?.academyActiveRole === "COMMISSION_AUDITOR" ||
    user?.globalRole === "ADMIN" ||
    user?.academyRole === "ADMIN";

  // Find enrollment for this course
  const enrollment = React.useMemo(() => {
    if (!enrollments || !id) return null;
    return enrollments.find(
      (e: any) =>
        String(e.courseId) === String(id) ||
        String(e.course?.id) === String(id) ||
        String(e.id) === String(id)
    );
  }, [enrollments, id]);

  const isHealth = React.useMemo(() => {
    const targetCourse = course || enrollment?.course || enrollment?.cohort?.course;
    return isHealthCourse(targetCourse);
  }, [course, enrollment]);

  const hasModuleZero = React.useMemo(() => {
    return Boolean(
      course?.modules?.some(
        (m: any) => m.unitNumber === 0 || m.order === 0 || /orientation/i.test(m.title || "")
      )
    );
  }, [course?.modules]);

  const rawCohortId = enrollment?.cohortId || enrollment?.cohort?.id;
  const cohortId = rawCohortId ? Number(rawCohortId) : null;

  // Check orientation status & signed agreement only for HEALTH courses
  const {
    data: status,
    isLoading: statusLoading,
    isError,
    refetch,
  } = useOrientationStatus(isPrivileged || !isHealth || !cohortId ? null : cohortId);

  const {
    data: myApplication,
    isLoading: appLoading,
  } = useMyAdmissionsApplication(isPrivileged || !isHealth || !cohortId ? null : cohortId);

  if (userLoading || (courseLoading && !isPrivileged) || (enrollmentsLoading && !isPrivileged)) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-white space-y-4">
        <Loader2 className="w-9 h-9 animate-spin text-blue-500" />
        <p className="text-sm font-semibold text-slate-300">
          Loading learning environment...
        </p>
      </div>
    );
  }

  // Instructors, admins, and GENERAL (non-HEALTH) courses bypass WABON orientation gating
  if (isPrivileged || !isHealth) {
    return <>{children}</>;
  }

  // If status is loading
  if (statusLoading || appLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-white space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
        <div className="text-center space-y-1">
          <p className="text-sm font-bold text-slate-200">
            Verifying WABON Orientation Compliance...
          </p>
          <p className="text-xs text-slate-400">
            Checking prerequisite completion status for Cohort #{cohortId}
          </p>
        </div>
      </div>
    );
  }

  // If error checking status
  if (isError) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-white">
              Compliance Verification Error
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Unable to verify your orientation prerequisite status.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700 text-xs font-bold rounded-xl h-10 px-4"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Retry Check
            </Button>
            <Button
              size="sm"
              onClick={() =>
                navigate(`/orientation?cohortId=${cohortId}&redirect=${encodeURIComponent(location.pathname)}`)
              }
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl h-10 px-5"
            >
              Go to Orientation
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isOrientationDone = Boolean(status?.orientationCompleted);
  const orientationCount = countCompletedOrientationItems(status);
  const orientationTotal = getTotalOrientationItemsCount(status);
  const orientationMap = extractOrientationChecklistMap(status);
  const isAgreementDone = Boolean(
    myApplication?.agreementSigned ||
      myApplication?.agreementSignedAt ||
      myApplication?.agreementSignatureUrl ||
      myApplication?.agreementSignature
  );
  const isAdmissionsApproved =
    String(myApplication?.status || "").toUpperCase() === "APPROVED";

  // For HEALTH courses with Module 0, allow entering LessonView so Module 0 stays accessible
  // while LessonView itself locks Unit 1+ lessons until admissions, orientation, & agreement are complete.
  if (
    (!cohortId || !isOrientationDone || !isAgreementDone || !isAdmissionsApproved) &&
    !hasModuleZero
  ) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-center space-y-6 shadow-2xl relative overflow-hidden">
          {/* Subtle glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

          {/* Badge & Lock Icon */}
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
              <Lock className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <Badge
                variant="outline"
                className="bg-amber-500/10 text-amber-400 border-amber-500/30 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5"
              >
                Prerequisite Incomplete
              </Badge>
              <h2 className="text-xl font-bold text-white tracking-tight">
                WABON Orientation &amp; Agreement Required
              </h2>
            </div>
          </div>

          {/* Explanation */}
          <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 text-left text-xs text-slate-300 space-y-2 leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-amber-400">
              <GraduationCap className="w-4 h-4" />
              <span>Mandatory Program Prerequisites</span>
            </div>
            <p>
              Access to Unit 1+ curriculum and lessons is locked until both your mandatory
              orientation checklist and signed enrollment agreement are complete.
            </p>
            <div className="space-y-1 pt-1 border-t border-slate-700/50 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Orientation Checklist:</span>
                <span className={isOrientationDone ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
                  {isOrientationDone
                    ? "Completed"
                    : orientationCount > 0
                      ? `${orientationCount}${orientationTotal > 0 ? `/${orientationTotal}` : ""} verified${!orientationMap["O-1"] && orientationTotal > 0 && orientationCount >= orientationTotal - 1 ? " (awaiting O-1)" : ""}`
                      : "Incomplete"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Admissions Clearance:</span>
                <span className={isAdmissionsApproved ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
                  {isAdmissionsApproved ? "Approved" : myApplication?.status || "Not Approved"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Enrollment Agreement:</span>
                <span className={isAgreementDone ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
                  {isAgreementDone ? "Signed" : "Not Signed"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Assigned Cohort:</span>
                <span className="font-semibold text-white">
                  {cohortId ? `Cohort #${cohortId}` : "Not Assigned"}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => navigate("/dashboard")}
              className="w-full sm:w-auto bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white text-xs font-bold rounded-xl h-11 px-5"
            >
              <LayoutDashboard className="w-4 h-4 mr-2" /> Dashboard
            </Button>
            {(!isAgreementDone || !isAdmissionsApproved) && (
              <Button
                variant="outline"
                onClick={() =>
                  navigate(cohortId ? `/admissions?cohortId=${cohortId}` : "/admissions")
                }
                className="w-full sm:w-auto bg-slate-800 border-amber-500/40 text-amber-300 hover:bg-slate-700 text-xs font-bold rounded-xl h-11 px-5"
              >
                {!isAgreementDone ? "Sign Agreement" : "Admissions Clearance"}
              </Button>
            )}
            {!isOrientationDone && cohortId && (
              <Button
                onClick={() =>
                  navigate(
                    `/orientation?cohortId=${cohortId}&redirect=${encodeURIComponent(location.pathname)}`
                  )
                }
                className="w-full sm:flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl h-11 px-6 shadow-lg shadow-blue-600/25"
              >
                Complete Orientation <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // All clear! Render child lesson view
  return <>{children}</>;
};

export default OrientationGate;
