import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  skillsLabService,
  type CheckoffsQueryParams,
  type InstructorCredentialDto,
  type InstructorDirectoryQueryParams,
  type SkillsQueryParams,
} from "../services/skillsLabService";
import type { SkillCheckoff, UpsertSkillDto } from "../types";
import { toast } from "sonner";

const getErrMsg = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || fallback;

export const useSkillsList = (params?: SkillsQueryParams) => {
  return useQuery({
    queryKey: ["skills-lab", "skills", params],
    queryFn: () => skillsLabService.getSkills(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useSkillsPaginated = (params?: SkillsQueryParams) => {
  return useQuery({
    queryKey: ["skills-lab", "skills-paginated", params],
    queryFn: () => skillsLabService.listSkills(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useSkillDetail = (skillId?: string | number) => {
  return useQuery({
    queryKey: ["skills-lab", "skill", skillId],
    queryFn: () => skillsLabService.getSkill(skillId!),
    enabled: Boolean(skillId),
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateSkillMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpsertSkillDto) => skillsLabService.createSkill(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["skills-lab", "skills"] });
      queryClient.invalidateQueries({
        queryKey: ["skills-lab", "skills-paginated"],
      });
      toast.success("Core competency skill registered");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to register core skill"));
    },
  });
};

export const useUpdateSkillMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      skillId,
      dto,
    }: {
      skillId: string | number;
      dto: UpsertSkillDto;
    }) => skillsLabService.updateSkill(skillId, dto),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["skills-lab", "skills"] });
      queryClient.invalidateQueries({
        queryKey: ["skills-lab", "skills-paginated"],
      });
      queryClient.invalidateQueries({
        queryKey: ["skills-lab", "skill", vars.skillId],
      });
      toast.success("Core competency skill updated");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to update core skill"));
    },
  });
};

export const useDeleteSkillMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (skillId: string | number) =>
      skillsLabService.deleteSkill(skillId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["skills-lab"] });
      toast.success("Core competency skill removed");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to delete core skill"));
    },
  });
};

export const useCheckoffsList = (
  params?: CheckoffsQueryParams,
  enabled = true,
) => {
  return useQuery({
    queryKey: ["skills-lab", "checkoffs", params],
    queryFn: () => skillsLabService.listCheckoffs(params),
    enabled,
  });
};

export const useCheckoffDetail = (checkoffId?: string | number) => {
  return useQuery({
    queryKey: ["skills-lab", "checkoff", checkoffId],
    queryFn: () => skillsLabService.getCheckoff(checkoffId!),
    enabled: Boolean(checkoffId),
  });
};

export const useStudentSkillsMatrix = (
  studentUserId?: string,
  cohortId?: string | number
) => {
  return useQuery({
    queryKey: ["skills-lab", "matrix", studentUserId, cohortId],
    queryFn: () => skillsLabService.getStudentMatrix(studentUserId!, cohortId!),
    enabled: Boolean(studentUserId && cohortId),
  });
};

export const useRecordCheckoffMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: Partial<SkillCheckoff>) =>
      skillsLabService.recordCheckoff(dto),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["skills-lab", "matrix", vars.studentUserId, vars.cohortId],
      });
      queryClient.invalidateQueries({ queryKey: ["skills-lab", "checkoffs"] });
      queryClient.invalidateQueries({
        queryKey: ["skills-lab", "cohort-summary"],
      });
      toast.success(
        vars.status === "PASSED" || vars.passed
          ? "Competency verified: PASSED"
          : "Skill checkoff recorded: Needs Practice"
      );
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to record checkoff"));
    },
  });
};

export const useUpdateCheckoffMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      checkoffId,
      dto,
    }: {
      checkoffId: string | number;
      dto: {
        passed?: boolean;
        status?: string;
        attempts?: number;
        comments?: string;
      };
    }) => skillsLabService.updateCheckoff(checkoffId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["skills-lab"] });
      toast.success("Skill checkoff record updated");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to update checkoff"));
    },
  });
};

export const useDeleteCheckoffMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (checkoffId: string | number) =>
      skillsLabService.deleteCheckoff(checkoffId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["skills-lab"] });
      toast.success("Skill checkoff record removed");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to delete checkoff"));
    },
  });
};

export const useInstructorCredentials = (instructorUserId?: string) => {
  return useQuery({
    queryKey: ["instructor-credentials", instructorUserId],
    queryFn: () => skillsLabService.getInstructorCredentials(instructorUserId!),
    enabled: Boolean(instructorUserId),
  });
};

export const useRegisterCredentialsMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: InstructorCredentialDto) =>
      skillsLabService.registerInstructorCredentials(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["instructor-credentials"] });
      queryClient.invalidateQueries({ queryKey: ["admin-instructors"] });
      toast.success("WABON RN Instructor Credentials registered!");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to register RN credentials."));
    },
  });
};

export const useUpdateCredentialsMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: Partial<InstructorCredentialDto>) =>
      skillsLabService.updateInstructorCredentials(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["instructor-credentials"] });
      queryClient.invalidateQueries({ queryKey: ["admin-instructors"] });
      toast.success("RN Instructor Credentials updated!");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to update RN credentials."));
    },
  });
};

export const useDeleteCredentialsMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (instructorUserId: string) =>
      skillsLabService.deleteInstructorCredentials(instructorUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["instructor-credentials"] });
      queryClient.invalidateQueries({ queryKey: ["admin-instructors"] });
      toast.success("Instructor credentials removed");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to remove credentials."));
    },
  });
};

export const useAllInstructorsList = (
  params?: InstructorDirectoryQueryParams,
) => {
  return useQuery({
    queryKey: ["admin-instructors", "directory", params],
    queryFn: () => skillsLabService.listAllInstructors(params),
  });
};

export const useCohortSkillsSummary = (cohortId?: string | number) => {
  return useQuery({
    queryKey: ["skills-lab", "cohort-summary", cohortId],
    queryFn: () => skillsLabService.getCohortSkillsSummary(cohortId!),
    enabled: Boolean(cohortId),
    staleTime: 60 * 1000,
  });
};
