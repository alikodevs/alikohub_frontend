import api from "@/lib/api";
import type {
  OrientationStatus,
  OrientationListQuery,
  PaginatedOrientationList,
  CreateOrientationPayload,
  UpdateOrientationPayload,
  CompleteOrientationPayload,
  UpdateOrientationItemPayload,
  DeleteOrientationItemPayload,
} from "../types";

const isRetryablePrefixError = (err: unknown): boolean => {
  const status = (err as { response?: { status?: number } })?.response?.status;
  return status === 404 || status === 400;
};

async function withAcademyFallback<T>(
  primary: () => Promise<T>,
  fallback: () => Promise<T>,
  retryOnBadRequest = false,
): Promise<T> {
  try {
    return await primary();
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 404 || (retryOnBadRequest && isRetryablePrefixError(err))) {
      return await fallback();
    }
    throw err;
  }
}

export const orientationService = {
  /**
   * List paginated orientation records (GET /orientation)
   */
  listOrientations: async (
    query?: OrientationListQuery,
  ): Promise<PaginatedOrientationList> => {
    const res = await withAcademyFallback(
      () => api.get<PaginatedOrientationList>("/orientation", { params: query }),
      () =>
        api.get<PaginatedOrientationList>("/academy/orientation", {
          params: query,
        }),
    );
    return res.data;
  },

  /**
   * Create/initialize an orientation record (POST /orientation)
   */
  createOrientation: async (
    payload: CreateOrientationPayload,
  ): Promise<OrientationStatus> => {
    const body = {
      ...payload,
      cohortId: Number(payload.cohortId),
    };
    const res = await withAcademyFallback(
      () => api.post<OrientationStatus>("/orientation", body),
      () => api.post<OrientationStatus>("/academy/orientation", body),
    );
    return res.data;
  },

  /**
   * Fetch orientation status & 9-item checklist for a cohort (GET /orientation/status/:cohortId or /orientation/:cohortId)
   * Supports optional ?userId= for instructors/admins inspecting a specific student.
   */
  getOrientationStatus: async (
    cohortId: number,
    userId?: string,
  ): Promise<OrientationStatus> => {
    const config = userId ? { params: { userId } } : undefined;
    const res = await withAcademyFallback(
      () =>
        api.get<OrientationStatus>(
          `/academy/orientation/status/${cohortId}`,
          config,
        ),
      () =>
        api.get<OrientationStatus>(`/orientation/status/${cohortId}`, config),
      true,
    );
    return res.data;
  },

  /**
   * Update bulk orientation checklist items or flags (PATCH /orientation/:cohortId)
   */
  updateOrientation: async (
    cohortId: number,
    payload: UpdateOrientationPayload,
  ): Promise<OrientationStatus> => {
    const res = await withAcademyFallback(
      () => api.patch<OrientationStatus>(`/orientation/${cohortId}`, payload),
      () =>
        api.patch<OrientationStatus>(
          `/academy/orientation/${cohortId}`,
          payload,
        ),
    );
    return res.data;
  },

  /**
   * Complete mandatory student orientation gate (POST /orientation/complete)
   */
  completeOrientation: async (
    payload: CompleteOrientationPayload,
  ): Promise<OrientationStatus> => {
    const strictPayload = {
      cohortId: Number(payload.cohortId),
      orientationAttended: true as const,
      lmsTutorialCompleted: true as const,
      netiquetteSigned: true as const,
    };

    const res = await withAcademyFallback(
      () =>
        api.post<OrientationStatus>(
          "/academy/orientation/complete",
          strictPayload,
        ),
      () =>
        api.post<OrientationStatus>("/orientation/complete", strictPayload),
    );
    return res.data;
  },

  /**
   * Verify O-1 (or another item) for a specific student in a cohort (PATCH /orientation/item)
   */
  verifyStudentOrientationItem: async (
    cohortId: number,
    studentUserId: string,
    itemKey: string,
    completed: boolean,
  ): Promise<OrientationStatus> => {
    return completed
      ? orientationService.updateOrientationItem({
          cohortId: Number(cohortId),
          itemKey,
          completed: true,
          targetUserId: studentUserId,
        })
      : orientationService.deleteOrientationItem({
          cohortId: Number(cohortId),
          itemKey,
          targetUserId: studentUserId,
        });
  },

  /**
   * Update individual orientation checklist item O-1..O-9 (PATCH /orientation/item)
   */
  updateOrientationItem: async (
    payload: UpdateOrientationItemPayload,
  ): Promise<OrientationStatus> => {
    const body = {
      cohortId: Number(payload.cohortId),
      itemKey: payload.itemKey,
      completed: Boolean(payload.completed),
      ...(payload.targetUserId ? { targetUserId: payload.targetUserId } : {}),
    };

    const res = await withAcademyFallback(
      () => api.patch<OrientationStatus>("/orientation/item", body),
      () => api.patch<OrientationStatus>("/academy/orientation/item", body),
    );
    return res.data;
  },

  /**
   * Uncheck/remove a single orientation item (DELETE /orientation/item)
   */
  deleteOrientationItem: async (
    payload: DeleteOrientationItemPayload,
  ): Promise<OrientationStatus> => {
    const body = {
      cohortId: Number(payload.cohortId),
      itemKey: payload.itemKey,
      ...(payload.targetUserId ? { targetUserId: payload.targetUserId } : {}),
    };

    const res = await withAcademyFallback(
      () =>
        api.delete<OrientationStatus>("/orientation/item", {
          data: body,
        }),
      () =>
        api.delete<OrientationStatus>("/academy/orientation/item", {
          data: body,
        }),
    );
    return res.data;
  },

  /**
   * Delete or reset an orientation record and clear Module 0 progress (DELETE /orientation/:cohortId)
   */
  deleteOrientation: async (
    cohortId: number,
    userId?: string,
  ): Promise<{ deleted: boolean; cohortId: number; userId: string }> => {
    const config = userId ? { params: { userId } } : undefined;
    const res = await withAcademyFallback(
      () =>
        api.delete<{ deleted: boolean; cohortId: number; userId: string }>(
          `/orientation/${cohortId}`,
          config,
        ),
      () =>
        api.delete<{ deleted: boolean; cohortId: number; userId: string }>(
          `/academy/orientation/${cohortId}`,
          config,
        ),
    );
    return res.data;
  },
};
