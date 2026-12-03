import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import InstructorLayout from "@/features/instructor/components/InstructorLayout";
import { useInstructorCohortsList } from "@/features/rubric/hooks/useSeatTime";
import {
  useCohortAdmissions,
  useCohortCensus,
} from "@/features/admissions/hooks/useAdmissions";
import { orientationService } from "../services/orientationService";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CheckCircle2,
  Clock,
  Search,
  Users,
  ShieldCheck,
  AlertCircle,
  Loader2,
  GraduationCap,
  ClipboardCheck,
  BookOpen,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { isHealthCourse, useInstructorCourses } from "@/hooks/useAcademy";
import { academyService } from "@/services/academyService";
import { wabonComplianceService } from "@/features/rubric/services/wabonComplianceService";
import { useOrientationsList } from "../hooks/useOrientation";
import { StudentOrientationDetailPanel } from "../components/StudentOrientationDetailPanel";

// ─── Instructor Orientation Management Page ─────────────────────────────────
// Allows instructors to verify O-1 (Welcome session) for students in their
// HEALTH cohorts. O-1 is read-only for students; only Instructor/Admin can mark it.

const InstructorOrientationPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: cohortsRaw, isLoading: cohortsLoading } =
    useInstructorCohortsList(true);
  const { data: instructorCoursesData, isLoading: coursesLoading } =
    useInstructorCourses({ pageSize: 100 });
  const [selectedCohortId, setSelectedCohortId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "COMPLETED" | "INCOMPLETE"
  >("ALL");
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(
    null,
  );

  const instructorHealthCourses = useMemo(() => {
    const courses: any[] =
      (instructorCoursesData as any)?.courses ||
      (Array.isArray(instructorCoursesData) ? instructorCoursesData : []);
    return courses.filter((c: any) => isHealthCourse(c));
  }, [instructorCoursesData]);

  // Also fetch cohorts directly per HEALTH course in case /cohorts/instructor omits newly created ones
  const { data: perCourseCohorts = [], isLoading: perCourseCohortsLoading } =
    useQuery({
      queryKey: [
        "instructor-health-course-cohorts",
        instructorHealthCourses.map((c: any) => c.id).join(","),
      ],
      queryFn: async () => {
        const results = await Promise.allSettled(
          instructorHealthCourses.map(async (course: any) => {
            const res = await academyService.getCohorts(course.id, {
              pageSize: 50,
            });
            return (res?.cohorts || []).map((cohort: any) => ({
              ...cohort,
              courseId: cohort.courseId ?? course.id,
              course: cohort.course || course,
            }));
          })
        );
        return results.flatMap((r) =>
          r.status === "fulfilled" ? r.value : []
        );
      },
      enabled: instructorHealthCourses.length > 0,
      staleTime: 60_000,
    });

  const courseMap = useMemo(() => {
    const map = new Map<string, any>();
    instructorHealthCourses.forEach((course: any) => {
      if (course?.id != null) {
        map.set(String(course.id), course);
      }
    });
    return map;
  }, [instructorHealthCourses]);

  // Filter to HEALTH cohorts, merging /cohorts/instructor + per-course /cohorts?courseId=...
  const healthCohorts = useMemo(() => {
    const rawList: any[] = Array.isArray(cohortsRaw)
      ? cohortsRaw
      : (cohortsRaw as any)?.items ||
        (cohortsRaw as any)?.cohorts ||
        (cohortsRaw as any)?.data ||
        [];

    const byId = new Map<string, any>();
    const allNormalized: any[] = [];

    [...rawList, ...perCourseCohorts].forEach((c: any) => {
      if (!c?.id) return;
      const key = String(c.id);
      if (byId.has(key)) return;
      const resolvedCourse =
        c.course ||
        (c.courseId != null ? courseMap.get(String(c.courseId)) : undefined);
      const enriched = { ...c, course: resolvedCourse };
      byId.set(key, enriched);
      allNormalized.push(enriched);
    });

    const filtered = allNormalized.filter((c: any) => {
      if (c.course) return isHealthCourse(c.course);
      // Keep cohorts without course metadata so they aren't silently dropped
      return true;
    });

    return filtered.length > 0 ? filtered : allNormalized;
  }, [cohortsRaw, perCourseCohorts, courseMap]);

  // Auto-select first health cohort
  React.useEffect(() => {
    if (!selectedCohortId && healthCohorts.length > 0) {
      setSelectedCohortId(Number(healthCohorts[0].id));
    }
  }, [healthCohorts, selectedCohortId]);

  const selectedCohort = useMemo(
    () =>
      (
        healthCohorts as Array<{
          id?: number | string;
          courseId?: number | string;
          course?: { id?: number | string };
        }>
      ).find((cohort) => Number(cohort.id) === Number(selectedCohortId)) ||
      null,
    [healthCohorts, selectedCohortId],
  );
  const selectedCourseId =
    selectedCohort?.courseId || selectedCohort?.course?.id || null;

  // Fetch orientation records (GET /orientation) + cohort roster metadata
  const { data: orientationListData, isLoading: orientationsLoading } =
    useOrientationsList(
      selectedCohortId
        ? {
            cohortId: selectedCohortId,
            page: 1,
            pageSize: 100,
          }
        : undefined,
      Boolean(selectedCohortId),
    );
  const { data: admissionsData, isLoading: studentsLoading } =
    useCohortAdmissions(selectedCohortId ?? 0);
  const { data: censusList, isLoading: censusLoading } =
    useCohortCensus(selectedCohortId ?? 0);
  const { data: enrollmentsData, isLoading: enrollmentsLoading } = useQuery({
    queryKey: ["instructor-cohort-enrollments", selectedCohortId],
    queryFn: () =>
      wabonComplianceService.getInstructorEnrollments(selectedCohortId!),
    enabled: !!selectedCohortId,
    staleTime: 30_000,
  });

  // Mutation to verify O-1 for a student
  const verifyO1Mutation = useMutation({
    mutationFn: ({
      studentUserId,
      completed,
    }: {
      studentUserId: string;
      completed: boolean;
    }) =>
      orientationService.verifyStudentOrientationItem(
        selectedCohortId!,
        studentUserId,
        "O-1",
        completed
      ),
    onSuccess: (data, variables) => {
      toast.success(
        variables.completed
          ? "O-1 Welcome Session verified for student!"
          : "O-1 verification removed for student."
      );
      queryClient.setQueriesData(
        { queryKey: ["cohort-admissions", selectedCohortId] },
        (old: any) => {
          const updateRow = (row: any) => {
            const uid = row?.userId || row?.user?.id || row?.studentId;
            if (String(uid) !== String(variables.studentUserId)) return row;
            const prevChecklist =
              row?.orientationChecklist && typeof row.orientationChecklist === "object"
                ? row.orientationChecklist
                : {};
            return {
              ...row,
              orientationChecklist: data?.checklist || {
                ...prevChecklist,
                "O-1": variables.completed,
              },
              orientationCompleted:
                data?.orientationCompleted ?? row?.orientationCompleted ?? false,
            };
          };
          if (Array.isArray(old)) return old.map(updateRow);
          if (old?.items && Array.isArray(old.items)) {
            return { ...old, items: old.items.map(updateRow) };
          }
          if (old?.applications && Array.isArray(old.applications)) {
            return { ...old, applications: old.applications.map(updateRow) };
          }
          return old;
        }
      );
      queryClient.invalidateQueries({
        queryKey: ["cohort-admissions", selectedCohortId],
      });
      queryClient.invalidateQueries({
        queryKey: ["admissions"],
      });
      queryClient.invalidateQueries({
        queryKey: ["orientation-status", selectedCohortId],
      });
      queryClient.invalidateQueries({
        queryKey: ["orientations-list"],
      });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message ||
          "Failed to update O-1 status. Please try again."
      );
    },
  });

  // Build student list from GET /orientation + admissions + enrollments + census roster
  const students = useMemo(() => {
    const orientationRows = Array.isArray(orientationListData?.items)
      ? orientationListData.items
      : [];

    const apps: any[] = Array.isArray(admissionsData)
      ? admissionsData
      : (admissionsData as any)?.items ||
        (admissionsData as any)?.applications ||
        [];

    const censusRows: any[] = Array.isArray(censusList) ? censusList : [];

    const enrollmentRows: any[] = Array.isArray(enrollmentsData)
      ? enrollmentsData
      : (enrollmentsData as any)?.items ||
        (enrollmentsData as any)?.enrollments ||
        (enrollmentsData as any)?.data ||
        [];

    const extractIdentity = (row: any): { name: string; email: string } => {
      if (!row) return { name: "", email: "" };
      const u = row.user || row.student || row.profile || {};
      const email =
        u.email || row.email || row.userEmail || row.studentEmail || "";
      const fullName =
        `${u.firstname || u.firstName || row.firstname || row.firstName || ""} ${
          u.lastname || u.lastName || row.lastname || row.lastName || ""
        }`.trim() ||
        u.name ||
        u.fullName ||
        row.name ||
        row.fullName ||
        row.studentName ||
        "";

      if (fullName) return { name: fullName, email };

      const sig = String(
        row.agreementSignatureUrl || row.agreementSignature || "",
      ).trim();
      if (sig && !sig.startsWith("http") && !sig.startsWith("data:")) {
        return { name: sig, email };
      }

      if (email && email.includes("@")) {
        const formatted = email
          .split("@")[0]
          .replace(/[._-]/g, " ")
          .split(" ")
          .filter(Boolean)
          .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
        if (formatted) return { name: formatted, email };
      }

      return { name: "", email };
    };

    const identityMap = new Map<string, { name: string; email: string }>();
    [...enrollmentRows, ...censusRows, ...apps].forEach((row: any) => {
      const uid =
        row?.userId || row?.user?.id || row?.studentId || row?.user?.userId;
      if (!uid) return;
      const key = String(uid);
      const existing = identityMap.get(key) || { name: "", email: "" };
      const extracted = extractIdentity(row);
      identityMap.set(key, {
        name: existing.name || extracted.name,
        email: existing.email || extracted.email,
      });
    });

    const orientationByUser = new Map<string, any>();
    apps.forEach((app: any) => {
      const uid =
        app?.userId || app?.user?.id || app?.studentId || app?.user?.userId;
      if (uid) orientationByUser.set(String(uid), app);
    });
    orientationRows.forEach((rec) => {
      if (rec?.userId) {
        const prev = orientationByUser.get(String(rec.userId)) || {};
        orientationByUser.set(String(rec.userId), { ...prev, ...rec });
      }
    });

    const getOrientationStats = (app?: any) => {
      if (!app) {
        return {
          o1Completed: false,
          orientationCompleted: false,
          completedCount: 0,
          hasOrientationRecord: false,
          lmsTutorialCompleted: false,
          netiquetteSigned: false,
          techCheckPassed: false,
        };
      }
      const checkedSet = new Set<string>();
      const rawChecklist =
        app.orientationChecklist || app.items || app.checklist || {};

      if (Array.isArray(rawChecklist)) {
        rawChecklist.forEach((it: any) => {
          const key = String(
            it?.itemKey || it?.code || it?.key || "",
          ).toUpperCase();
          if (key && (it?.completed || it?.isCompleted)) checkedSet.add(key);
        });
      } else if (rawChecklist && typeof rawChecklist === "object") {
        Object.entries(rawChecklist).forEach(([k, v]) => {
          if (Boolean(v)) checkedSet.add(k.toUpperCase());
        });
      }

      const o1 =
        checkedSet.has("O-1") ||
        Boolean(app.orientationCompleted) ||
        Boolean(app.orientationMarkedBy);
      if (o1) checkedSet.add("O-1");

      return {
        o1Completed: o1,
        orientationCompleted: Boolean(app.orientationCompleted),
        completedCount: checkedSet.size,
        hasOrientationRecord: Boolean(
          app.id ||
            app.orientationCompleted ||
            Object.keys(rawChecklist || {}).length > 0,
        ),
        lmsTutorialCompleted: Boolean(app.lmsTutorialCompleted),
        netiquetteSigned: Boolean(app.netiquetteSigned),
        techCheckPassed: Boolean(app.techCheckPassed),
      };
    };

    const seenIds = new Set<string>();
    const merged: any[] = [];

    const pushStudent = (userId: string, row: any, defaultStatus: string) => {
      if (!userId || seenIds.has(userId)) return;
      seenIds.add(userId);
      const app = orientationByUser.get(userId);
      const idInfo = identityMap.get(userId) || { name: "", email: "" };
      merged.push({
        userId,
        name: idInfo.name || `Student (${userId.slice(0, 8)})`,
        email: idInfo.email,
        status: row?.status || row?.approvalStatus || defaultStatus,
        ...getOrientationStats(app),
      });
    };

    orientationRows.forEach((rec) => {
      if (rec?.userId) pushStudent(String(rec.userId), rec, "PENDING");
    });

    apps.forEach((app: any) => {
      const uid =
        app?.userId || app?.user?.id || app?.studentId || app?.user?.userId;
      if (uid) pushStudent(String(uid), app, "PENDING");
    });

    enrollmentRows.forEach((row: any) => {
      const uid = row?.userId || row?.user?.id || row?.studentId;
      if (uid) pushStudent(String(uid), row, "ENROLLED");
    });

    censusRows.forEach((row: any) => {
      const uid = row?.userId || row?.user?.id || row?.studentId;
      if (uid) pushStudent(String(uid), row, "ENROLLED");
    });

    return merged;
  }, [orientationListData, admissionsData, censusList, enrollmentsData]);

  // Filter by search & completion filter
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (statusFilter === "COMPLETED" && !s.orientationCompleted) {
        return false;
      }
      if (statusFilter === "INCOMPLETE" && s.orientationCompleted) {
        return false;
      }
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
      );
    });
  }, [students, searchTerm, statusFilter]);

  const isLoading =
    cohortsLoading ||
    coursesLoading ||
    perCourseCohortsLoading ||
    orientationsLoading ||
    studentsLoading ||
    censusLoading ||
    enrollmentsLoading;

  return (
    <InstructorLayout>
      <div className="w-full max-w-5xl px-6 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-primary" />
            <h1 className="text-2xl font-heading font-semibold text-slate-900 tracking-tight">
              Student Orientation Verification
            </h1>
          </div>
          <p className="text-sm text-slate-500">
            Verify O-1 (Welcome session attendance) for students in your HEALTH
            cohorts. Only Instructors and Admins can mark O-1 as complete.
          </p>
        </div>

        {/* Cohort Selector */}
        {cohortsLoading || coursesLoading || perCourseCohortsLoading ? (
          <Skeleton className="h-24 rounded-2xl" />
        ) : healthCohorts.length === 0 ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-amber-800">
                No HEALTH cohorts found
              </p>
              <p className="text-xs text-amber-600 mt-0.5">
                You need at least one HEALTH-domain course with a cohort to manage
                student orientation.
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1.5 block">
                  Select Cohort
                </label>
                <select
                  value={selectedCohortId ?? ""}
                  onChange={(e) => setSelectedCohortId(Number(e.target.value))}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-primary outline-none appearance-none cursor-pointer"
                >
                  {healthCohorts.map((cohort: any) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name || cohort.course?.title || `Cohort #${cohort.id}`}
                      {cohort.course?.title ? ` — ${cohort.course.title}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1 sm:max-w-xs">
                <label className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1.5 block">
                  Search Students
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Name or email..."
                    className="pl-10 h-10"
                  />
                </div>
              </div>
              <div className="sm:w-44">
                <label className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1.5 block">
                  Filter
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as "ALL" | "COMPLETED" | "INCOMPLETE",
                    )
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-primary outline-none cursor-pointer"
                >
                  <option value="ALL">All Students</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="INCOMPLETE">Incomplete</option>
                </select>
              </div>
            </div>
            {/* {selectedCourseId && (
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  Manage Module 0 orientation lessons and uploaded study materials in Course Editor. Checklist definitions come from the backend orientation API.
                </p>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="shrink-0 h-8 text-xs font-medium"
                >
                  <Link to={`/instructor/courses/${selectedCourseId}`}>
                    <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                    Edit Module 0 Curriculum
                    <ExternalLink className="w-3 h-3 ml-1.5" />
                  </Link>
                </Button>
              </div>
            )} */}
          </div>
        )}

        {/* Student List */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        ) : filteredStudents.length === 0 && selectedCohortId ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-10 flex flex-col items-center text-center">
            <Users className="w-10 h-10 text-slate-300 mb-3" />
            <p className="text-sm font-medium text-slate-500">
              No students found in this cohort
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Students appear here once they have an admissions application or
              orientation record for this cohort.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Summary */}
            {filteredStudents.length > 0 && (
              <div className="flex items-center gap-4 text-xs text-slate-500 px-1">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {filteredStudents.length} student{filteredStudents.length !== 1 ? "s" : ""}
                </span>
                <span className="flex items-center gap-1 text-emerald-600">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {filteredStudents.filter((s) => s.o1Completed).length} O-1
                  verified
                </span>
                <span className="flex items-center gap-1 text-amber-600">
                  <Clock className="w-3.5 h-3.5" />
                  {filteredStudents.filter((s) => !s.o1Completed).length}{" "}
                  pending
                </span>
              </div>
            )}

            {/* Student Cards */}
            {filteredStudents.map((student) => {
              const isExpanded = expandedStudentId === student.userId;
              return (
                <div
                  key={student.userId}
                  className={cn(
                    "bg-white border rounded-xl p-4 transition-all",
                    student.o1Completed
                      ? "border-emerald-200 bg-emerald-50/30"
                      : "border-slate-200 hover:border-slate-300",
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-sm font-semibold",
                          student.o1Completed
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-500",
                        )}
                      >
                        {student.name
                          .split(" ")
                          .map((n: string) => n[0])
                          .join("")
                          .substring(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {student.name}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {student.email}
                        </p>
                      </div>
                    </div>

                    {/* Orientation Progress & Actions */}
                    <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                      <div className="hidden sm:flex flex-col items-end gap-0.5 mr-1">
                        <span className="text-xs text-slate-500">
                          Verified: {student.completedCount}
                        </span>
                        {student.orientationCompleted && (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-emerald-300 text-emerald-700 bg-emerald-50"
                          >
                            Orientation Complete
                          </Badge>
                        )}
                      </div>

                      {student.o1Completed ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5 border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 h-9 px-3 rounded-lg font-medium text-xs"
                          onClick={() =>
                            verifyO1Mutation.mutate({
                              studentUserId: student.userId,
                              completed: false,
                            })
                          }
                          disabled={verifyO1Mutation.isPending}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          O-1 Verified
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          className="gap-1.5 bg-primary hover:bg-[#084B78] text-white h-9 px-4 rounded-lg font-medium text-xs shadow-sm"
                          onClick={() =>
                            verifyO1Mutation.mutate({
                              studentUserId: student.userId,
                              completed: true,
                            })
                          }
                          disabled={verifyO1Mutation.isPending}
                        >
                          {verifyO1Mutation.isPending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
                          Verify O-1
                        </Button>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 px-3 rounded-lg text-xs font-medium gap-1"
                        onClick={() =>
                          setExpandedStudentId(
                            isExpanded ? null : student.userId,
                          )
                        }
                      >
                        Manage
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {isExpanded && selectedCohortId && (
                    <StudentOrientationDetailPanel
                      cohortId={selectedCohortId}
                      studentUserId={student.userId}
                      hasOrientationRecord={Boolean(student.hasOrientationRecord)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Info box */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-3">
          <GraduationCap className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
          <div className="text-xs text-blue-700 space-y-1">
            <p className="font-semibold">About O-1 (Welcome Session)</p>
            <p>
              Per WABON compliance (WAC 246-841A-440), item O-1 "Welcome session
              attendance" can only be verified by an Instructor or Admin after the
              student physically attends the welcome session. Students see this item
              as read-only on their checklist. Items O-2 through O-9 are
              self-reported by students.
            </p>
          </div>
        </div>
      </div>
    </InstructorLayout>
  );
};

export default InstructorOrientationPage;
