import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  wabonComplianceService,
  type StudyGroupQueryParams,
} from "../services/wabonComplianceService";
import type { StudyGroup, CreateStudyGroupDto } from "../types";
import { extractListItems } from "@/lib/pagination";
import { toast } from "sonner";

export const useMyStudyGroups = (
  params?: StudyGroupQueryParams,
  enabled = true,
) => {
  return useQuery<StudyGroup[]>({
    queryKey: ["study-groups", "my", params],
    queryFn: () => wabonComplianceService.getMyStudyGroups(params),
    enabled,
  });
};

export const useCohortStudyGroups = (
  cohortId?: string | number,
  params?: Omit<StudyGroupQueryParams, "cohortId">,
) => {
  const numId = cohortId && !isNaN(Number(cohortId)) ? Number(cohortId) : null;
  return useQuery<StudyGroup[]>({
    queryKey: ["study-groups", "cohort", numId, params],
    queryFn: async () => {
      if (!numId) return [];
      try {
        const res = await wabonComplianceService.getCohortStudyGroups(
          numId,
          params,
        );
        return extractListItems<StudyGroup>(res, "studyGroups");
      } catch (err) {
        console.warn("[useCohortStudyGroups] Error loading cohort study groups:", err);
        return [];
      }
    },
    enabled: Boolean(numId),
  });
};

export const useStudyGroup = (id?: string | number) => {
  return useQuery<StudyGroup>({
    queryKey: ["study-groups", id],
    queryFn: () => wabonComplianceService.getStudyGroup(id!),
    enabled: Boolean(id),
  });
};

const getSgErr = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || fallback;

export const useCreateStudyGroupMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateStudyGroupDto) =>
      wabonComplianceService.createStudyGroup(dto),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["study-groups", "cohort", vars.cohortId],
      });
      toast.success("Study group created");
    },
    onError: (err: unknown) => {
      toast.error(getSgErr(err, "Failed to create study group"));
    },
  });
};

export const useJoinStudyGroupMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (studyGroupId: number) =>
      wabonComplianceService.joinStudyGroup(studyGroupId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["study-groups"],
      });
      toast.success("Joined study group");
    },
    onError: (err: unknown) => {
      toast.error(getSgErr(err, "Failed to join study group"));
    },
  });
};

export const useLeaveStudyGroupMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (studyGroupId: number | string) =>
      wabonComplianceService.leaveStudyGroup(studyGroupId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["study-groups"],
      });
      toast.success("Left study group");
    },
    onError: (err: unknown) => {
      toast.error(getSgErr(err, "Failed to leave study group"));
    },
  });
};

export const useUpdateStudyGroupMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: number | string;
      dto: { name?: string; description?: string; meetingUrl?: string };
    }) => wabonComplianceService.updateStudyGroup(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["study-groups"],
      });
      toast.success("Study group updated");
    },
    onError: (err: unknown) => {
      toast.error(getSgErr(err, "Failed to update study group"));
    },
  });
};

export const useDeleteStudyGroupMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) =>
      wabonComplianceService.deleteStudyGroup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["study-groups"],
      });
      toast.success("Study group removed");
    },
    onError: (err: unknown) => {
      toast.error(getSgErr(err, "Failed to delete study group"));
    },
  });
};

