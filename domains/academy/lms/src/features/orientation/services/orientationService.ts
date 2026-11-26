import api from "@/lib/api";
import type {
  OrientationStatus,
  CompleteOrientationPayload,
  UpdateOrientationItemPayload,
} from "../types";

export const orientationService = {
  /**
   * Fetch orientation status for a student's cohort
   * Verified Contract: GET {{baseUrl}}/academy/orientation/status/{{cohortId}}
   */
  getOrientationStatus: async (cohortId: number): Promise<OrientationStatus> => {
    try {
      const response = await api.get<OrientationStatus>(
        `/academy/orientation/status/${cohortId}`
      );
      return response.data;
    } catch (err: any) {
      // Fallback to direct path if proxy rewrite routes without prefix
      if (err?.response?.status === 404 || err?.response?.status === 400) {
        try {
          const fallback = await api.get<OrientationStatus>(
            `/orientation/status/${cohortId}`
          );
          return fallback.data;
        } catch {
          // Rethrow original error if fallback also fails
        }
      }
      throw err;
    }
  },

  /**
   * Complete mandatory student orientation gate
   * Verified Contract: POST {{baseUrl}}/academy/orientation/complete
   * Submits strictly the 4 verified required fields: cohortId, orientationAttended, lmsTutorialCompleted, netiquetteSigned
   */
  completeOrientation: async (
    payload: CompleteOrientationPayload
  ): Promise<any> => {
    const strictPayload = {
      cohortId: Number(payload.cohortId),
      orientationAttended: true as const,
      lmsTutorialCompleted: true as const,
      netiquetteSigned: true as const,
    };

    try {
      const response = await api.post(
        "/academy/orientation/complete",
        strictPayload
      );
      return response.data;
    } catch (err: any) {
      if (err?.response?.status === 404) {
        const fallback = await api.post(
          "/orientation/complete",
          strictPayload
        );
        return fallback.data;
      }
      throw err;
    }
  },

  /**
   * Verify O-1 (Welcome session) for a specific student in a cohort
   * Backend contract (orientation.controller.ts): PATCH /orientation/item with { cohortId, itemKey, completed, targetUserId }
   */
  verifyStudentOrientationItem: async (
    cohortId: number,
    studentUserId: string,
    itemKey: string,
    completed: boolean
  ): Promise<any> => {
    const body = {
      cohortId: Number(cohortId),
      itemKey,
      completed: Boolean(completed),
      targetUserId: studentUserId,
    };

    try {
      const response = await api.patch("/orientation/item", body);
      return response.data;
    } catch (err: any) {
      if (err?.response?.status === 404) {
        const fallback = await api.patch("/academy/orientation/item", body);
        return fallback.data;
      }
      throw err;
    }
  },

  /**
   * Update individual orientation checklist item (O-1..O-9)
   * Endpoint: PATCH /orientation/item (O-1 requires INSTRUCTOR/ADMIN)
   */
  updateOrientationItem: async (
    payload: UpdateOrientationItemPayload
  ): Promise<OrientationStatus | any> => {
    const body = {
      cohortId: Number(payload.cohortId),
      itemKey: payload.itemKey,
      completed: Boolean(payload.completed),
    };

    try {
      const response = await api.patch("/orientation/item", body);
      return response.data;
    } catch (err: any) {
      if (err?.response?.status === 404) {
        const fallback = await api.patch("/academy/orientation/item", body);
        return fallback.data;
      }
      throw err;
    }
  },
};
