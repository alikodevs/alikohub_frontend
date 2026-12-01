/**
 * AlikoHub Academy — Mandatory Student Orientation Types
 * Source of Truth: Aliko_backend/apps/academy-service/src/orientation
 * WABON WAC 246-841A-440(2) & Req 11 (Non-Credit Prerequisite)
 */

export interface OrientationChecklistItemState {
  code?: string;
  itemKey?: string;
  itemCode?: string;
  key?: string;
  id?: string;
  title?: string;
  description?: string;
  body?: string;
  content?: string;
  completed?: boolean;
  isCompleted?: boolean;
  checked?: boolean;
  done?: boolean;
  status?: string;
  completedAt?: string | null;
  instructorOnly?: boolean;
}

export interface OrientationStatus {
  id?: number;
  cohortId: number;
  userId: string;
  orientationCompleted: boolean;
  orientationAttendedAt: string | null;
  orientationMarkedBy?: string | null;
  lmsTutorialCompleted: boolean;
  netiquetteSigned: boolean;
  techCheckPassed?: boolean;
  agreementSigned?: boolean;
  agreementSignedAt?: string | null;
  isCreditHour: boolean; // Always false — orientation is non-credited under WAC 246-841A-440
  completedCount?: number;
  totalItems?: number;
  items?: Record<string, boolean> | OrientationChecklistItemState[];
  checklist?: Record<string, boolean> | OrientationChecklistItemState[];
  checklistItems?: Record<string, boolean> | OrientationChecklistItemState[];
  orientationItems?: Record<string, boolean> | OrientationChecklistItemState[];
  orientationChecklist?: Record<string, boolean> | OrientationChecklistItemState[];
  completedItems?: string[];
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrientationListQuery {
  page?: number;
  pageSize?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  cohortId?: number;
  userId?: string;
  orientationCompleted?: boolean;
  lmsTutorialCompleted?: boolean;
  netiquetteSigned?: boolean;
  techCheckPassed?: boolean;
  status?: string;
  search?: string;
}

export interface OrientationRecordSummary {
  id: number;
  userId: string;
  cohortId: number;
  status?: string;
  orientationCompleted: boolean;
  orientationAttendedAt?: string | null;
  orientationMarkedBy?: string | null;
  lmsTutorialCompleted: boolean;
  netiquetteSigned: boolean;
  techCheckPassed: boolean;
  agreementSigned?: boolean;
  agreementSignedAt?: string | null;
  orientationChecklist?: Record<string, boolean> | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginatedOrientationList {
  items: OrientationRecordSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CreateOrientationPayload {
  cohortId: number;
  checklist?: Record<string, boolean>;
  orientationCompleted?: boolean;
  lmsTutorialCompleted?: boolean;
  netiquetteSigned?: boolean;
  techCheckPassed?: boolean;
  targetUserId?: string;
}

export interface UpdateOrientationPayload {
  checklist?: Record<string, boolean>;
  orientationCompleted?: boolean;
  lmsTutorialCompleted?: boolean;
  netiquetteSigned?: boolean;
  techCheckPassed?: boolean;
  targetUserId?: string;
}

export interface UpdateOrientationItemPayload {
  cohortId: number;
  itemKey: string;
  completed: boolean;
  targetUserId?: string;
}

export interface DeleteOrientationItemPayload {
  cohortId: number;
  itemKey: string;
  targetUserId?: string;
}

export interface CompleteOrientationPayload {
  cohortId: number;
  orientationAttended: true;
  lmsTutorialCompleted: true;
  netiquetteSigned: true;
}
