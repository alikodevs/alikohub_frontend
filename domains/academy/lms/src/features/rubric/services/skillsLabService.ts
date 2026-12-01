import api from "@/lib/api";
import {
  extractPaginatedResponse,
  type ListQueryParams,
  type PaginatedResponse,
} from "@/lib/pagination";
import type {
  Skill,
  SkillCheckoff,
  SkillsLabMatrix,
  UpsertSkillDto,
} from "../types";

export interface SkillsQueryParams extends ListQueryParams {
  category?: string;
  taughtInUnit?: string;
}

export interface CheckoffsQueryParams extends ListQueryParams {
  cohortId?: number | string;
  skillId?: number | string;
  studentUserId?: string;
  passed?: boolean;
}

export interface InstructorDirectoryQueryParams extends ListQueryParams {
  dohVerified?: boolean;
  approved?: boolean;
}

export interface InstructorCredentialDto {
  rnLicenseNumber: string;
  rnLicenseExpiration: string;
  yearsLongTermCareExp: number;
  trainTheTrainerCertUrl?: string;
  wabonApprovalLetterUrl?: string;
}

export interface InstructorCredentialRecord extends InstructorCredentialDto {
  id?: number | string;
  userId?: string;
  firebaseId?: string;
  approved?: boolean;
  isDirectorApproved?: boolean;
  complianceStatus?: string;
  approvedAt?: string | null;
  dohVerifiedAt?: string | null;
  isTrainTheTrainerCertified?: boolean;
  user?: {
    firebaseId?: string;
    firstname?: string;
    lastname?: string;
    email?: string;
  };
}

export interface CohortSkillsSummary {
  cohortId?: number;
  totalStudents?: number;
  enrolledStudents?: number;
  ratio?: string;
  ratioCompliant?: boolean;
  labRatio?:
    | string
    | {
        enrolledStudents?: number;
        instructorCount?: number;
        currentRatio?: string;
        maxAllowedRatio?: string;
        isWithinRatio?: boolean;
      };
}

function normalizeSkill(raw: unknown): Skill {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawSteps = Array.isArray(s.criticalSteps)
    ? s.criticalSteps
    : Array.isArray(s.steps)
      ? s.steps
      : [];
  const criticalSteps = rawSteps.map((step) => String(step));
  const title = String(s.title ?? s.name ?? "");
  const name = String(s.name ?? s.title ?? "");

  return {
    ...(s as unknown as Skill),
    id: (s.id as string | number) ?? "",
    skillNumber: String(s.skillNumber ?? ""),
    title,
    name,
    category: String(s.category ?? ""),
    description: String(s.description ?? ""),
    criticalSteps,
    steps: criticalSteps,
    passingScore: Number(s.passingScore ?? 0),
    taughtInUnit: typeof s.taughtInUnit === "string" ? s.taughtInUnit : s.taughtInUnit === null ? null : undefined,
    demoVideoUrl: typeof s.demoVideoUrl === "string" ? s.demoVideoUrl : s.demoVideoUrl === null ? null : undefined,
  };
}

function buildSkillPayload(dto: UpsertSkillDto, isUpdate = false): Record<string, unknown> {
  const steps = Array.isArray(dto.steps)
    ? dto.steps
    : Array.isArray(dto.criticalSteps)
      ? dto.criticalSteps
      : undefined;
  const payload: Record<string, unknown> = {};
  if (dto.skillNumber !== undefined) payload.skillNumber = dto.skillNumber.trim();
  const resolvedName = dto.name ?? dto.title;
  if (resolvedName !== undefined) payload.name = resolvedName.trim();
  if (dto.category !== undefined) payload.category = dto.category.trim();
  if (steps !== undefined) payload.steps = steps;
  else if (!isUpdate) payload.steps = [];
  if (dto.taughtInUnit !== undefined) {
    payload.taughtInUnit = dto.taughtInUnit ? dto.taughtInUnit.trim() : null;
  }
  if (dto.demoVideoUrl !== undefined) {
    payload.demoVideoUrl = dto.demoVideoUrl ? dto.demoVideoUrl.trim() : null;
  }
  return payload;
}

export const skillsLabService = {
  /**
   * Register a new core NA competency skill
   * Backend: POST /skills-lab/skills (CreateCoreSkillSchema)
   */
  createSkill: async (dto: UpsertSkillDto): Promise<Skill> => {
    const payload = buildSkillPayload(dto, false);
    const response = await api.post("/skills-lab/skills", payload);
    return normalizeSkill(response.data);
  },

  /**
   * List core nursing assistant skills (paginated envelope aware)
   * GET /skills-lab/skills
   */
  listSkills: async (
    params?: SkillsQueryParams,
  ): Promise<PaginatedResponse<Skill>> => {
    const response = await api.get("/skills-lab/skills", { params });
    const paginated = extractPaginatedResponse<unknown>(response.data, "skills");
    return {
      ...paginated,
      items: paginated.items.map(normalizeSkill),
    };
  },

  /**
   * List all core nursing assistant skills as an array
   * GET /skills-lab/skills
   */
  getSkills: async (params?: SkillsQueryParams): Promise<Skill[]> => {
    const result = await skillsLabService.listSkills({
      pageSize: 100,
      ...params,
    });
    return result.items;
  },

  /**
   * Record skill checkoff evaluation attempt with critical step verification
   * Backend: POST /skills-lab/checkoffs
   */
  recordCheckoff: async (
    dto: Partial<SkillCheckoff> & { passed?: boolean; attempts?: number; comments?: string }
  ): Promise<SkillCheckoff> => {
    const isPassed =
      dto.passed !== undefined
        ? Boolean(dto.passed)
        : dto.status === "PASSED" || dto.status === "SATISFACTORY";

    const notesText =
      dto.evaluatorNotes ||
      dto.comments ||
      dto.notes ||
      "";

    const payload = {
      skillId: Number(dto.skillId),
      studentUserId: dto.studentUserId || "",
      cohortId: Number(dto.cohortId),
      status: dto.status || (isPassed ? "PASSED" : "FAILED"),
      attemptNumber: Number(dto.attemptNumber || dto.attempts || 1),
      evaluatorNotes: notesText,
      // Compatibility fields for backend Joi validation:
      passed: isPassed,
      attempts: Number(dto.attempts || dto.attemptNumber || 1),
      comments: notesText,
    };
    const response = await api.post<SkillCheckoff>(
      "/skills-lab/checkoffs",
      payload
    );
    return response.data;
  },

  /**
   * Update skill checkoff record (retake / verification)
   * Backend: PATCH /skills-lab/checkoffs/:checkoffId
   */
  updateCheckoff: async (
    checkoffId: string | number,
    dto: { passed?: boolean; status?: string; attempts?: number; comments?: string; evaluatorNotes?: string; notes?: string }
  ): Promise<SkillCheckoff> => {
    const isPassed =
      dto.passed !== undefined
        ? Boolean(dto.passed)
        : dto.status ? (dto.status === "PASSED" || dto.status === "SATISFACTORY") : undefined;

    const commentsText =
      dto.comments ||
      dto.evaluatorNotes ||
      dto.notes;

    const payload: Record<string, unknown> = {};
    if (isPassed !== undefined) payload.passed = isPassed;
    if (dto.attempts !== undefined) payload.attempts = Number(dto.attempts);
    if (commentsText !== undefined) payload.comments = commentsText;

    const response = await api.patch<SkillCheckoff>(
      `/skills-lab/checkoffs/${checkoffId}`,
      payload
    );
    return response.data;
  },

  /**
   * List recorded skill checkoff attempts (filterable & paginated)
   * Backend: GET /skills-lab/checkoffs
   */
  listCheckoffs: async (
    params?: CheckoffsQueryParams,
  ): Promise<PaginatedResponse<SkillCheckoff>> => {
    const response = await api.get("/skills-lab/checkoffs", { params });
    return extractPaginatedResponse<SkillCheckoff>(response.data, "checkoffs");
  },

  /**
   * Get single skill checkoff attempt by ID
   * Backend: GET /skills-lab/checkoffs/:checkoffId
   */
  getCheckoff: async (checkoffId: string | number): Promise<SkillCheckoff> => {
    const response = await api.get<SkillCheckoff>(
      `/skills-lab/checkoffs/${checkoffId}`,
    );
    return response.data;
  },

  /**
   * Delete skill checkoff attempt by ID
   * Backend: DELETE /skills-lab/checkoffs/:checkoffId
   */
  deleteCheckoff: async (checkoffId: string | number): Promise<unknown> => {
    const response = await api.delete(`/skills-lab/checkoffs/${checkoffId}`);
    return response.data;
  },

  /**
   * Update core skill definition
   * Backend: PATCH /skills-lab/skills/:skillId
   */
  updateSkill: async (
    skillId: string | number,
    dto: UpsertSkillDto,
  ): Promise<Skill> => {
    const payload = buildSkillPayload(dto, true);
    const response = await api.patch(`/skills-lab/skills/${skillId}`, payload);
    return normalizeSkill(response.data);
  },

  /**
   * Delete core skill definition
   * Backend: DELETE /skills-lab/skills/:skillId
   */
  deleteSkill: async (skillId: string | number): Promise<unknown> => {
    const response = await api.delete(`/skills-lab/skills/${skillId}`);
    return response.data;
  },

  /**
   * Get core skill by ID
   * Backend: GET /skills-lab/skills/:skillId
   */
  getSkill: async (skillId: string | number): Promise<Skill> => {
    const response = await api.get(`/skills-lab/skills/${skillId}`);
    return normalizeSkill(response.data);
  },

  /**
   * Get student skills lab matrix
   * Backend: GET /skills-lab/matrix/student/:studentUserId/cohort/:cohortId
   */
  getStudentMatrix: async (
    studentUserId: string,
    cohortId: string | number
  ): Promise<SkillsLabMatrix> => {
    const response = await api.get<SkillsLabMatrix>(
      `/skills-lab/matrix/student/${studentUserId}/cohort/${cohortId}`
    );
    return response.data;
  },

  /**
   * Register Instructor WABON RN Credentials
   * Backend: POST /instructors/credentials
   */
  registerInstructorCredentials: async (dto: {
    rnLicenseNumber: string;
    rnLicenseExpiration: string;
    yearsLongTermCareExp: number;
    trainTheTrainerCertUrl?: string;
    wabonApprovalLetterUrl?: string;
  }): Promise<InstructorCredentialRecord> => {
    const response = await api.post<InstructorCredentialRecord>(
      "/instructors/credentials",
      dto,
    );
    return response.data;
  },

  /**
   * Update Instructor WABON RN Credentials
   * Backend: PUT /instructors/credentials (UpdateCredentialSchema)
   */
  updateInstructorCredentials: async (dto: {
    rnLicenseNumber?: string;
    rnLicenseExpiration?: string;
    yearsLongTermCareExp?: number;
    trainTheTrainerCertUrl?: string;
    wabonApprovalLetterUrl?: string;
  }): Promise<InstructorCredentialRecord> => {
    const response = await api.put<InstructorCredentialRecord>(
      "/instructors/credentials",
      dto,
    );
    return response.data;
  },

  /**
   * Get Instructor WABON Credential
   * Backend: GET /instructors/credentials/:instructorUserId
   */
  getInstructorCredentials: async (
    instructorUserId: string,
  ): Promise<InstructorCredentialRecord | null> => {
    try {
      const response = await api.get<InstructorCredentialRecord>(
        `/instructors/credentials/${instructorUserId}`,
      );
      return response.data;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) return null;
      throw err;
    }
  },

  /**
   * Remove Instructor WABON Credentials
   * Backend: DELETE /instructors/credentials/:instructorUserId
   */
  deleteInstructorCredentials: async (
    instructorUserId: string,
  ): Promise<unknown> => {
    const response = await api.delete(
      `/instructors/credentials/${instructorUserId}`,
    );
    return response.data;
  },

  /**
   * List All Registered Instructors & Credentials (Admin / Commission Auditor)
   * Backend: GET /instructors/all
   */
  listAllInstructors: async (
    params?: InstructorDirectoryQueryParams,
  ): Promise<PaginatedResponse<InstructorCredentialRecord>> => {
    const response = await api.get("/instructors/all", { params });
    return extractPaginatedResponse<InstructorCredentialRecord>(
      response.data,
      "instructors",
    );
  },

  /**
   * Get Cohort Skills Lab Summary (10:1 lab ratio & progress)
   * Backend: GET /skills-lab/cohort/:cohortId/summary
   */
  getCohortSkillsSummary: async (
    cohortId: string | number,
  ): Promise<CohortSkillsSummary> => {
    const response = await api.get<CohortSkillsSummary>(
      `/skills-lab/cohort/${cohortId}/summary`,
    );
    return response.data;
  },
};
