import api from "@/lib/api";
import { extractListItems, type ListQueryParams } from "@/lib/pagination";

export interface ReviewerRequestQueryParams extends ListQueryParams {
  status?: string;
  category?: string;
  courseId?: number;
  cohortId?: number;
}

export const healthReviewerService = {
  getOverview: async (cohortId?: number) => {
    const { data } = await api.get("/health/reviewer/overview", {
      params: cohortId ? { cohortId } : undefined,
    });
    return data;
  },

  getProgramProfile: async () => {
    const { data } = await api.get("/health/reviewer/program-profile");
    return data;
  },

  getCurriculumUnits: async (courseId?: number) => {
    const { data } = await api.get("/health/reviewer/curriculum", {
      params: courseId ? { courseId } : undefined,
    });
    return data;
  },

  getUnitDetail: async (moduleId: number | string, cohortId?: number) => {
    const { data } = await api.get(`/health/reviewer/units/${moduleId}`, {
      params: cohortId ? { cohortId } : undefined,
    });
    return data;
  },

  getCohortRatios: async (cohortId: number | string) => {
    const { data } = await api.get(`/health/reviewer/cohorts/${cohortId}/ratios`);
    return data;
  },

  getCohortSeatTime: async (cohortId: number | string, masked = false) => {
    const { data } = await api.get(
      `/health/reviewer/cohorts/${cohortId}/seat-time`,
      { params: { masked: String(masked) } },
    );
    return data;
  },

  getStudentSeatTimeLog: async (cohortId: number | string, userId: string) => {
    const { data } = await api.get(
      `/health/reviewer/cohorts/${cohortId}/seat-time/${encodeURIComponent(userId)}`,
    );
    return data;
  },

  getCohortIntegrity: async (cohortId: number | string) => {
    const { data } = await api.get(
      `/health/reviewer/cohorts/${cohortId}/integrity`,
    );
    return data;
  },

  getCohortSkills: async (cohortId: number | string) => {
    const { data } = await api.get(`/health/reviewer/cohorts/${cohortId}/skills`);
    return data;
  },

  getCohortClinical: async (cohortId: number | string) => {
    const { data } = await api.get(
      `/health/reviewer/cohorts/${cohortId}/clinical`,
    );
    return data;
  },

  getFacultyCredentials: async () => {
    const { data } = await api.get("/health/reviewer/faculty");
    return data;
  },

  getClinicalFacilities: async () => {
    const { data } = await api.get("/health/reviewer/facilities");
    return data;
  },

  getCrosswalk: async (cohortId?: number) => {
    const { data } = await api.get("/health/reviewer/crosswalk", {
      params: cohortId ? { cohortId } : undefined,
    });
    return data;
  },

  exportEvidence: async (type: string, cohortId: number | string) => {
    const { data } = await api.get(
      `/health/reviewer/evidence-locker/export/${type}`,
      { params: { cohortId } },
    );
    return data;
  },

  listRequests: async (params?: ReviewerRequestQueryParams) => {
    const { data } = await api.get("/health/reviewer/requests", {
      params: { pageSize: 100, ...params },
    });
    return extractListItems(data);
  },

  getRequestById: async (id: number | string) => {
    const { data } = await api.get(`/health/reviewer/requests/${id}`);
    return data;
  },

  createRequest: async (payload: {
    courseId?: number;
    cohortId?: number;
    title: string;
    description?: string;
    category?: string;
    status?: string;
  }) => {
    const { data } = await api.post("/health/reviewer/requests", payload);
    return data;
  },

  replyToRequest: async (id: number | string, body: string) => {
    const { data } = await api.post(`/health/reviewer/requests/${id}/reply`, {
      body,
    });
    return data;
  },

  updateRequestStatus: async (id: number | string, status: string) => {
    const { data } = await api.patch(`/health/reviewer/requests/${id}/status`, {
      status,
    });
    return data;
  },

  deleteRequest: async (id: number | string) => {
    const { data } = await api.delete(`/health/reviewer/requests/${id}`);
    return data;
  },
};

