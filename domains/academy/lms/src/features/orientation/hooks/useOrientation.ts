import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { orientationService } from "../services/orientationService";
import type {
  CompleteOrientationPayload,
  CreateOrientationPayload,
  DeleteOrientationItemPayload,
  OrientationChecklistItemState,
  OrientationListQuery,
  OrientationStatus,
  PaginatedOrientationList,
  UpdateOrientationItemPayload,
  UpdateOrientationPayload,
} from "../types";
import {
  extractOrientationChecklistMap,
  normalizeOrientationCode,
} from "../utils";
import { toast } from "sonner";

const extractApiError = (err: unknown, fallback: string): string => {
  const apiMsg =
    err && typeof err === "object" && "response" in err
      ? (err as { response?: { data?: { message?: string | string[] } } })
          .response?.data?.message
      : undefined;
  if (Array.isArray(apiMsg) && apiMsg.length > 0) return apiMsg.join(", ");
  if (typeof apiMsg === "string" && apiMsg) return apiMsg;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
};

const invalidateOrientationQueries = (
  queryClient: QueryClient,
  cohortId?: number,
) => {
  if (cohortId) {
    queryClient.invalidateQueries({
      queryKey: ["orientation-status", cohortId],
    });
    queryClient.invalidateQueries({
      queryKey: ["admissions-my-application", cohortId],
    });
    queryClient.invalidateQueries({
      queryKey: ["cohort-admissions", cohortId],
    });
  }
  queryClient.invalidateQueries({ queryKey: ["orientation-status"] });
  queryClient.invalidateQueries({ queryKey: ["orientations-list"] });
  queryClient.invalidateQueries({ queryKey: ["admissions"] });
  queryClient.invalidateQueries({ queryKey: ["health-dashboard"] });
  queryClient.invalidateQueries({ queryKey: ["health-cohort-schedule"] });
  queryClient.invalidateQueries({ queryKey: ["health-unit-summary"] });
  queryClient.invalidateQueries({ queryKey: ["course-report"] });
  queryClient.invalidateQueries({ queryKey: ["lesson-complete"] });
  queryClient.invalidateQueries({ queryKey: ["course"] });
  queryClient.invalidateQueries({ queryKey: ["enrollments"] });
  queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
};

export const useOrientationStatus = (
  cohortId?: number | null,
  userId?: string | null,
) => {
  return useQuery<OrientationStatus>({
    queryKey: ["orientation-status", cohortId, userId ?? "self"],
    queryFn: () => {
      if (!cohortId) {
        throw new Error("Cohort ID required to check orientation status");
      }
      return orientationService.getOrientationStatus(
        cohortId,
        userId || undefined,
      );
    },
    enabled: typeof cohortId === "number" && !isNaN(cohortId) && cohortId > 0,
    staleTime: 60 * 1000,
    retry: 2,
  });
};

export const useOrientationsList = (
  query?: OrientationListQuery,
  enabled = true,
) => {
  return useQuery<PaginatedOrientationList>({
    queryKey: ["orientations-list", query],
    queryFn: () => orientationService.listOrientations(query),
    enabled,
    staleTime: 30 * 1000,
  });
};

export const useCreateOrientationMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateOrientationPayload) =>
      orientationService.createOrientation(payload),
    onSuccess: (_, variables) => {
      toast.success("Orientation record initialized.");
      invalidateOrientationQueries(queryClient, variables.cohortId);
    },
    onError: (err: unknown) => {
      toast.error("Initialization Failed", {
        description: extractApiError(err, "Failed to initialize orientation."),
      });
    },
  });
};

export const useUpdateOrientationMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cohortId,
      payload,
    }: {
      cohortId: number;
      payload: UpdateOrientationPayload;
    }) => orientationService.updateOrientation(cohortId, payload),
    onSuccess: (_, variables) => {
      toast.success("Orientation checklist updated.");
      invalidateOrientationQueries(queryClient, variables.cohortId);
    },
    onError: (err: unknown) => {
      toast.error("Orientation Update Failed", {
        description: extractApiError(err, "Failed to update orientation."),
      });
    },
  });
};

export const useCompleteOrientationMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CompleteOrientationPayload) =>
      orientationService.completeOrientation(payload),
    onSuccess: (_, variables) => {
      toast.success("Mandatory Orientation confirmed complete!", {
        description: "Course lessons and curriculum are now unlocked.",
      });
      invalidateOrientationQueries(queryClient, variables.cohortId);
    },
    onError: (err: unknown) => {
      toast.error("Orientation Submission Error", {
        description: extractApiError(
          err,
          "Failed to submit orientation completion. Please try again.",
        ),
      });
    },
  });
};

export const useUpdateOrientationItemMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateOrientationItemPayload) =>
      payload.completed
        ? orientationService.updateOrientationItem(payload)
        : orientationService.deleteOrientationItem({
            cohortId: payload.cohortId,
            itemKey: payload.itemKey,
            targetUserId: payload.targetUserId,
          }),
    onSuccess: (data, variables) => {
      queryClient.setQueryData(
        ["orientation-status", variables.cohortId, variables.targetUserId ?? "self"],
        (old: OrientationStatus | undefined) => {
          const base: Partial<OrientationStatus> =
            old && typeof old === "object" ? old : {};
          const incoming: Partial<OrientationStatus> =
            data && typeof data === "object" ? data : {};
          const serverChecklist = extractOrientationChecklistMap(
            incoming as OrientationStatus,
          );
          const hasServerChecklist = Object.keys(serverChecklist).length > 0;
          const mergedMap: Record<string, boolean> = hasServerChecklist
            ? serverChecklist
            : {
                ...extractOrientationChecklistMap(base as OrientationStatus),
                [normalizeOrientationCode(variables.itemKey)]: Boolean(
                  (incoming as { completed?: boolean })?.completed ??
                    variables.completed,
                ),
              };

          const serverChecklistArray = Array.isArray(incoming.checklist)
            ? incoming.checklist
            : null;
          const existingChecklistArray = serverChecklistArray?.length
            ? serverChecklistArray
            : Array.isArray(base.checklist)
              ? base.checklist
              : null;
          const nextChecklist:
            | OrientationChecklistItemState[]
            | Record<string, boolean> = existingChecklistArray
            ? existingChecklistArray.map((entry) => {
                const code = normalizeOrientationCode(
                  String(
                    entry?.key ||
                      entry?.code ||
                      entry?.itemKey ||
                      entry?.itemCode ||
                      "",
                  ),
                );
                return {
                  ...entry,
                  completed: code
                    ? Boolean(mergedMap[code])
                    : Boolean(entry?.completed),
                };
              })
            : mergedMap;

          return {
            ...base,
            ...incoming,
            checklist: nextChecklist,
            items: mergedMap,
          };
        },
      );
      invalidateOrientationQueries(queryClient, variables.cohortId);
    },
    onError: (err: unknown) => {
      toast.error("Checklist Update Error", {
        description: extractApiError(
          err,
          "Failed to update orientation checklist item.",
        ),
      });
    },
  });
};

export const useDeleteOrientationItemMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: DeleteOrientationItemPayload) =>
      orientationService.deleteOrientationItem(payload),
    onSuccess: (_, variables) => {
      invalidateOrientationQueries(queryClient, variables.cohortId);
    },
    onError: (err: unknown) => {
      toast.error("Checklist Remove Error", {
        description: extractApiError(
          err,
          "Failed to remove checklist item completion.",
        ),
      });
    },
  });
};

export const useDeleteOrientationMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cohortId,
      userId,
    }: {
      cohortId: number;
      userId?: string;
    }) => orientationService.deleteOrientation(cohortId, userId),
    onSuccess: (_, variables) => {
      toast.success("Orientation record reset.");
      invalidateOrientationQueries(queryClient, variables.cohortId);
    },
    onError: (err: unknown) => {
      toast.error("Reset Orientation Failed", {
        description: extractApiError(
          err,
          "Failed to reset student orientation record.",
        ),
      });
    },
  });
};
