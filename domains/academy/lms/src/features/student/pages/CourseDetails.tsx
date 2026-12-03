import { useParams, useNavigate, Link } from "react-router-dom";
import LmsNavbar from "@/features/student/components/LmsNavbar";
import {
  Clock,
  PlayCircle,
  FileText,
  CheckCircle2,
  ArrowLeft,
  ChevronRight,
  Award,
  Star,
  Play,
  UserCircle,
  Calendar,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useCourseDetails,
  useEnrollInCourse,
  useCohorts,
  useEnrollInCohort,
  useEnrollments,
} from "@/hooks/useAcademy";
import { useMyTransactions } from "@/features/student/hooks/usePayment";
import { useUser, usePortalMode } from "@/features/auth/hooks/useAuth";

import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { useState } from "react";
import { useCourseSEO } from "@/hooks/useCourseSEO";
import { normalizeStorageUrl } from "@/lib/mediaUrl";
import { resolveCoursePricing } from "@/lib/coursePricing";
import type { Module, Lesson } from "@/types/academy";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const CourseDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: course, isLoading } = useCourseDetails(id || "");
  const { data: cohortsData, isLoading: cohortsLoading } = useCohorts(id || "");
  const { data: enrollments, isLoading: enrollmentsLoading } = useEnrollments();
  const { data: myTransactions } = useMyTransactions();
  const { data: user } = useUser();
  const { isAuditor } = usePortalMode();
  const canInspectCourse =
    isAuditor ||
    user?.globalRole === "ADMIN" ||
    user?.academyRole === "COMMISSION_AUDITOR" ||
    user?.academyActiveRole === "COMMISSION_AUDITOR";

  const resolvedThumbnail = normalizeStorageUrl(course?.thumbnail);
  const resolvedPricing = resolveCoursePricing(course);

  useCourseSEO({
    title: course?.title || "Course Details",
    description:
      course?.shortDescription ||
      course?.description ||
      "Explore this course on AlikoHub Academy.",
    image: resolvedThumbnail || undefined,
    price: course ? (resolvedPricing.isFree ? 0 : resolvedPricing.amount) : undefined,
    currency: resolvedPricing.currency || "ETB",
    category: course?.category,
    instructorName: course?.instructor
      ? `${course.instructor.firstname} ${course.instructor.lastname}`
      : (course as any)?.instructorName,
  });

  const cohorts = ((cohortsData as any)?.cohorts || []).filter(
    (c: any) => c.courseId === Number(id),
  );
  const hasCohorts = cohorts.length > 0;

  const courseEnrollment = enrollments?.find(
    (e: any) =>
      (e.course?.id === Number(id) || e.courseId === Number(id)) && !e.cohortId,
  );

  // Cross-check: if admin marked the transaction COMPLETED, the enrollment
  // might still be PENDING because the PATCH endpoint doesn't emit payment.succeeded.
  // We treat a COMPLETED transaction for this course as proof of payment.
  const safeMyTransactions = Array.isArray(myTransactions)
    ? myTransactions
    : [];
  const hasCompletedTransaction = safeMyTransactions.some(
    (tx: any) =>
      tx.status === "COMPLETED" &&
      (tx.metadata as any)?.courseId === Number(id),
  );

  const isEnrolledInCourse =
    (courseEnrollment &&
      (courseEnrollment.status === "ACTIVE" ||
        courseEnrollment.status === "COMPLETED")) ||
    hasCompletedTransaction;

  const isPendingPayment =
    !hasCompletedTransaction &&
    courseEnrollment &&
    (courseEnrollment.status === "PENDING" ||
      courseEnrollment.paymentStatus === "PENDING");

  // Cohort IDs from activated enrollments OR completed transactions
  const completedCohortTxIds =
    safeMyTransactions
      .filter(
        (tx: any) =>
          tx.status === "COMPLETED" &&
          (tx.metadata as any)?.courseId === Number(id) &&
          (tx.metadata as any)?.cohortId,
      )
      .map((tx: any) => (tx.metadata as any)?.cohortId);

  const enrolledCohortIds = [
    ...(enrollments
      ?.filter(
        (e: any) =>
          (e.course?.id === Number(id) || e.courseId === Number(id)) &&
          e.cohortId &&
          (e.status === "ACTIVE" || e.status === "COMPLETED"),
      )
      .map((e: any) => e.cohortId) || []),
    ...completedCohortTxIds,
  ];

  const pendingCohortEnrollments =
    enrollments?.filter(
      (e: any) =>
        (e.course?.id === Number(id) || e.courseId === Number(id)) &&
        e.cohortId &&
        (e.status === "PENDING" || e.paymentStatus === "PENDING") &&
        !completedCohortTxIds.includes(e.cohortId),
    ) || [];

  const enrollMutation = useEnrollInCourse();
  const enrollInCohortMutation = useEnrollInCohort();

  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [rawSelectedEnrollmentType, setSelectedEnrollmentType] = useState<
    "self-paced" | number | null
  >(null);
  const [expandedModules, setExpandedModules] = useState<
    Record<string, boolean>
  >({});

  const toggleModule = (moduleId: string | number) => {
    const key = String(moduleId);
    setExpandedModules((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const isEnrolledInAnyCohort = enrolledCohortIds.length > 0;
  const hasAccessToCourse = isEnrolledInCourse || isEnrolledInAnyCohort;

  const getDefaultCohortSelection = () => {
    const firstAvailable = cohorts.find(
      (c: { id: number }) => !enrolledCohortIds.includes(c.id),
    );
    return (firstAvailable?.id ?? cohorts[0]?.id ?? null) as number | null;
  };

  const selectedEnrollmentType: "self-paced" | number | null = cohortsLoading
    ? null
    : hasCohorts
      ? typeof rawSelectedEnrollmentType === "number" &&
        cohorts.some((c: { id: number }) => c.id === rawSelectedEnrollmentType)
        ? rawSelectedEnrollmentType
        : getDefaultCohortSelection()
      : "self-paced";

  const openCohortModal = (preferredCohortId?: number) => {
    setSelectedEnrollmentType(preferredCohortId ?? getDefaultCohortSelection());
    setShowEnrollModal(true);
  };

  // A course is free only when neither local nor USD price is set
  const isCourseFree = course ? resolvedPricing.isFree : false;

  const handleEnrollCourse = () => {
    if (!course) return;
    enrollMutation.mutate(
      { courseId: course.id.toString() },
      {
        onSuccess: (data: any) => {
          if (!data?.checkoutUrl) {
            navigate(`/learn/${course.id}`);
          }
        },
      },
    );
  };

  const handleEnrollCohort = (cohortId: number) => {
    if (!course) return;
    enrollInCohortMutation.mutate(
      { cohortId, courseId: course.id.toString() },
      {
        onSuccess: (data: any) => {
          if (!data?.checkoutUrl) {
            navigate(`/learn/${course.id}`);
          }
        },
      },
    );
  };

  const handleConfirmEnrollment = () => {
    if (hasCohorts) {
      if (typeof selectedEnrollmentType === "number") {
        handleEnrollCohort(selectedEnrollmentType);
        setShowEnrollModal(false);
      }
      return;
    }
    if (selectedEnrollmentType === "self-paced") {
      handleEnrollCourse();
      setShowEnrollModal(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F5F7F9] overflow-x-clip">
        <LmsNavbar />
        <div className="section-container py-8 sm:py-12">
          <Skeleton className="h-52 sm:h-72 lg:h-[400px] w-full rounded-2xl sm:rounded-3xl mb-6 sm:mb-8 bg-slate-200" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
            <div className="lg:col-span-2 space-y-4">
              <Skeleton className="h-10 sm:h-12 w-3/4 bg-white/40" />
              <Skeleton className="h-28 sm:h-32 w-full bg-white/40" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-background overflow-x-clip">
        <LmsNavbar />
        <div className="section-container py-16 sm:py-20 text-center">
          <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 mb-6">
            Course not found
          </h1>
          <Button
            asChild
            className="bg-[#081831] hover:bg-[#081831]/90 font-medium rounded-xl h-12 px-8"
          >
            <Link to="/courses">Return to Explore</Link>
          </Button>
        </div>
      </div>
    );
  }

  const sortedModules: Module[] = [...(course.modules || [])].sort(
    (a, b) => (a.unitNumber ?? a.order ?? 0) - (b.unitNumber ?? b.order ?? 0),
  );

  return (
    <div className="min-h-screen bg-background overflow-x-clip">
      <LmsNavbar />

      <main className="section-container pt-6 pb-10 sm:pt-8 sm:pb-12 md:pt-10 md:pb-16">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 mb-5 sm:mb-6 transition-colors font-medium"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Explore
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 lg:grid-rows-[auto_1fr] gap-6 lg:gap-x-8 lg:gap-y-6 items-start">
          {/* Top-Left: Course Hero Info */}
          <div className="lg:col-span-2 lg:col-start-1 lg:row-start-1 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-slate-200 px-3 py-1 text-xs font-medium bg-white text-slate-700 shadow-sm">
                  {course.category}
                </span>
                <span className="inline-flex items-center rounded-full border border-slate-200 px-3 py-1 text-xs font-medium bg-white text-slate-700 shadow-sm">
                  {hasCohorts ? "Cohort-Based" : "Self-Paced"}
                </span>
                {course.level || course.difficulty ? (
                  <span className="inline-flex items-center rounded-full border border-slate-200 px-3 py-1 text-xs font-medium bg-white text-slate-700 shadow-sm capitalize">
                    {course.level || course.difficulty} Level
                  </span>
                ) : null}
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-heading font-semibold text-slate-900 leading-tight break-words">
                {course.title}
              </h1>
              <p className="text-slate-600 text-sm sm:text-base md:text-lg leading-relaxed max-w-2xl font-normal break-words">
                {course.tagline ||
                  course.description ||
                  "Master these in-demand skills with our comprehensive, expert-led curriculum designed for career growth."}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-500 font-medium">
                {course.rating && Number(course.rating) > 0 ? (
                  <span className="flex items-center gap-1.5">
                    <Star className="h-4 w-4 text-amber-400 fill-amber-400 shrink-0" />
                    <span className="font-semibold text-slate-900">{Number(course.rating).toFixed(1)}</span>
                  </span>
                ) : null}
                {(() => {
                  const count =
                    course.enrolledCount ??
                    course.enrolledNum ??
                    course.enrollmentCount ??
                    course._count?.enrollments ??
                    0;
                  return count > 0 ? (
                    <span className="flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-slate-400 shrink-0" />
                      {count.toLocaleString()} students
                    </span>
                  ) : null;
                })()}
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                  {course.totalHours
                    ? `${course.totalHours} hours`
                    : /^\d+(\.\d+)?$/.test(String(course.estimatedTime || "").trim())
                      ? `${String(course.estimatedTime).trim()} hours`
                      : course.estimatedTime || "Self-paced"}
                </span>
                <span className="flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                  {course.modules?.length || 0} modules
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1 sm:pt-2">
                <UserCircle className="h-5 w-5 text-slate-400 shrink-0" />
                <span className="text-sm text-slate-700 font-medium break-words">
                  Taught by{" "}
                  {course.instructor?.firstname
                    ? `${course.instructor.firstname} ${course.instructor.lastname || ""}`.trim()
                    : "Approved Faculty"}
                </span>
              </div>
            </div>

          {/* Right Sidebar: CTA Card + Quick Facts + Enterprise Access */}
          <div className="lg:col-start-3 lg:row-start-1 lg:row-span-2 space-y-6 min-w-0">
            <div className="rounded-2xl sm:rounded-3xl bg-white p-5 sm:p-6 md:p-8 shadow-xl space-y-5 sm:space-y-6 border border-slate-100">
              <div
                className={`aspect-video rounded-xl overflow-hidden border border-slate-100 relative ${
                  resolvedThumbnail ? "bg-slate-100" : "bg-slate-900"
                }`}
              >
                {resolvedThumbnail ? (
                  <img
                    src={resolvedThumbnail}
                    alt={course.title}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <PlayCircle className="w-12 h-12 text-white/20" />
                  </div>
                )}
              </div>

                <div className="text-center">
                  <p className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900">
                    {resolvedPricing.formattedPrice}
                  </p>
                  {hasCohorts && (
                    <p className="text-xs text-slate-500 mt-1">
                      Instructor-led cohort enrollment
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  {canInspectCourse && (
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-800 font-medium gap-2 min-h-11 h-auto py-2.5 px-3 rounded-xl text-xs sm:text-sm whitespace-normal text-center"
                      onClick={() => navigate(`/learn/${course.id}`)}
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      Inspect Course Player (Read-Only)
                    </Button>
                  )}

                  {cohortsLoading ? (
                    <Skeleton className="h-12 w-full rounded-xl" />
                  ) : hasCohorts ? (
                    hasAccessToCourse ? (
                      <div className="space-y-2.5">
                        <Button
                          size="lg"
                          className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium border border-slate-200 h-12 rounded-xl"
                          onClick={() => navigate(`/learn/${course.id}`)}
                        >
                          Go to Course
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full border-[#D77510]/40 text-[#D77510] hover:bg-[#FFF2E3]/50 font-medium gap-2 h-10 rounded-xl"
                          onClick={() => openCohortModal()}
                        >
                          <Users className="h-3.5 w-3.5" />
                          View Cohorts
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3 pt-2">
                        {/* Instructor-Led Cohort Option Card */}
                        <div className="p-3.5 rounded-xl border border-[#D77510]/30 bg-[#FFF2E3]/40 hover:border-[#D77510]/50 transition-all">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-medium uppercase text-[#D77510] bg-[#FFF2E3] px-2 py-0.5 rounded">
                              Instructor-Led Cohort
                            </span>
                            <span className="text-xs font-medium text-[#D77510]">
                              {cohorts.length} Open
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mb-3">
                            Structured class schedules with TA support, peer
                            reviews, and live Q&A sessions.
                          </p>
                          <Button
                            size="sm"
                            className="w-full bg-[#D77510] hover:bg-[#AC5B0B] text-white font-medium gap-2 rounded-lg"
                            onClick={() => openCohortModal()}
                          >
                            <Users className="h-3.5 w-3.5" />
                            Join a Cohort
                          </Button>
                        </div>
                      </div>
                    )
                  ) : (
                    <>
                      {isEnrolledInCourse ? (
                        <Button
                          size="lg"
                          className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium border border-slate-200 h-12 rounded-xl"
                          onClick={() => navigate(`/learn/${course.id}`)}
                        >
                          Go to Course
                        </Button>
                      ) : isPendingPayment ? (
                        <Button
                          size="lg"
                          className="w-full bg-amber-100 text-amber-700 font-medium h-12 rounded-xl cursor-default"
                          disabled
                        >
                          Payment Pending
                        </Button>
                      ) : (
                        <Button
                          size="lg"
                          className="w-full bg-primary hover:bg-[#084B78] text-white font-medium gap-2 h-12 rounded-xl"
                          onClick={handleEnrollCourse}
                          disabled={
                            enrollMutation.isPending || enrollmentsLoading
                          }
                        >
                          {enrollMutation.isPending ? (
                            "Processing..."
                          ) : (
                            <>
                              <Play className="h-4 w-4" />{" "}
                              {isCourseFree
                                ? "Enroll Self-Paced - Free"
                                : "Enroll Self-Paced"}
                            </>
                          )}
                        </Button>
                      )}
                    </>
                  )}
                </div>

                <p className="text-xs text-center text-slate-500 px-4 pt-1">
                  {hasCohorts
                    ? "Active cohort access · Verified seat-time · Completion credential"
                    : "Self-paced access · Verified seat-time · Completion credential"}
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-6">
              <Card className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-xl overflow-hidden">
                <CardContent className="p-5 sm:p-6 md:p-8">
                  <h3 className="font-heading font-medium text-lg sm:text-xl text-slate-900 mb-5 sm:mb-6">
                    Quick Facts
                  </h3>
                  <div className="space-y-5 sm:space-y-6">
                    <div className="flex items-center gap-4">
                      <div className="p-3 rounded-2xl bg-slate-50 text-slate-800 border border-slate-100 shrink-0">
                        <ShieldCheck className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase font-medium text-slate-500 tracking-wider">
                          Security
                        </p>
                        <p className="text-sm sm:text-base font-medium text-slate-900">
                          Verified Pathways
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="p-3 rounded-2xl bg-slate-50 text-slate-800 border border-slate-100 shrink-0">
                        <Award className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase font-medium text-slate-500 tracking-wider">
                          Reward
                        </p>
                        <p className="text-sm sm:text-base font-medium text-slate-900">
                          Aliko Hub Certificate
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="p-3 rounded-2xl bg-slate-50 text-slate-800 border border-slate-100 shrink-0">
                        <Users className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase font-medium text-slate-500 tracking-wider">
                          Support
                        </p>
                        <p className="text-sm sm:text-base font-medium text-slate-900">
                          Mentorship Included
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="bg-[#081831] rounded-2xl sm:rounded-3xl p-6 md:p-8 text-white text-center shadow-xl shadow-[#081831]/20 flex flex-col justify-center">
                <h4 className="text-lg sm:text-xl font-heading font-medium mb-3">
                  Enterprise Access?
                </h4>
                <p className="text-slate-300 text-sm mb-6 font-normal">
                  Contact our team for bulk enrollment and custom training
                  options.
                </p>
                <a
                  href="https://academy.alikohub.com/contact"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="outline"
                    className="w-full border-white/30 hover:bg-white/10 text-white bg-transparent h-12 rounded-xl transition-all"
                  >
                    Learn More
                  </Button>
                </a>
              </div>
            </div>
          </div>

          {/* Left Content Column */}
          <div className="lg:col-span-2 lg:col-start-1 lg:row-start-2 space-y-6 sm:space-y-8 min-w-0">
            {/* Description Section */}
            <section className="bg-white p-5 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200">
              <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900 mb-3 sm:mb-4">
                About this course
              </h2>
              <div className="prose prose-slate max-w-none text-sm sm:text-base text-slate-600 leading-relaxed font-normal break-words">
                <p>
                  {course.description ||
                    course.shortDescription ||
                    `This course provides a deep dive into ${course.title}, covering everything from foundational principles to advanced techniques used by industry professionals.`}
                </p>
              </div>
            </section>

            {/* What you'll learn Section */}
            <section className="bg-white p-5 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200">
              <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900 mb-4">
                What you'll learn
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                {(course.outcomes?.length
                  ? course.outcomes
                  : course.skills?.length
                    ? course.skills
                    : [
                        "Interactive labs and real-world projects",
                        "Expert mentorship and peer networking",
                        "Comprehensive curriculum and clinical resources",
                        "Digital certification upon completion",
                      ]
                ).map((item: string, i: number) => (
                  <div key={i} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#D77510] shrink-0 mt-0.5" />
                    <span className="text-sm text-slate-700 font-medium leading-tight break-words">
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Upcoming Cohorts Section */}
            {cohorts.length > 0 && (
              <section className="bg-white p-5 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900">
                    Upcoming Cohorts
                  </h2>
                  <span className="px-3 py-1 bg-slate-100 text-slate-700 text-[10px] font-medium uppercase tracking-wider rounded-full border border-slate-200">
                    Instructional Program
                  </span>
                </div>
                <div className="grid gap-4">
                  {cohorts.map((cohort: any) => (
                    <div
                      key={cohort.id}
                      className="group p-4 sm:p-6 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-white hover:border-[#D77510] hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#D77510] shrink-0" />
                          <h4 className="font-medium text-slate-900 break-words">
                            {cohort.name}
                          </h4>
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-2 font-normal">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          Starts{" "}
                          {new Date(cohort.startDate).toLocaleDateString(
                            undefined,
                            { dateStyle: "long", timeZone: "UTC" },
                          )}
                        </p>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 shrink-0">
                        <div className="hidden sm:block text-right">
                          <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                            Availability
                          </p>
                          <p className="text-xs font-medium text-slate-900">
                            Limited Enrollment
                          </p>
                        </div>
                        <Button
                          variant={
                            enrolledCohortIds.includes(cohort.id) ||
                            pendingCohortEnrollments.some(
                              (e) => e.cohortId === cohort.id,
                            )
                              ? "outline"
                              : "ghost"
                          }
                          size="sm"
                          className={`font-medium text-xs rounded-xl px-4 w-full sm:w-auto ${
                            enrolledCohortIds.includes(cohort.id)
                              ? "bg-slate-100 text-slate-500 border-slate-200 cursor-default"
                              : pendingCohortEnrollments.some(
                                    (e) => e.cohortId === cohort.id,
                                  )
                                ? "bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-100"
                                : "text-slate-800 hover:text-[#D77510] hover:bg-[#D77510]/5 border border-slate-200 hover:border-[#D77510]/40"
                          }`}
                          onClick={() => {
                            if (
                              pendingCohortEnrollments.some(
                                (e) => e.cohortId === cohort.id,
                              )
                            ) {
                              handleEnrollCohort(cohort.id);
                            } else if (!enrolledCohortIds.includes(cohort.id)) {
                              openCohortModal(cohort.id);
                            }
                          }}
                        >
                          {enrolledCohortIds.includes(cohort.id)
                            ? "Enrolled"
                            : pendingCohortEnrollments.some(
                                  (e) => e.cohortId === cohort.id,
                                )
                              ? "Complete Payment"
                              : "Select Cohort"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Curriculum Section */}
            <section className="bg-white p-5 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200">
              <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900 mb-4">
                Course Curriculum
              </h2>
              <div className="space-y-4">
                {sortedModules.length === 0 ? (
                  <p className="text-sm text-slate-500 py-2">
                    No curriculum modules published yet.
                  </p>
                ) : (
                  sortedModules.map((module: Module, idx: number) => {
                    const moduleKey = String(module.id);
                    const isExpanded = !!expandedModules[moduleKey];
                    const lessons: Lesson[] = [...(module.lessons || [])].sort(
                      (a, b) => (a.order ?? 0) - (b.order ?? 0),
                    );
                    const lessonLabel =
                      lessons.length === 1
                        ? "1 lesson"
                        : `${lessons.length} lessons`;

                    return (
                      <div
                        key={module.id}
                        className={`group rounded-2xl border overflow-hidden transition-all ${
                          isExpanded
                            ? "bg-white border-slate-200 shadow-sm"
                            : "bg-slate-50 border-slate-100 hover:bg-white hover:border-slate-200 hover:shadow-md"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleModule(module.id)}
                          aria-expanded={isExpanded}
                          aria-controls={`curriculum-module-${moduleKey}`}
                          className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 sm:gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-2xl"
                        >
                          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                            <span className="flex-shrink-0 w-8 h-8 rounded-xl bg-[#081831] text-white flex items-center justify-center text-xs font-medium shadow-md shadow-[#081831]/20">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-medium text-slate-900 text-sm md:text-base break-words">
                                {module.title}
                              </h3>
                              <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider mt-0.5">
                                {lessonLabel}
                              </p>
                            </div>
                          </div>
                          <ChevronRight
                            className={`w-5 h-5 shrink-0 transition-all duration-200 ${
                              isExpanded
                                ? "rotate-90 text-primary"
                                : "text-slate-400 group-hover:text-primary group-hover:translate-x-0.5"
                            }`}
                          />
                        </button>

                        {isExpanded && (
                          <div
                            id={`curriculum-module-${moduleKey}`}
                            className="border-t border-slate-100 bg-slate-50/60 px-4 sm:px-5 py-2.5 sm:py-3 divide-y divide-slate-100"
                          >
                            {lessons.length > 0 ? (
                              lessons.map((lesson, lessonIdx) => {
                                const lessonType = (
                                  lesson.type || "LESSON"
                                ).toUpperCase();
                                const isVideoLike =
                                  lessonType === "VIDEO" ||
                                  lessonType === "WEBINAR" ||
                                  lessonType === "LIVE";
                                const hours = Number(
                                  lesson.estimatedHours || 0,
                                );
                                const canOpenLesson =
                                  hasAccessToCourse || canInspectCourse;

                                const rowContent = (
                                  <>
                                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                                      {isVideoLike ? (
                                        <PlayCircle className="w-4 h-4 text-primary shrink-0 mt-0.5 sm:mt-0" />
                                      ) : (
                                        <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5 sm:mt-0" />
                                      )}
                                      <span className="text-sm text-slate-700 font-medium break-words sm:truncate">
                                        {lessonIdx + 1}. {lesson.title}
                                      </span>
                                    </div>
                                    <div className="pl-7 sm:pl-0 flex items-center flex-wrap gap-2 shrink-0 text-xs text-slate-500">
                                      {lesson.isFreePreview && (
                                        <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                                          Preview
                                        </span>
                                      )}
                                      <span className="capitalize">
                                        {lessonType
                                          .toLowerCase()
                                          .replace(/_/g, " ")}
                                      </span>
                                      {hours > 0 && <span>· {hours}h</span>}
                                    </div>
                                  </>
                                );

                                return canOpenLesson ? (
                                  <Link
                                    key={lesson.id}
                                    to={`/learn/${course.id}?lessonId=${lesson.id}`}
                                    className="py-2.5 px-2 -mx-2 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4 hover:bg-white transition-colors"
                                  >
                                    {rowContent}
                                  </Link>
                                ) : (
                                  <div
                                    key={lesson.id}
                                    className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4"
                                  >
                                    {rowContent}
                                  </div>
                                );
                              })
                            ) : (
                              <p className="py-2 text-xs text-slate-500">
                                No lessons published in this module yet.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      <Dialog open={showEnrollModal} onOpenChange={setShowEnrollModal}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md p-5 sm:p-8 overflow-y-auto max-h-[90vh] border-none shadow-2xl rounded-2xl bg-white scrollbar-thin">
          <DialogHeader className="space-y-1 text-center pb-4">
            <DialogTitle className="text-xl sm:text-2xl font-heading font-semibold text-gray-900 leading-tight">
              {hasCohorts ? "Join a Cohort" : "Enrollment Overview"}
            </DialogTitle>
            <DialogDescription className="text-sm text-gray-500 font-normal">
              {hasCohorts
                ? "Select a cohort that fits your schedule"
                : `Secure your spot in "${course.title}" and start today`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-[11px] font-medium text-gray-400 uppercase tracking-widest px-1">
              {hasCohorts ? "Select Cohort" : "Select Pathway"}
            </p>

            {/* Self-Paced Option — only shown when no cohorts */}
            {!hasCohorts && (
              <button
                type="button"
                onClick={() => {
                  if (!isEnrolledInCourse) {
                    setSelectedEnrollmentType("self-paced");
                  }
                }}
                className={`w-full text-left rounded-xl border-2 p-4 transition-all ${
                  selectedEnrollmentType === "self-paced"
                    ? "border-[#D77510] bg-[#FFF2E3]/40 shadow-sm"
                    : isEnrolledInCourse
                      ? "border-slate-100 bg-slate-50 opacity-60 cursor-default"
                      : "border-gray-100 bg-white hover:border-[#D77510]/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <h4 className="font-medium text-slate-900 text-sm leading-none">
                      Self-Paced Learning
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-1.5 font-medium uppercase tracking-wider">
                      {isEnrolledInCourse
                        ? "Already Enrolled"
                        : "Independent Study"}
                    </p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                      selectedEnrollmentType === "self-paced"
                        ? "border-[#D77510]"
                        : "border-gray-300"
                    }`}
                  >
                    {selectedEnrollmentType === "self-paced" && (
                      <div className="w-2.5 h-2.5 rounded-full bg-[#D77510]" />
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                  <Play className="h-3 w-3" />
                  <span>Instant access to all modules & future updates</span>
                </div>
              </button>
            )}

            {/* Cohort Options */}
            {cohorts.length > 0 &&
              cohorts.map((cohort: any) => {
                const isEnrolled = enrolledCohortIds.includes(cohort.id);
                const isPending = pendingCohortEnrollments.some(
                  (e) => e.cohortId === cohort.id,
                );
                return (
                  <button
                    key={cohort.id}
                    type="button"
                    onClick={() => {
                      if (!isEnrolled) {
                        setSelectedEnrollmentType(cohort.id);
                      }
                    }}
                    className={`w-full text-left rounded-xl border-2 p-4 transition-all ${
                      selectedEnrollmentType === cohort.id
                        ? "border-[#D77510] bg-[#FFF2E3]/40 shadow-sm"
                        : isEnrolled
                          ? "border-slate-100 bg-slate-50 opacity-60 cursor-default"
                          : isPending
                            ? "border-amber-200 bg-amber-50"
                            : "border-gray-100 bg-white hover:border-[#D77510]/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <h4 className="font-medium text-slate-900 text-sm leading-none">
                          {cohort.name}
                        </h4>
                        <p className="text-[10px] text-slate-500 mt-1.5 font-medium uppercase tracking-wider">
                          {isEnrolled
                            ? "Already Member"
                            : isPending
                              ? "Payment Pending"
                              : "Instructor-Led Cohort"}
                        </p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                          selectedEnrollmentType === cohort.id
                            ? "border-[#D77510]"
                            : isPending
                              ? "border-amber-400"
                              : "border-gray-300"
                        }`}
                      >
                        {selectedEnrollmentType === cohort.id && (
                          <div className="w-2.5 h-2.5 rounded-full bg-[#D77510]" />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-3 text-[11px] text-slate-500 font-medium">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>
                          {new Date(cohort.startDate).toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric", timeZone: "UTC" },
                          )}{" "}
                          –{" "}
                          {new Date(cohort.endDate).toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" },
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>Limited Seats</span>
                      </div>
                      <div className="flex items-center gap-1.5 col-span-1 sm:col-span-2">
                        <ShieldCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>
                          Includes live sessions & instructor feedback
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>

          <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-left">
              <p className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">
                Enrollment Fee
              </p>
              <p className="text-2xl font-heading font-semibold text-slate-900">
                {isCourseFree ? "FREE" : resolvedPricing.formattedPrice}
              </p>
            </div>
            <Button
              onClick={handleConfirmEnrollment}
              className="w-full sm:w-auto bg-[#D77510] hover:bg-[#AC5B0B] text-white font-medium h-12 px-8 rounded-xl transition-all shadow-md shadow-[#D77510]/20 active:scale-95"
              disabled={
                !selectedEnrollmentType ||
                (hasCohorts && typeof selectedEnrollmentType !== "number") ||
                enrollMutation.isPending ||
                enrollInCohortMutation.isPending ||
                (selectedEnrollmentType === "self-paced" &&
                  isEnrolledInCourse) ||
                (typeof selectedEnrollmentType === "number" &&
                  enrolledCohortIds.includes(selectedEnrollmentType)) ||
                (selectedEnrollmentType === "self-paced" && isPendingPayment) ||
                (typeof selectedEnrollmentType === "number" &&
                  pendingCohortEnrollments.some(
                    (e) => e.cohortId === selectedEnrollmentType,
                  ))
              }
            >
              {enrollMutation.isPending || enrollInCohortMutation.isPending
                ? "Starting..."
                : (selectedEnrollmentType === "self-paced" &&
                      isEnrolledInCourse) ||
                    (typeof selectedEnrollmentType === "number" &&
                      enrolledCohortIds.includes(selectedEnrollmentType))
                  ? "Already Enrolled"
                  : selectedEnrollmentType === "self-paced" && isPendingPayment
                    ? "Payment Pending"
                    : typeof selectedEnrollmentType === "number" &&
                        pendingCohortEnrollments.some(
                          (e) => e.cohortId === selectedEnrollmentType,
                        )
                      ? "Payment Pending"
                      : "Secure My Spot"}
            </Button>
          </div>

          <p className="text-[10px] text-center text-gray-400 font-medium uppercase tracking-[0.15em]">
            Powered by Aliko Hub
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CourseDetails;
