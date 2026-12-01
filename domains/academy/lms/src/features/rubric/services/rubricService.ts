import api from "@/lib/api";
import { extractListItems } from "@/lib/pagination";
import type {
  Rubric,
  CreateRubricDto,
  EvaluateRubricDto,
  RubricEvaluationResult,
  RubricType,
} from "../types";

const normalizeRubric = (raw: unknown): Rubric => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawCriteria = Array.isArray(r.criteria) ? r.criteria : [];
  return {
    ...(r as unknown as Rubric),
    id: String(r.id || r._id || ""),
    name: String(r.name || r.title || "Standardized Rubric"),
    description: String(r.description || ""),
    type: (String(r.type || "DISCUSSION") as RubricType),
    isActive: r.isActive !== false,
    criteria: rawCriteria.map((rawC, idx) => {
      const c = (rawC && typeof rawC === "object" ? rawC : {}) as Record<string, unknown>;
      const rawLevels = Array.isArray(c.levels) ? c.levels : [];
      return {
        ...(c as unknown as Rubric["criteria"][number]),
        id: c.id ? String(c.id) : `crit-${idx + 1}`,
        title: String(c.title || c.name || `Criterion ${idx + 1}`),
        description: String(c.description || ""),
        maxPoints: Number(c.maxPoints || c.points || 0),
        order: Number(c.order || idx + 1),
        levels: rawLevels.map((rawL, lIdx) => {
          const l = (rawL && typeof rawL === "object" ? rawL : {}) as Record<string, unknown>;
          return {
            ...(l as unknown as Rubric["criteria"][number]["levels"][number]),
            id: l.id ? String(l.id) : `lvl-${idx + 1}-${lIdx + 1}`,
            name: String(l.name || "Level"),
            description: String(l.description || ""),
            points: Number(l.points || 0),
            order: Number(l.order || lIdx + 1),
          };
        }),
      };
    }),
  };
};

export const rubricService = {
  /**
   * Create a new standardized multi-criteria rubric
   * Postman 3.3.2 / Backend: POST {{baseUrl}}/rubrics
   * Strictly matches createRubricSchema in apps/academy-service/src/rubrics/rubrics.validation.ts
   */
  createRubric: async (dto: CreateRubricDto): Promise<Rubric> => {
    const rawType = String(dto.type || "").toUpperCase();
    const rubricType = rawType === "DISCUSSION" ? "DISCUSSION" : "ASSIGNMENT";

    const payload = {
      name: (dto.name || dto.title || "Standardized Rubric").trim(),
      description: dto.description?.trim() || "",
      type: rubricType,
      isActive: dto.isActive !== false,
      criteria: (dto.criteria || []).map((c, cIdx) => ({
        title: (c.title || c.name || `Criterion ${cIdx + 1}`).trim(),
        description: c.description?.trim() || "",
        maxPoints: Math.max(0.1, Number(c.maxPoints) || 10),
        order: c.order ?? cIdx + 1,
        levels: (c.levels && c.levels.length > 0)
          ? c.levels.map((l, lIdx) => ({
              name: (l.name || `Level ${lIdx + 1}`).trim(),
              description: l.description?.trim() || "Demonstrates required standard.",
              points: Math.max(0, Number(l.points) || 0),
              order: l.order ?? lIdx + 1,
            }))
          : [
              {
                name: "Proficient",
                description: "Demonstrates required standard.",
                points: Math.max(0.1, Number(c.maxPoints) || 10),
                order: 1,
              },
              {
                name: "Unacceptable",
                description: "Does not meet standard.",
                points: 0,
                order: 2,
              },
            ],
      })),
    };

    const response = await api.post<Rubric>("/rubrics", payload);
    return normalizeRubric(response.data);
  },

  /**
   * List all rubrics, optionally filtered by type and active status
   * Postman 3.3.1 / Backend: GET {{baseUrl}}/rubrics
   */
  getRubrics: async (params?: {
    type?: RubricType | string;
    isActive?: boolean;
    search?: string;
    page?: number;
    limit?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
  }): Promise<Rubric[]> => {
    const queryParams: Record<string, unknown> = {};
    if (params?.type && ["DISCUSSION", "ASSIGNMENT"].includes(params.type.toUpperCase())) {
      queryParams.type = params.type.toUpperCase();
    }
    if (params?.isActive !== undefined) {
      queryParams.isActive = params.isActive;
    }
    if (params?.search) {
      queryParams.search = params.search;
    }
    if (params?.page) {
      queryParams.page = params.page;
    }
    if (params?.limit || params?.pageSize) {
      queryParams.limit = params.limit ?? params.pageSize;
    }
    if (params?.sortBy) {
      queryParams.sortBy = params.sortBy;
    }
    if (params?.sortOrder) {
      queryParams.sortOrder = params.sortOrder;
    }

    const response = await api.get("/rubrics", {
      params: queryParams,
    });
    const rawList = extractListItems(response.data, "rubrics");
    return rawList.map(normalizeRubric);
  },

  /**
   * Retrieve rubric schema with complete criteria and level hierarchy
   * Postman 3.3.3: GET {{baseUrl}}/rubrics/{{rubricId}}
   */
  getRubricById: async (id: string): Promise<Rubric> => {
    const response = await api.get<Rubric>(`/rubrics/${id}`);
    return normalizeRubric(response.data);
  },

  /**
   * Update an existing rubric
   * Backend: PATCH /rubrics/:id
   */
  updateRubric: async (
    id: string,
    dto: Partial<CreateRubricDto>,
  ): Promise<Rubric> => {
    const response = await api.patch<Rubric>(`/rubrics/${id}`, dto);
    return normalizeRubric(response.data);
  },

  /**
   * Delete a rubric
   * Backend: DELETE /rubrics/:id
   */
  deleteRubric: async (id: string) => {
    const response = await api.delete(`/rubrics/${id}`);
    return response.data;
  },

  /**
   * Duplicate a rubric and its nested criteria/levels
   * Postman 3.3.6: POST {{baseUrl}}/rubrics/{{rubricId}}/clone
   */
  cloneRubric: async (
    rubricId: string,
    newName?: string
  ): Promise<Rubric> => {
    const response = await api.post<Rubric>(`/rubrics/${rubricId}/clone`, {
      rubricId,
      newName: newName || undefined,
    });
    return normalizeRubric(response.data);
  },

  /**
   * Calculate weighted score and generate standardized rubric evaluation feedback
   * Postman 3.3.5 / Backend: POST {{baseUrl}}/rubrics/evaluate
   */
  evaluateRubric: async (
    dto: EvaluateRubricDto
  ): Promise<RubricEvaluationResult> => {
    const scores = dto.scores || dto.criteriaScores || (dto.ratings ? dto.ratings.map((r) => ({
      criterionId: String(r.criterionId),
      points: Math.max(0, Number(r.points) || 0),
      feedback: r.feedback || "",
    })) : undefined);

    const payload: Record<string, unknown> = {
      rubricId: String(dto.rubricId),
    };

    if (scores && scores.length > 0) {
      payload.scores = scores;
    } else if (dto.selectedLevelIds && dto.selectedLevelIds.length > 0) {
      payload.selectedLevelIds = dto.selectedLevelIds;
    }

    if (dto.studentId || dto.studentUserId) {
      payload.studentId = dto.studentId || dto.studentUserId;
    }
    if (dto.evaluatorId) {
      payload.evaluatorId = dto.evaluatorId;
    }
    if (dto.overallFeedback || dto.customFeedback) {
      payload.overallFeedback = dto.overallFeedback || dto.customFeedback;
      payload.customFeedback = dto.customFeedback || dto.overallFeedback;
    }

    const response = await api.post<RubricEvaluationResult>(
      "/rubrics/evaluate",
      payload
    );
    return response.data;
  },
};
