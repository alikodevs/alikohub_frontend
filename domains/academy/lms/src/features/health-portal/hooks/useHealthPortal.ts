import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { healthAdminService } from "../services/healthAdminService";
import { healthReviewerService } from "../services/healthReviewerService";

// ─── Health Admin Hooks ──────────────────────────────────────────────────────

export const useHealthAdminDashboard = () =>
  useQuery({
    queryKey: ["health-admin", "dashboard"],
    queryFn: healthAdminService.getDashboard,
    staleTime: 30_000,
  });

export const useHealthAdminApprovals = () =>
  useQuery({
    queryKey: ["health-admin", "approvals"],
    queryFn: healthAdminService.listApprovals,
  });

export const useCreateApproval = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.createApproval,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "approvals"] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success("Regulatory approval record added");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add approval"),
  });
};

export const useUpdateApproval = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: any }) =>
      healthAdminService.updateApproval(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "approvals"] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success("Regulatory approval updated");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update approval"),
  });
};

export const useProgramDocuments = () =>
  useQuery({
    queryKey: ["health-admin", "program-documents"],
    queryFn: healthAdminService.listProgramDocuments,
  });

export const useCreateProgramDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.createProgramDocument,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "program-documents"] });
      toast.success("Program document added");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add document"),
  });
};

export const useDeleteProgramDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.deleteProgramDocument,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "program-documents"] });
      toast.success("Program document removed");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to remove document"),
  });
};

export const useHealthAdminContentLibrary = (courseId?: number) =>
  useQuery({
    queryKey: ["health-admin", "content-library", courseId],
    queryFn: () => healthAdminService.getContentLibrary(courseId),
  });

export const useHealthAdminReviewers = () =>
  useQuery({
    queryKey: ["health-admin", "reviewers"],
    queryFn: healthAdminService.listReviewers,
  });

export const useInviteReviewer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.inviteReviewer,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "reviewers"] });
      toast.success("Reviewer invitation created");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to invite reviewer"),
  });
};

export const useUpdateReviewerStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      healthAdminService.updateReviewerStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "reviewers"] });
      toast.success("Reviewer status updated");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update reviewer"),
  });
};

export const useReviewerAuditLogs = (reviewerId?: number) =>
  useQuery({
    queryKey: ["health-admin", "reviewer-audit-logs", reviewerId],
    queryFn: () => healthAdminService.getReviewerAuditLogs(reviewerId),
  });

export const useHealthAdminAnalytics = () =>
  useQuery({
    queryKey: ["health-admin", "analytics"],
    queryFn: healthAdminService.getHealthAnalytics,
  });

export const useHealthAdminFacilities = () =>
  useQuery({
    queryKey: ["health-admin", "facilities"],
    queryFn: healthAdminService.listFacilities,
  });

export const useCreateFacility = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.createFacility,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "facilities"] });
      toast.success("Clinical facility added");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add facility"),
  });
};

export const useUpdateFacility = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: any }) =>
      healthAdminService.updateFacility(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "facilities"] });
      toast.success("Clinical facility updated");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update facility"),
  });
};

export const useCourseIntegrityAudit = (courseId?: number | string) =>
  useQuery({
    queryKey: ["health-admin", "integrity-audit", courseId],
    queryFn: () => healthAdminService.getCourseIntegrityAudit(courseId!),
    enabled: Boolean(courseId),
  });

export const useLockCourse = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, locked }: { courseId: number | string; locked: boolean }) =>
      healthAdminService.lockCourse(courseId, locked),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["admin-courses"] });
      qc.invalidateQueries({ queryKey: ["course", String(vars.courseId)] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success(vars.locked ? "Course version locked" : "Course version unlocked");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update lock state"),
  });
};

export const useVerifyDohCredential = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.verifyDohCredential,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-instructors"] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success("DOH credential verification recorded");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to verify DOH credential"),
  });
};

// ─── Health Reviewer Hooks ───────────────────────────────────────────────────

export const useReviewerOverview = (cohortId?: number) =>
  useQuery({
    queryKey: ["health-reviewer", "overview", cohortId],
    queryFn: () => healthReviewerService.getOverview(cohortId),
  });

export const useReviewerProgramProfile = () =>
  useQuery({
    queryKey: ["health-reviewer", "program-profile"],
    queryFn: healthReviewerService.getProgramProfile,
  });

export const useReviewerCurriculum = (courseId?: number) =>
  useQuery({
    queryKey: ["health-reviewer", "curriculum", courseId],
    queryFn: () => healthReviewerService.getCurriculumUnits(courseId),
  });

export const useReviewerUnitDetail = (moduleId?: number | string, cohortId?: number) =>
  useQuery({
    queryKey: ["health-reviewer", "unit", moduleId, cohortId],
    queryFn: () => healthReviewerService.getUnitDetail(moduleId!, cohortId),
    enabled: Boolean(moduleId),
  });

export const useReviewerCohortRatios = (cohortId?: number | string) =>
  useQuery({
    queryKey: ["health-reviewer", "ratios", cohortId],
    queryFn: () => healthReviewerService.getCohortRatios(cohortId!),
    enabled: Boolean(cohortId),
  });

export const useReviewerSeatTime = (cohortId?: number | string, masked = false) =>
  useQuery({
    queryKey: ["health-reviewer", "seat-time", cohortId, masked],
    queryFn: () => healthReviewerService.getCohortSeatTime(cohortId!, masked),
    enabled: Boolean(cohortId),
  });

export const useReviewerStudentSeatTimeLog = (
  cohortId?: number | string,
  userId?: string,
) =>
  useQuery({
    queryKey: ["health-reviewer", "student-seat-time", cohortId, userId],
    queryFn: () => healthReviewerService.getStudentSeatTimeLog(cohortId!, userId!),
    enabled: Boolean(cohortId && userId),
  });

export const useReviewerIntegrity = (cohortId?: number | string) =>
  useQuery({
    queryKey: ["health-reviewer", "integrity", cohortId],
    queryFn: () => healthReviewerService.getCohortIntegrity(cohortId!),
    enabled: Boolean(cohortId),
  });

export const useReviewerSkills = (cohortId?: number | string) =>
  useQuery({
    queryKey: ["health-reviewer", "skills", cohortId],
    queryFn: () => healthReviewerService.getCohortSkills(cohortId!),
    enabled: Boolean(cohortId),
  });

export const useReviewerClinical = (cohortId?: number | string) =>
  useQuery({
    queryKey: ["health-reviewer", "clinical", cohortId],
    queryFn: () => healthReviewerService.getCohortClinical(cohortId!),
    enabled: Boolean(cohortId),
  });

export const useReviewerFaculty = () =>
  useQuery({
    queryKey: ["health-reviewer", "faculty"],
    queryFn: healthReviewerService.getFacultyCredentials,
  });

export const useReviewerFacilities = () =>
  useQuery({
    queryKey: ["health-reviewer", "facilities"],
    queryFn: healthReviewerService.getClinicalFacilities,
  });

export const useReviewerCrosswalk = (cohortId?: number) =>
  useQuery({
    queryKey: ["health-reviewer", "crosswalk", cohortId],
    queryFn: () => healthReviewerService.getCrosswalk(cohortId),
  });

export const useReviewerRequests = () =>
  useQuery({
    queryKey: ["health-reviewer", "requests"],
    queryFn: healthReviewerService.listRequests,
  });

export const useCreateReviewerRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthReviewerService.createRequest,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-reviewer", "requests"] });
      qc.invalidateQueries({ queryKey: ["health-reviewer", "overview"] });
      toast.success("Request / finding submitted");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create request"),
  });
};

export const useReplyToReviewerRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number | string; body: string }) =>
      healthReviewerService.replyToRequest(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-reviewer", "requests"] });
      toast.success("Reply posted");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to post reply"),
  });
};

export const useUpdateReviewerRequestStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number | string; status: string }) =>
      healthReviewerService.updateRequestStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-reviewer", "requests"] });
      qc.invalidateQueries({ queryKey: ["health-reviewer", "overview"] });
      toast.success("Request status updated");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update status"),
  });
};

