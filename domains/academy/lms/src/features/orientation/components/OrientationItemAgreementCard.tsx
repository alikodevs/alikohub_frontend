import React from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrientationCode, ResolvedOrientationItem } from "../utils";

export interface LessonSubChecklistItem {
  id: string;
  title: string;
  body?: string | null;
  completed: boolean;
  lessonId: string;
  moduleId: string;
}

interface OrientationItemAgreementCardProps {
  item: ResolvedOrientationItem;
  canVerifyInstructorOnly?: boolean;
  isOrientationComplete?: boolean;
  isUpdating?: boolean;
  isReadOnlyPreview?: boolean;
  hasCohort?: boolean;
  cohortId?: number | null;
  completedCount?: number;
  totalItems?: number;
  lessonDescription?: string | null;
  agreementLabel?: string | null;
  subChecklistItems?: LessonSubChecklistItem[];
  togglingSubItemId?: string | null;
  onToggleSubItem?: (
    subItem: LessonSubChecklistItem,
    completed: boolean,
  ) => void | Promise<void>;
  extraBlockerMessage?: string | null;
  isStandaloneChecklist?: boolean;
  variant?: "checklist" | "lesson";
  actionSlot?: React.ReactNode;
  onToggle?: (code: OrientationCode, completed: boolean) => void | Promise<void>;
}

export const OrientationItemAgreementCard: React.FC<
  OrientationItemAgreementCardProps
> = ({
  item,
  canVerifyInstructorOnly = false,
  isOrientationComplete = false,
  isUpdating = false,
  isReadOnlyPreview = false,
  hasCohort = true,
  cohortId,
  completedCount,
  totalItems,
  lessonDescription,
  agreementLabel,
  subChecklistItems = [],
  togglingSubItemId = null,
  onToggleSubItem,
  extraBlockerMessage = null,
  isStandaloneChecklist = false,
  variant = "checklist",
  actionSlot,
  onToggle,
}) => {
  const isLockedForStudent = Boolean(
    item.instructorOnly && !canVerifyInstructorOnly,
  );
  const hasSubItems = subChecklistItems.length > 0;
  const subCompletedCount = subChecklistItems.filter((s) => s.completed).length;
  const allSubItemsCompleted =
    !hasSubItems || subCompletedCount === subChecklistItems.length;
  const checklistBlocker = !allSubItemsCompleted
    ? `Complete all checklist items above (${subCompletedCount}/${subChecklistItems.length}) first`
    : null;
  const combinedBlocker = checklistBlocker || extraBlockerMessage || null;
  const effectiveCompleted = isStandaloneChecklist
    ? hasSubItems && allSubItemsCompleted
    : item.completed;
  const isDisabled =
    isReadOnlyPreview ||
    isLockedForStudent ||
    isOrientationComplete ||
    isUpdating ||
    !hasCohort ||
    (!item.completed && Boolean(combinedBlocker));

  const statusBadge = isUpdating ? (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 border bg-blue-50 text-[#0A65A0] border-blue-200">
      <Loader2 className="w-3 h-3 animate-spin" /> Saving...
    </span>
  ) : effectiveCompleted ? (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 border bg-emerald-50 text-emerald-700 border-emerald-200">
      <CheckCircle2 className="w-3 h-3" /> Verified
    </span>
  ) : isLockedForStudent ? (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 border bg-amber-50 text-amber-800 border-amber-200">
      <Lock className="w-3 h-3" /> Awaiting Faculty
    </span>
  ) : hasSubItems && !allSubItemsCompleted ? (
    <span className="inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 border bg-amber-50 text-amber-800 border-amber-200">
      {subCompletedCount}/{subChecklistItems.length} checked
    </span>
  ) : (
    <span className="inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 border bg-blue-50 text-blue-700 border-blue-200">
      Pending Agreement
    </span>
  );

  const isLessonVariant = variant === "lesson";
  const plainBodyPreview = item.bodyHtml
    ? item.bodyHtml
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    : "";
  const bodyCopy =
    lessonDescription?.trim() ||
    item.description ||
    (!isLessonVariant ? plainBodyPreview : "");

  return (
    <div
      className={cn(
        isLessonVariant
          ? "bg-white rounded-2xl border border-[#E1E7F1] p-5 sm:p-6 shadow-xs space-y-4"
          : "px-5 py-4 sm:px-6 space-y-3 transition-colors",
        !isLessonVariant &&
          (isLockedForStudent ? "bg-slate-50/70" : "hover:bg-slate-50/40"),
      )}
    >
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-[#0F1B34] border border-slate-200">
              {item.code}
            </span>
            <span
              className={cn(
                "font-semibold text-[#0F1B34]",
                isLessonVariant ? "text-sm sm:text-base font-heading" : "text-xs sm:text-sm",
              )}
            >
              {item.title}
            </span>
            {item.instructorOnly ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                <Lock className="w-2.5 h-2.5" /> Instructor / Admin Only
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                <ShieldCheck className="w-2.5 h-2.5" /> Student Agreement
              </span>
            )}
          </div>
          {bodyCopy && (
            <p className="text-xs sm:text-[13px] text-[#5A6B8C] leading-relaxed m-0">
              {bodyCopy}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {actionSlot}
          {isLessonVariant && typeof completedCount === "number" && (
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              {completedCount}
              {typeof totalItems === "number" && totalItems > 0
                ? `/${totalItems}`
                : ""}{" "}
              checklist
            </span>
          )}
          {statusBadge}
        </div>
      </div>

      {/* Instructor-authored lesson checklist items (rendered inline on both /orientation and /learn) */}
      {hasSubItems && (
        <div className="space-y-2">
          {subChecklistItems.map((sub) => {
            const isSubBusy = togglingSubItemId === sub.id;
            const isSubDisabled =
              isReadOnlyPreview ||
              isLockedForStudent ||
              isOrientationComplete ||
              isSubBusy ||
              !hasCohort;

            return (
              <label
                key={sub.id}
                className={cn(
                  "flex items-start gap-3 p-3 rounded-xl border transition-all select-none",
                  sub.completed
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-[#E1E7F1] bg-white hover:border-[#0A65A0]/40 hover:bg-blue-50/20",
                  isSubDisabled
                    ? "cursor-not-allowed opacity-85"
                    : "cursor-pointer",
                )}
              >
                <input
                  type="checkbox"
                  checked={sub.completed}
                  disabled={isSubDisabled}
                  onChange={(e) => {
                    if (onToggleSubItem && !isSubDisabled) {
                      void onToggleSubItem(sub, e.target.checked);
                    }
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A65A0] focus:ring-[#0A65A0] shrink-0 disabled:opacity-60"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-[13px] font-medium text-[#0F1B34] leading-snug block">
                      {sub.title}
                    </span>
                    {isSubBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0A65A0] shrink-0" />
                    ) : sub.completed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : null}
                  </div>
                  {sub.body && (
                    <span className="text-[11px] sm:text-xs text-[#5A6B8C] whitespace-pre-wrap block">
                      {sub.body}
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      )}

      {/* Main orientation agreement checkbox (gated until all sub-checklist items are ticked) */}
      {!isStandaloneChecklist && (
        <label
          className={cn(
            "flex items-start gap-3 p-3.5 rounded-xl border transition-all select-none",
            item.completed
              ? "border-emerald-200 bg-emerald-50/50"
              : isLockedForStudent || combinedBlocker
                ? "border-amber-200/80 bg-amber-50/40"
                : "border-[#E1E7F1] bg-[#F8FAFC] hover:border-[#0A65A0]/40 hover:bg-blue-50/30",
            isDisabled ? "cursor-not-allowed opacity-85" : "cursor-pointer",
          )}
        >
          <input
            type="checkbox"
            checked={item.completed}
            disabled={isDisabled}
            onChange={(e) => {
              if (onToggle && !isDisabled) {
                void onToggle(item.code, e.target.checked);
              }
            }}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A65A0] focus:ring-[#0A65A0] shrink-0 disabled:opacity-60"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <span className="text-xs sm:text-[13px] font-medium text-[#0F1B34] leading-snug block">
              {agreementLabel?.trim() || item.title}
            </span>
            {isReadOnlyPreview ? (
              <span className="text-[11px] text-[#5A6B8C] block">
                Read-only preview
              </span>
            ) : isLockedForStudent && !item.completed ? (
              <span className="text-[11px] text-amber-800 block">
                Instructor or Admin verification required
              </span>
            ) : !hasCohort ? (
              <span className="text-[11px] text-amber-800 block">
                Active cohort required
              </span>
            ) : !item.completed && combinedBlocker ? (
              <span className="text-[11px] text-amber-800 font-medium block">
                {combinedBlocker}
              </span>
            ) : item.completed && isOrientationComplete ? (
              <span className="text-[11px] text-emerald-700 font-medium block">
                Orientation complete
              </span>
            ) : null}
          </div>
        </label>
      )}

      {/* Secondary footer links for lesson view and O-9 enrollment agreement */}
      {(isLessonVariant || item.code === "O-9") && cohortId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          {item.code === "O-9" ? (
            <Link
              to={`/admissions?cohortId=${cohortId}`}
              className="inline-flex items-center gap-1 font-semibold text-[#0A65A0] hover:underline"
            >
              Open Admissions Enrollment Agreement <ExternalLink className="w-3 h-3" />
            </Link>
          ) : (
            <span />
          )}
          {isLessonVariant && (
            <Link
              to={`/orientation?cohortId=${cohortId}`}
              className="inline-flex items-center gap-1 font-semibold text-[#5A6B8C] hover:text-[#0A65A0] hover:underline"
            >
              Open Orientation Checklist <ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>
      ) : null}
    </div>
  );
};

