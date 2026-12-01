import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  wabonComplianceService,
  type ReadingQueryParams,
  type TextbookQueryParams,
} from "../services/wabonComplianceService";
import type {
  CourseTextbook,
  CurriculumCrosswalk,
  LessonReading,
} from "../types";
import { toast } from "sonner";

const getErrMsg = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || fallback;

export const useCourseCrosswalk = (courseId?: string | number) => {
  return useQuery<CurriculumCrosswalk>({
    queryKey: ["curriculum-crosswalk", "matrix", courseId],
    queryFn: () => wabonComplianceService.getCourseCrosswalk(courseId!),
    enabled: Boolean(courseId),
  });
};

export const useCourseTextbooks = (
  courseId?: string | number,
  params?: TextbookQueryParams,
) => {
  return useQuery<CourseTextbook[]>({
    queryKey: ["curriculum-crosswalk", "textbooks", courseId, params],
    queryFn: () => wabonComplianceService.getCourseTextbooks(courseId!, params),
    enabled: Boolean(courseId),
  });
};

export const useCourseTextbookDetail = (id?: string | number) => {
  return useQuery<CourseTextbook>({
    queryKey: ["curriculum-crosswalk", "textbook", id],
    queryFn: () => wabonComplianceService.getCourseTextbookById(id!),
    enabled: Boolean(id),
  });
};

export const useAddTextbookMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      courseId: number;
      title: string;
      author: string;
      edition?: string;
      isbn?: string;
      publisher?: string;
    }) => wabonComplianceService.addCourseTextbook(dto),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["curriculum-crosswalk", "textbooks", vars.courseId],
      });
      queryClient.invalidateQueries({
        queryKey: ["curriculum-crosswalk", "matrix", vars.courseId],
      });
      toast.success("Textbook registered for curriculum crosswalk");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to register textbook"));
    },
  });
};

export const useUpdateTextbookMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: number | string;
      courseId?: number | string;
      dto: {
        title?: string;
        author?: string;
        edition?: string | null;
        isbn?: string | null;
        publisher?: string | null;
      };
    }) => wabonComplianceService.updateCourseTextbook(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["curriculum-crosswalk"],
      });
      toast.success("Course textbook updated");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to update textbook"));
    },
  });
};

export const useDeleteTextbookMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) =>
      wabonComplianceService.deleteCourseTextbook(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["curriculum-crosswalk"],
      });
      toast.success("Course textbook removed");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to remove textbook"));
    },
  });
};

export const useAssignReadingMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      lessonId: number;
      textbookId: number;
      chapters: string;
      pageRange: string;
      courseId?: number;
    }) =>
      wabonComplianceService.assignLessonReading({
        lessonId: dto.lessonId,
        textbookId: dto.textbookId,
        chapters: dto.chapters,
        pageRange: dto.pageRange,
      }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["curriculum-crosswalk"],
      });
      if (vars.lessonId) {
        queryClient.invalidateQueries({
          queryKey: ["curriculum-crosswalk", "readings", "lesson", vars.lessonId],
        });
      }
      toast.success("Reading assignment linked to unit syllabus");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to assign reading"));
    },
  });
};

export const useLessonReadings = (
  lessonId?: string | number | null,
  params?: ReadingQueryParams,
) => {
  return useQuery<LessonReading[]>({
    queryKey: ["curriculum-crosswalk", "readings", "lesson", lessonId, params],
    queryFn: () => wabonComplianceService.getLessonReadings(lessonId!, params),
    enabled: Boolean(lessonId),
    staleTime: 2 * 60 * 1000,
  });
};

export const useLessonReadingDetail = (id?: string | number) => {
  return useQuery<LessonReading>({
    queryKey: ["curriculum-crosswalk", "reading", id],
    queryFn: () => wabonComplianceService.getLessonReadingById(id!),
    enabled: Boolean(id),
  });
};

export const useUpdateReadingMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: number | string;
      dto: {
        textbookId?: number;
        chapters?: string;
        pageRange?: string;
      };
    }) => wabonComplianceService.updateLessonReading(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["curriculum-crosswalk"],
      });
      toast.success("Lesson reading updated");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to update reading"));
    },
  });
};

export const useDeleteReadingMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) =>
      wabonComplianceService.deleteLessonReading(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["curriculum-crosswalk"],
      });
      toast.success("Lesson reading unlinked");
    },
    onError: (err: unknown) => {
      toast.error(getErrMsg(err, "Failed to remove reading"));
    },
  });
};

