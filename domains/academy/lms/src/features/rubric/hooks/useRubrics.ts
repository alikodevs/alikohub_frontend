import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { rubricService } from "../services/rubricService";
import type {
  CreateRubricDto,
  EvaluateRubricDto,
  RubricType,
} from "../types";
import { toast } from "sonner";

export const useRubricsList = (params?: {
  type?: RubricType | string;
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}) => {
  return useQuery({
    queryKey: ["rubrics", params],
    queryFn: () => rubricService.getRubrics(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useRubricDetail = (id?: string) => {
  return useQuery({
    queryKey: ["rubric", id],
    queryFn: () => rubricService.getRubricById(id!),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateRubricMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateRubricDto) => rubricService.createRubric(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      toast.success("Standardized rubric created successfully");
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to create rubric";
      toast.error(msg);
    },
  });
};

export const useUpdateRubricMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateRubricDto> }) =>
      rubricService.updateRubric(id, dto),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      queryClient.invalidateQueries({ queryKey: ["rubric", vars.id] });
      toast.success("Rubric updated successfully");
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to update rubric";
      toast.error(msg);
    },
  });
};

export const useDeleteRubricMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => rubricService.deleteRubric(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      toast.success("Rubric deleted");
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to delete rubric";
      toast.error(msg);
    },
  });
};

const getRubricErr = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || fallback;

export const useCloneRubricMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ rubricId, newName }: { rubricId: string; newName: string }) =>
      rubricService.cloneRubric(rubricId, newName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      toast.success("Rubric cloned successfully");
    },
    onError: (err: unknown) => {
      toast.error(getRubricErr(err, "Failed to clone rubric"));
    },
  });
};

export const useEvaluateRubricMutation = () => {
  return useMutation({
    mutationFn: (dto: EvaluateRubricDto) => rubricService.evaluateRubric(dto),
    onError: (err: unknown) => {
      toast.error(getRubricErr(err, "Rubric evaluation failed"));
    },
  });
};
