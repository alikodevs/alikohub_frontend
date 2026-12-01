import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  healthAdminService,
  type CreateRefundPayload,
  type FacilityQueryParams,
  type HealthApprovalQueryParams,
  type ProgramDocumentQueryParams,
  type RefundQueryParams,
  type ReviewerQueryParams,
} from "../services/healthAdminService";
import {
  healthReviewerService,
  type ReviewerRequestQueryParams,
} from "../services/healthReviewerService";

const getErrMsg = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || fallback;

// ─── Health Admin Hooks ──────────────────────────────────────────────────────

export const useHealthAdminDashboard = () =>
  useQuery({
    queryKey: ["health-admin", "dashboard"],
    queryFn: healthAdminService.getDashboard,
    staleTime: 30_000,
  });

export const useHealthAdminApprovals = (params?: HealthApprovalQueryParams) =>
  useQuery({
    queryKey: ["health-admin", "approvals", params],
    queryFn: () => healthAdminService.listApprovals(params),
  });

export const useHealthAdminApprovalDetail = (id?: number | string) =>
  useQuery({
    queryKey: ["health-admin", "approval", id],
    queryFn: () => healthAdminService.getApprovalById(id!),
    enabled: Boolean(id),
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
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to add approval")),
  });
};

export const useUpdateApproval = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: Record<string, unknown> }) =>
      healthAdminService.updateApproval(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "approvals"] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success("Regulatory approval updated");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to update approval")),
  });
};

export const useDeleteApproval = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => healthAdminService.deleteApproval(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "approvals"] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success("Regulatory approval removed");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to remove approval")),
  });
};

export const useProgramDocuments = (params?: ProgramDocumentQueryParams) =>
  useQuery({
    queryKey: ["health-admin", "program-documents", params],
    queryFn: () => healthAdminService.listProgramDocuments(params),
  });

export const useProgramDocumentDetail = (id?: number | string) =>
  useQuery({
    queryKey: ["health-admin", "program-document", id],
    queryFn: () => healthAdminService.getProgramDocumentById(id!),
    enabled: Boolean(id),
  });

export const useCreateProgramDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.createProgramDocument,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "program-documents"] });
      toast.success("Program document added");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to add document")),
  });
};

export const useUpdateProgramDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number | string;
      payload: {
        courseId?: number | null;
        title?: string;
        category?: string;
        fileUrl?: string;
        sharedWithReviewer?: boolean;
      };
    }) => healthAdminService.updateProgramDocument(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "program-documents"] });
      toast.success("Program document updated");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to update document")),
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
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to remove document")),
  });
};

export const useHealthAdminContentLibrary = (courseId?: number) =>
  useQuery({
    queryKey: ["health-admin", "content-library", courseId],
    queryFn: () => healthAdminService.getContentLibrary(courseId),
  });

export const useHealthAdminReviewers = (params?: ReviewerQueryParams) =>
  useQuery({
    queryKey: ["health-admin", "reviewers", params],
    queryFn: () => healthAdminService.listReviewers(params),
  });

export const useHealthAdminReviewerDetail = (id?: number | string) =>
  useQuery({
    queryKey: ["health-admin", "reviewer", id],
    queryFn: () => healthAdminService.getReviewerById(id!),
    enabled: Boolean(id),
  });

export const useInviteReviewer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.inviteReviewer,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "reviewers"] });
      toast.success("Reviewer invitation created");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to invite reviewer")),
  });
};

export const useUpdateReviewerStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number | string; status: string }) =>
      healthAdminService.updateReviewerStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "reviewers"] });
      toast.success("Reviewer status updated");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to update reviewer")),
  });
};

export const useDeleteReviewer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => healthAdminService.deleteReviewer(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "reviewers"] });
      toast.success("Reviewer access removed");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to remove reviewer")),
  });
};

export const useHealthAdminRefunds = (params?: RefundQueryParams) =>
  useQuery({
    queryKey: ["health-admin", "refunds", params],
    queryFn: () => healthAdminService.listRefunds(params),
  });

export const useHealthAdminRefundDetail = (id?: number | string) =>
  useQuery({
    queryKey: ["health-admin", "refund", id],
    queryFn: () => healthAdminService.getRefundById(id!),
    enabled: Boolean(id),
  });

export const useCreateRefund = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateRefundPayload) => healthAdminService.createRefund(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "refunds"] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success("Refund request recorded");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to create refund request")),
  });
};

export const useUpdateRefund = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number | string; status: string }) =>
      healthAdminService.updateRefund(id, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "refunds"] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success("Refund status updated");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to update refund")),
  });
};

export const useDeleteRefund = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => healthAdminService.deleteRefund(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "refunds"] });
      qc.invalidateQueries({ queryKey: ["health-admin", "dashboard"] });
      toast.success("Refund request deleted");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to delete refund")),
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

export const useHealthAdminFacilities = (params?: FacilityQueryParams) =>
  useQuery({
    queryKey: ["health-admin", "facilities", params],
    queryFn: () => healthAdminService.listFacilities(params),
  });

export const useFacilityDetail = (id?: number | string) =>
  useQuery({
    queryKey: ["health-admin", "facility", id],
    queryFn: () => healthAdminService.getFacilityById(id!),
    enabled: Boolean(id),
  });

export const useCreateFacility = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: healthAdminService.createFacility,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "facilities"] });
      toast.success("Clinical facility added");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to add facility")),
  });
};

export const useUpdateFacility = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: Record<string, unknown> }) =>
      healthAdminService.updateFacility(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "facilities"] });
      toast.success("Clinical facility updated");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to update facility")),
  });
};

export const useDeleteFacility = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => healthAdminService.deleteFacility(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-admin", "facilities"] });
      toast.success("Clinical facility removed");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to remove facility")),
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
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to update lock state")),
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
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to verify DOH credential")),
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

export const useReviewerRequests = (params?: ReviewerRequestQueryParams) =>
  useQuery({
    queryKey: ["health-reviewer", "requests", params],
    queryFn: () => healthReviewerService.listRequests(params),
  });

export const useReviewerRequestDetail = (id?: number | string) =>
  useQuery({
    queryKey: ["health-reviewer", "request", id],
    queryFn: () => healthReviewerService.getRequestById(id!),
    enabled: Boolean(id),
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
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to create request")),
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
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to post reply")),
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
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to update status")),
  });
};

export const useDeleteReviewerRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => healthReviewerService.deleteRequest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-reviewer", "requests"] });
      qc.invalidateQueries({ queryKey: ["health-reviewer", "overview"] });
      toast.success("Reviewer request deleted");
    },
    onError: (e: unknown) => toast.error(getErrMsg(e, "Failed to delete request")),
  });
};

