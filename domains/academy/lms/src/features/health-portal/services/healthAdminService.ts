import api from "@/lib/api";
import { extractListItems, type ListQueryParams } from "@/lib/pagination";

export interface HealthApprovalQueryParams extends ListQueryParams {
  agency?: string;
  status?: string;
  courseId?: number;
}

export interface ProgramDocumentQueryParams extends ListQueryParams {
  category?: string;
  courseId?: number;
  sharedWithReviewer?: boolean;
}

export interface ReviewerQueryParams extends ListQueryParams {
  status?: string;
  agency?: string;
}

export interface FacilityQueryParams extends ListQueryParams {
  status?: string;
  unitType?: string;
  agreementSigned?: boolean;
}

export interface RefundQueryParams extends ListQueryParams {
  status?: string;
  cohortId?: number;
  userId?: string;
}

export interface CreateRefundPayload {
  userId?: string;
  cohortId?: number;
  enrollmentId?: number;
  withdrawalDate?: string;
  progressPercent: number;
  tuitionPaid: number;
  reason?: string;
}

export const healthAdminService = {
  getDashboard: async () => {
    const { data } = await api.get("/health/admin/dashboard");
    return data;
  },

  listApprovals: async (params?: HealthApprovalQueryParams) => {
    const { data } = await api.get("/health/admin/approvals", {
      params: { pageSize: 100, ...params },
    });
    return extractListItems(data);
  },

  getApprovalById: async (id: number | string) => {
    const { data } = await api.get(`/health/admin/approvals/${id}`);
    return data;
  },

  createApproval: async (payload: {
    courseId?: number;
    agency: string;
    title: string;
    statuteRef?: string;
    status?: string;
    nextStep?: string;
    submittedAt?: string;
    approvedAt?: string;
    notes?: string;
  }) => {
    const { data } = await api.post("/health/admin/approvals", payload);
    return data;
  },

  updateApproval: async (
    id: number | string,
    payload: {
      status?: string;
      nextStep?: string;
      notes?: string;
      submittedAt?: string | null;
      approvedAt?: string | null;
    },
  ) => {
    const { data } = await api.patch(`/health/admin/approvals/${id}`, payload);
    return data;
  },

  deleteApproval: async (id: number | string) => {
    const { data } = await api.delete(`/health/admin/approvals/${id}`);
    return data;
  },

  listProgramDocuments: async (params?: ProgramDocumentQueryParams) => {
    const { data } = await api.get("/health/admin/program-documents", {
      params: { pageSize: 100, ...params },
    });
    return extractListItems(data);
  },

  getProgramDocumentById: async (id: number | string) => {
    const { data } = await api.get(`/health/admin/program-documents/${id}`);
    return data;
  },

  createProgramDocument: async (payload: {
    courseId?: number;
    title: string;
    category?: string;
    fileUrl: string;
    sharedWithReviewer?: boolean;
  }) => {
    const { data } = await api.post("/health/admin/program-documents", payload);
    return data;
  },

  updateProgramDocument: async (
    id: number | string,
    payload: {
      courseId?: number | null;
      title?: string;
      category?: string;
      fileUrl?: string;
      sharedWithReviewer?: boolean;
    },
  ) => {
    const { data } = await api.patch(
      `/health/admin/program-documents/${id}`,
      payload,
    );
    return data;
  },

  deleteProgramDocument: async (id: number | string) => {
    const { data } = await api.delete(`/health/admin/program-documents/${id}`);
    return data;
  },

  archiveCourses: async (courseIds: number[]) => {
    const { data } = await api.post("/health/admin/cleanup/archive-courses", {
      courseIds,
    });
    return data;
  },

  getContentLibrary: async (courseId?: number) => {
    const { data } = await api.get("/health/admin/content-library", {
      params: courseId ? { courseId } : undefined,
    });
    return data;
  },

  listReviewers: async (params?: ReviewerQueryParams) => {
    const { data } = await api.get("/health/admin/reviewers", {
      params: { pageSize: 100, ...params },
    });
    return extractListItems(data);
  },

  getReviewerById: async (id: number | string) => {
    const { data } = await api.get(`/health/admin/reviewers/${id}`);
    return data;
  },

  inviteReviewer: async (payload: {
    email: string;
    userId?: string;
    agency?: string;
    reviewerTitle?: string;
    scope?: string;
    maskStudentNames?: boolean;
    expiresAt: string;
  }) => {
    const { data } = await api.post("/health/admin/reviewers", payload);
    return data;
  },

  updateReviewerStatus: async (id: number | string, status: string) => {
    const { data } = await api.patch(`/health/admin/reviewers/${id}/status`, {
      status,
    });
    return data;
  },

  deleteReviewer: async (id: number | string) => {
    const { data } = await api.delete(`/health/admin/reviewers/${id}`);
    return data;
  },

  getReviewerAuditLogs: async (reviewerId?: number) => {
    const { data } = await api.get("/health/admin/reviewers/audit-log", {
      params: reviewerId ? { reviewerId } : undefined,
    });
    return extractListItems(data);
  },

  listRefunds: async (params?: RefundQueryParams) => {
    const { data } = await api.get("/health/admin/refunds", {
      params: { pageSize: 100, ...params },
    });
    return extractListItems(data);
  },

  getRefundById: async (id: number | string) => {
    const { data } = await api.get(`/health/admin/refunds/${id}`);
    return data;
  },

  createRefund: async (payload: CreateRefundPayload) => {
    const { data } = await api.post("/health/admin/refunds", payload);
    return data;
  },

  updateRefund: async (
    id: number | string,
    payload: { status: string },
  ) => {
    const { data } = await api.patch(`/health/admin/refunds/${id}`, payload);
    return data;
  },

  deleteRefund: async (id: number | string) => {
    const { data } = await api.delete(`/health/admin/refunds/${id}`);
    return data;
  },

  getHealthAnalytics: async () => {
    const { data } = await api.get("/health/admin/analytics");
    return data;
  },

  listFacilities: async (params?: FacilityQueryParams) => {
    const { data } = await api.get("/health/admin/facilities", {
      params: { pageSize: 100, ...params },
    });
    return extractListItems(data);
  },

  getFacilityById: async (id: number | string) => {
    const { data } = await api.get(`/health/admin/facilities/${id}`);
    return data;
  },

  createFacility: async (payload: {
    name: string;
    unitType?: string;
    address?: string;
    agreementSigned?: boolean;
    agreementUrl?: string;
    agreementExpiresAt?: string;
    maxRatio?: number;
  }) => {
    const { data } = await api.post("/health/admin/facilities", payload);
    return data;
  },

  updateFacility: async (
    id: number | string,
    payload: {
      name?: string;
      unitType?: string;
      address?: string;
      agreementSigned?: boolean;
      agreementUrl?: string;
      agreementExpiresAt?: string | null;
      status?: string;
      maxRatio?: number;
    },
  ) => {
    const { data } = await api.patch(`/health/admin/facilities/${id}`, payload);
    return data;
  },

  deleteFacility: async (id: number | string) => {
    const { data } = await api.delete(`/health/admin/facilities/${id}`);
    return data;
  },

  getCourseIntegrityAudit: async (courseId: number | string) => {
    const { data } = await api.get(`/health/admin/integrity-audit/${courseId}`);
    return data;
  },

  lockCourse: async (courseId: number | string, locked: boolean) => {
    const { data } = await api.post(`/courses/${courseId}/lock`, { locked });
    return data;
  },

  verifyDohCredential: async (payload: {
    instructorUserId: string;
    roleTitle?: string;
    notes?: string;
    approve?: boolean;
  }) => {
    const { data } = await api.post("/instructors/verify-doh", payload);
    return data;
  },
};

