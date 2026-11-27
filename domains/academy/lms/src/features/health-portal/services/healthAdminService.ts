import api from "@/lib/api";

export const healthAdminService = {
  getDashboard: async () => {
    const { data } = await api.get("/health/admin/dashboard");
    return data;
  },

  listApprovals: async () => {
    const { data } = await api.get("/health/admin/approvals");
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
    id: number,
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

  listProgramDocuments: async () => {
    const { data } = await api.get("/health/admin/program-documents");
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

  deleteProgramDocument: async (id: number) => {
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

  listReviewers: async () => {
    const { data } = await api.get("/health/admin/reviewers");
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

  updateReviewerStatus: async (id: number, status: string) => {
    const { data } = await api.patch(`/health/admin/reviewers/${id}/status`, {
      status,
    });
    return data;
  },

  getReviewerAuditLogs: async (reviewerId?: number) => {
    const { data } = await api.get("/health/admin/reviewers/audit-log", {
      params: reviewerId ? { reviewerId } : undefined,
    });
    return data;
  },

  getHealthAnalytics: async () => {
    const { data } = await api.get("/health/admin/analytics");
    return data;
  },

  listFacilities: async () => {
    const { data } = await api.get("/health/admin/facilities");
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
    id: number,
    payload: {
      name?: string;
      unitType?: string;
      address?: string;
      agreementSigned?: boolean;
      agreementUrl?: string;
      agreementExpiresAt?: string | null;
      status?: string;
    },
  ) => {
    const { data } = await api.patch(`/health/admin/facilities/${id}`, payload);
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

