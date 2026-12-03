import { useMemo } from "react";
import InstructorLayout from "@/features/instructor/components/InstructorLayout";
import {
  Users,
  BookOpen,
  PlusCircle,
  FileText,
  PlayCircle,
  BellRing,
  Star,
  Award,
  AlertCircle,
  RotateCcw,
  Stethoscope,
  Building2,
  GraduationCap,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useInstructorStats,
  useInstructorCourses,
  useHealthInstructorDashboard,
  useHealthGradingQueue,
  isHealthCourse,
} from "@/hooks/useAcademy";
import { usePortalMode } from "@/features/auth/hooks/useAuth";
import { Link } from "react-router-dom";
import { normalizeStorageUrl } from "@/lib/mediaUrl";
import { isForbiddenError } from "@/lib/utils";

const InstructorDashboard = () => {
  const { isAuditor } = usePortalMode();
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    error: statsErrorObj,
    refetch: refetchStats,
  } = useInstructorStats();
  const {
    data: coursesData,
    isLoading: coursesLoading,
    isError: coursesError,
    error: coursesErrorObj,
    refetch: refetchCourses,
  } = useInstructorCourses({ pageSize: 3 });
  const { data: allInstructorCourses } = useInstructorCourses();

  const hasHealthCourse = useMemo(() => {
    const list = allInstructorCourses?.courses ?? coursesData?.courses;
    return list?.some((c: any) => isHealthCourse(c)) ?? false;
  }, [allInstructorCourses, coursesData]);

  const { data: healthConsole } = useHealthInstructorDashboard(hasHealthCourse);
  const { data: gradingQueue } = useHealthGradingQueue(hasHealthCourse);

  const pendingGradingCount = useMemo(() => {
    if (Array.isArray(gradingQueue)) return gradingQueue.length;
    if (Array.isArray(gradingQueue?.items)) return gradingQueue.items.length;
    return (
      gradingQueue?.total ??
      healthConsole?.pendingGradingCount ??
      healthConsole?.gradingQueueCount ??
      0
    );
  }, [gradingQueue, healthConsole]);

  const instructorStats =
    (stats as any)?.stats || (stats as any)?.data || stats;

  const statCards = [
    {
      label: "Total Students",
      value: instructorStats?.totalStudents || 0,
      icon: Users,
      color: "text-[#0A65A0]",
      bg: "bg-[#EAF3F9]",
    },
    {
      label: "All Courses",
      value: instructorStats?.totalCourses || 0,
      icon: BookOpen,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: "Avg Rating",
      value: instructorStats?.averageRating?.toFixed(1) || "0.0",
      icon: Star,
      color: "text-[#D77510]",
      bg: "bg-[#FFF2E3]",
    },
    {
      label: "Experience",
      value: `${instructorStats?.yearsOfExperience || 0} Years`,
      icon: Award,
      color: "text-[#0A65A0]",
      bg: "bg-[#EAF3F9]",
    },
  ];

  return (
    <InstructorLayout>
      <div className="w-full max-w-7xl px-6 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
        {(statsError || coursesError) && (() => {
          const isForbidden =
            isForbiddenError(statsErrorObj) || isForbiddenError(coursesErrorObj);
          return isForbidden ? (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-2xl gap-3">
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-amber-900">
                    {isAuditor
                      ? "Read-only reviewer view: instructor metrics restricted"
                      : "Access restricted for your current role"}
                  </p>
                  <p className="text-xs text-amber-700">
                    Your current role does not have permission to view instructor-only dashboard metrics or course management endpoints.
                  </p>
                </div>
              </div>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="gap-2 border-amber-300 text-amber-800 hover:bg-amber-100 shrink-0 rounded-full font-medium"
              >
                <Link to={isAuditor ? "/health/reviewer/overview" : "/dashboard"}>
                  {isAuditor ? "Back to Reviewer Portal" : "Back to Dashboard"}
                </Link>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-red-50 border border-red-200 rounded-2xl gap-3">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-red-800">
                    Failed to load dashboard data
                  </p>
                  <p className="text-xs text-red-600">
                    Some metrics or course information could not be retrieved from the server.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  refetchStats();
                  refetchCourses();
                }}
                className="gap-2 border-red-300 text-red-700 hover:bg-red-100 shrink-0 rounded-full font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retry
              </Button>
            </div>
          );
        })()}

        {/* ── Instructor Console Banner ── */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 md:p-8 border border-[#E2E8F0] shadow-sm bg-white"
        >
          {/* Soft warm glow top-right */}
          <div
            className="absolute top-0 right-0 w-80 h-80 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse at top right, rgba(254,215,170,0.3) 0%, rgba(253,230,138,0.15) 35%, transparent 70%)",
            }}
          />

          <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="text-[#5a6e8c] text-[11px] font-medium uppercase tracking-widest">
                Instructor Dashboard
              </p>
              <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#081831] leading-tight">
                Instructor Console
              </h1>
              <p className="text-slate-600 text-sm leading-relaxed">
                Manage your curriculum, track student progress, and analyze your
                performance all in one place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button
                asChild
                variant="outline"
                className="border-slate-300 text-slate-700 hover:bg-white bg-white/80 font-medium rounded-full px-5 py-2.5 text-sm"
              >
                <Link to="/instructor/analytics">View Analytics</Link>
              </Button>
              <Button
                asChild
                className="gap-2 bg-primary hover:bg-[#084B78] text-primary-foreground font-medium text-sm rounded-full px-6 py-2.5 shadow-sm border-0"
              >
                <Link to="/instructor/courses/new">
                  <PlusCircle className="w-4 h-4" /> Create New Course
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {statCards.map((stat) => (
            <div
              key={stat.label}
              className="bg-white p-6 rounded-xl border border-border shadow-sm"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2 rounded-lg ${stat.bg}`}>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </div>
              </div>
              <p className="text-xl font-semibold text-slate-900">{stat.value}</p>
              <p className="text-sm text-slate-500 font-medium">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Courses */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-heading font-semibold text-slate-900">
                Your Recent Courses
              </h2>
              <Link
                to="/instructor/courses"
                className="text-sm font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </div>

            <div className="space-y-4">
              {coursesLoading ? (
                <div className="animate-pulse space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-24 bg-slate-200 rounded-lg" />
                  ))}
                </div>
              ) : !coursesData?.courses || coursesData.courses.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300">
                  <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-slate-900">
                    No courses yet
                  </h3>
                  <p className="text-slate-500 mb-6">
                    Start your journey as an instructor by creating your first
                    course.
                  </p>
                  <Button asChild>
                    <Link to="/instructor/courses/new">Create Course</Link>
                  </Button>
                </div>
              ) : (
                coursesData?.courses.map((course) => (
                  <div
                    key={course.id}
                    className="bg-white rounded-xl border border-border p-4 hover:shadow-md transition-shadow group"
                  >
                    <div className="flex gap-4">
                      <div className="w-32 h-20 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                        {course.thumbnail ? (
                          <img
                            src={normalizeStorageUrl(course.thumbnail)}
                            alt={course.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <PlayCircle className="w-8 h-8 text-slate-300" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className={`text-[10px] font-medium uppercase px-2 py-0.5 rounded-full ${
                              course.status === "PUBLISHED"
                                ? "bg-emerald-50 text-emerald-600"
                                : course.status === "PENDING"
                                  ? "bg-amber-50 text-amber-600"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {course.status}
                          </span>
                          <span className="text-xs text-slate-400">
                            • {course.enrolledCount || 0} students
                          </span>
                        </div>
                        <h3 className="text-base font-medium text-slate-900 truncate group-hover:text-primary transition-colors">
                          {course.title}
                        </h3>
                        <div className="flex items-center gap-4 mt-2">
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <BookOpen className="w-3.5 h-3.5" />{" "}
                            {course.modulesCount || 0} Modules
                          </div>
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Users className="w-3.5 h-3.5" />{" "}
                            {course.enrolledCount || 0} Enrolled
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col justify-center">
                        <Button variant="ghost" size="sm" asChild className="font-medium">
                          <Link to={`/instructor/courses/${course.id}`}>
                            Edit
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right Column: Quick Actions + Health Program */}
          <div className="space-y-6">
            <div className="space-y-4">
              <h2 className="text-xl font-heading font-semibold text-slate-900">
                Quick Actions
              </h2>
              <div className="bg-white rounded-xl border border-border overflow-hidden">
                <div className="p-2">
                  <button className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors text-left group">
                    <div className="p-2 rounded-lg bg-[#EAF3F9] text-[#0A65A0] transition-colors group-hover:bg-[#0A65A0] group-hover:text-white">
                      <PlusCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        Create Cohort
                      </p>
                      <p className="text-xs text-slate-500">
                        Schedule a new student group
                      </p>
                    </div>
                  </button>
                  <Link
                    to="/instructor/submissions"
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors text-left group"
                  >
                    <div className="p-2 rounded-lg bg-[#FFF2E3] text-[#D77510] transition-colors group-hover:bg-[#D77510] group-hover:text-white">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        Grade Submissions
                      </p>
                      <p className="text-xs text-slate-500">
                        View all student work
                      </p>
                    </div>
                    {hasHealthCourse && pendingGradingCount > 0 && (
                      <span className="text-[11px] font-semibold rounded-full min-w-[22px] h-5 flex items-center justify-center px-1.5 bg-[#FFF2E3] text-[#D77510]">
                        {pendingGradingCount}
                      </span>
                    )}
                  </Link>
                </div>
              </div>
            </div>

            {/* Health Program Quick Actions (WABON Compliance) */}
            {hasHealthCourse && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xl font-heading font-semibold text-slate-900">
                    Health Program
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <ShieldCheck className="w-3 h-3" />
                    {healthConsole?.credentialStatus === "APPROVED"
                      ? "RN Verified"
                      : "WABON Active"}
                  </span>
                </div>
                <div className="bg-white rounded-xl border border-border overflow-hidden">
                  <div className="p-2">
                    <Link
                      to="/instructor/skills-lab"
                      className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors text-left group"
                    >
                      <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                        <Stethoscope className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          Skills Lab Checkoffs
                        </p>
                        <p className="text-xs text-slate-500">
                          Review &amp; sign off 28 core competencies
                        </p>
                      </div>
                    </Link>
                    <Link
                      to="/instructor/clinical"
                      className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors text-left group"
                    >
                      <div className="p-2 rounded-lg bg-purple-50 text-purple-600 transition-colors group-hover:bg-purple-600 group-hover:text-white">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          Clinical Training
                        </p>
                        <p className="text-xs text-slate-500">
                          Manage shifts &amp; attendance (40h target)
                        </p>
                      </div>
                    </Link>
                    <Link
                      to="/instructor/gradebook"
                      className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors text-left group"
                    >
                      <div className="p-2 rounded-lg bg-[#EAF3F9] text-[#0A65A0] transition-colors group-hover:bg-[#0A65A0] group-hover:text-white">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          Health Gradebook
                        </p>
                        <p className="text-xs text-slate-500">
                          Unit grades &amp; ≥ 80% pass threshold
                        </p>
                      </div>
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </InstructorLayout>
  );
};

export default InstructorDashboard;
