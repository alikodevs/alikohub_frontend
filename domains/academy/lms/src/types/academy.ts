export type CourseStatus =
  | "DRAFT"
  | "PENDING"
  | "PUBLISHED"
  | "REJECTED"
  | "PENDING_APPROVAL";
export type LessonType =
  | "VIDEO"
  | "WEBINAR"
  | "ASSIGNMENT"
  | "QUIZ"
  | "TEXT"
  | "READING"
  | "DISCUSSION"
  | "SKILLS"
  | "CLINICAL"
  | "LIVE"
  | "CHECKLIST"
  | "SIGNATURE";
export type CurriculumTrack =
  | "THEORY_ASYNC"
  | "THEORY_SYNC"
  | "SKILLS_LAB_IN_PERSON"
  | "CLINICAL_IN_PERSON";
export type ContentType = "VIDEO" | "PDF" | "TEXT" | "QUIZ" | "ASSIGNMENT";
export type Difficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
export type CourseDomain = "GENERAL" | "HEALTH";

export interface Course {
  id: string;
  title: string;
  slug: string;
  shortDescription?: string;
  longDescription?: string;
  description?: string;
  thumbnail?: string;
  videoUrl?: string;
  price?: number | null;
  currency?: string | null;
  priceInUsd?: number | null;
  isFree?: boolean;
  status: CourseStatus;
  difficulty?: Difficulty;
  category?: string;
  instructorId?: string;
  instructor?: {
    firstname: string;
    lastname: string;
    profilePicture?: string;
  };
  modulesCount?: number;
  lessonsCount?: number;
  enrolledNum?: number;
  enrolledCount?: number;
  enrollmentCount?: number;
  estimatedTime?: string | null;
  rating?: number | null;
  featured?: boolean;
  createdAt: string;
  updatedAt: string;
  modules?: Module[];
  skills?: string[];
  outcomes?: string[];
  domain?: CourseDomain;
  regulatoryBody?: string;
  complianceProfile?: string;
  version?: number;
  isLocked?: boolean;
  parentCourseId?: string | null;
}

export interface Module {
  id: string | number;
  courseId: string | number;
  title: string;
  description?: string;
  order?: number;
  lessons?: Lesson[];
  unitNumber?: number | null;
  isOrientationModule?: boolean;
  track?: CurriculumTrack;
  targetTheoryHours?: number;
  targetLabHours?: number;
  createdAt: string;
  updatedAt: string;
}

export type ExerciseType =
  | "MULTIPLE_CHOICE"
  | "TRUE_FALSE"
  | "SHORT_ANSWER"
  | "FILE_UPLOAD";

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  slug: string;
  type: LessonType | string;
  order: number;
  duration?: number;
  isFreePreview: boolean;
  contents?: Content[];
  exercises?: Exercise[];
  estimatedHours?: number;
  hourType?: string;
  isCreditHour?: boolean;
  isOrientationLesson?: boolean;
  isWeekOneAttendanceGate?: boolean;
  countsTowardSeatTime?: boolean;
  mappedCompetency?: string | null;
  crosswalkRow?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Content {
  id: string;
  lessonId: string;
  title: string;
  type: ContentType;
  url?: string;
  filePath?: string;
  metadata?: any;
  durationSeconds?: number;
  isDownloadable?: boolean;
  visibility?: string;
  transcript?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Exercise {
  id: string;
  moduleId: string;
  lessonId: string;
  title: string;
  type: ExerciseType;
  question: string;
  description?: string;
  options?: any;
  correctAnswer?: any;
  userAnswer?: string;
  points: number;
  rubricId?: string;
  rubric?: any;
  mySubmission?: ExerciseSubmission;
  order?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseSubmission {
  id: string | number;
  exerciseId: string | number;
  userId: string;
  status: "PENDING" | "GRADED" | "SUBMITTED";
  score?: number;
  feedback?: string;
  answer: string;
  isCorrect?: boolean;
  rubricId?: string;
  rubricEvaluation?: any;
  selectedLevelIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface InstructorStats {
  totalCourses: number;
  totalStudents: number;
  averageRating: number;
  yearsOfExperience: number;
  totalEarnings?: number;
  coursesByStatus?: Record<CourseStatus, number>;
}

export interface TeacherApplication {
  id: string;
  userId: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "ACCEPTED" | "SUBMITTED";
  user?: {
    firstname: string;
    lastname: string;
    email: string;
    profilePicture?: string | null;
  };
  formData?: {
    resumeUrl?: string;
    documents?: { name: string; url: string }[];
    personalDetails?: {
      firstname?: string;
      lastname?: string;
      email?: string;
      phone?: string;
    };
    teachingCategories?: string[];
    interviewResponses?: {
      question: string;
      answer: string;
    }[];
  };
  reviewedBy?: string | null;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Cohort {
  id: number | string;
  name: string;
  courseId: number | string;
  startDate: string;
  endDate: string;
  course?: Course;
  createdAt?: string;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  cohortId?: string | number | null;
  context?: "COURSE_ONLY" | "COHORT_BASED";
  cohortRole?: "STUDENT" | "TEACHING_ASSISTANT";
  approvalStatus?: "PENDING" | "APPROVED" | "REJECTED";
  status: "ACTIVE" | "COMPLETED" | "CANCELLED" | "DROPPED" | "PENDING";
  paymentStatus?: "PENDING" | "PAID" | "FAILED" | "REFUNDED" | null;
  checkoutUrl?: string | null;
  progress: number;
  course?: Course;
  cohort?: Cohort;
  user?: {
    firstname: string;
    lastname: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CohortWindowStatus {
  startDate: string;
  deadline: string;
  maxWindowDays: number;
  daysRemaining: number;
  alertState: "NORMAL" | "WARNING_21D" | "CRITICAL_7D" | "EXPIRED";
}

export interface CohortCapacityAndRatios {
  activeStudentCount: number;
  maxCapacity: number;
  maxLiveCapacity: number;
  instructorCount: number;
  currentStudentToInstructorRatio: string;
  maxLabAndClinicalRatio: string;
  isWithinLabRatio: boolean;
}

export interface CohortClinicalSummary {
  totalScheduledHours: number;
  completedHours: number;
  targetHours: number;
}

export interface PacedLessonItem {
  id: number;
  title: string;
  type: string;
  order: number;
  estimatedHours: number | null;
  dueDate: string | null;
  pacedDueDate: string;
  weekNumber: number;
  completed: boolean;
}

export interface PacedDiscussionItem {
  id: number;
  title: string;
  dueDate: string | null;
  pacedDueDate: string;
  weekNumber: number;
}

export interface PacedUnitScheduleItem {
  moduleId: number;
  unitNumber: number | null;
  title: string;
  isOrientationModule: boolean;
  scheduledOpenDate: string | null;
  effectiveOpenDate: string;
  weekNumber: number;
  targetTheoryHours: number | null;
  targetLabHours: number | null;
  totalLessons: number;
  completedLessons: number;
  percentComplete: number;
  isCompleted: boolean;
  lessons: PacedLessonItem[];
  discussions: PacedDiscussionItem[];
  dueItems: WeeklyCalendarDueItem[];
}

export interface LiveAndLabSessionItem {
  id: number;
  title: string;
  description?: string | null;
  type: string;
  startTime: string;
  endTime: string;
  courseId: number;
  cohortId?: number | null;
  weekNumber: number;
  sessionCategory: "LAB_DAY" | "LIVE_QA" | "RECORDING";
  instructorProfile?: {
    userId: string;
    role: string;
    specialization?: string | null;
    bio?: string | null;
  } | null;
  liveCapacity?: {
    enrolledCount: number;
    maxLiveCapacity: number;
    spotsRemaining: number;
    isFull: boolean;
  };
  recordingPolicy?: string;
  labRatio?: {
    enrolledStudents: number;
    instructorCount: number;
    currentRatio: string;
    maxAllowedRatio: string;
    isWithinRatio: boolean;
  };
}

export interface CohortClinicalShiftItem {
  id: number;
  cohortId: number;
  facilityName: string;
  instructorId: string;
  instructorProfile?: {
    userId: string;
    role: string;
    specialization?: string | null;
  } | null;
  shiftDate: string;
  startTime: string;
  endTime: string;
  hoursCredited: number;
  weekNumber: number;
  enrolledStudents: number;
  maxRatio: string;
  myAttendance: {
    userId: string;
    hoursCompleted: number;
    passed: boolean;
    signedBy?: string | null;
  } | null;
}

export interface WeeklyCalendarDueItem {
  moduleId: number;
  unitNumber: number | null;
  lessonId: number;
  title: string;
  type: string;
  dueDate: string;
  completed: boolean;
}

export interface WeeklyCalendarWeek {
  weekNumber: number;
  startDate: string;
  endDate: string;
  programPhase: string;
  unitsOpening: Array<{
    moduleId: number;
    unitNumber: number | null;
    title: string;
    isCompleted: boolean;
    percentComplete: number;
  }>;
  dueItems: WeeklyCalendarDueItem[];
  liveSessions: LiveAndLabSessionItem[];
  labDays: LiveAndLabSessionItem[];
  clinicalShifts: CohortClinicalShiftItem[];
}

export interface HealthCohortScheduleResponse {
  cohortId: number;
  cohortName: string;
  courseId: number;
  courseTitle: string;
  domain: CourseDomain;
  startDate: string;
  endDate: string;
  totalWeeks: number;
  windowStatus: CohortWindowStatus;
  capacityAndRatios: CohortCapacityAndRatios;
  clinicalSummary: CohortClinicalSummary;
  maxLiveCapacity: number;
  pacedUnitSchedule: PacedUnitScheduleItem[];
  liveAndLabSessions: LiveAndLabSessionItem[];
  clinicalShifts: CohortClinicalShiftItem[];
  weeklyCalendar: WeeklyCalendarWeek[];
}
