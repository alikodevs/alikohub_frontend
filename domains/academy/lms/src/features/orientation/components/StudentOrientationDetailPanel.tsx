import React, { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  RotateCcw,
  PlusCircle,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  useOrientationStatus,
  useCreateOrientationMutation,
  useUpdateOrientationMutation,
  useUpdateOrientationItemMutation,
  useDeleteOrientationMutation,
} from "../hooks/useOrientation";
import { getMergedOrientationChecklistItems } from "../utils";

interface StudentOrientationDetailPanelProps {
  cohortId: number;
  studentUserId: string;
  hasOrientationRecord: boolean;
}

export const StudentOrientationDetailPanel: React.FC<
  StudentOrientationDetailPanelProps
> = ({ cohortId, studentUserId, hasOrientationRecord }) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const {
    data: studentStatus,
    isLoading,
    refetch,
  } = useOrientationStatus(cohortId, studentUserId);

  const createMutation = useCreateOrientationMutation();
  const updateMutation = useUpdateOrientationMutation();
  const updateItemMutation = useUpdateOrientationItemMutation();
  const deleteMutation = useDeleteOrientationMutation();

  const items = getMergedOrientationChecklistItems(studentStatus);
  const isBusy =
    createMutation.isPending ||
    updateMutation.isPending ||
    updateItemMutation.isPending ||
    deleteMutation.isPending;

  if (isLoading) {
    return (
      <div className="pt-3 mt-3 border-t border-slate-100 space-y-2">
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="pt-4 mt-4 border-t border-slate-200/80 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">
            Student Record Flags:
          </span>
          {[
            {
              key: "lmsTutorialCompleted" as const,
              label: "LMS Tutorial",
              active: Boolean(studentStatus?.lmsTutorialCompleted),
            },
            {
              key: "netiquetteSigned" as const,
              label: "Netiquette",
              active: Boolean(studentStatus?.netiquetteSigned),
            },
            {
              key: "techCheckPassed" as const,
              label: "Tech Check",
              active: Boolean(studentStatus?.techCheckPassed),
            },
          ].map((flag) => (
            <button
              key={flag.key}
              type="button"
              disabled={isBusy}
              onClick={() =>
                updateMutation.mutate({
                  cohortId,
                  payload: {
                    targetUserId: studentUserId,
                    [flag.key]: !flag.active,
                  },
                })
              }
              className={cn(
                "px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-50",
                flag.active
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100",
              )}
            >
              {flag.active ? "✓ " : "+ "}
              {flag.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {!hasOrientationRecord && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isBusy}
              onClick={async () => {
                await createMutation.mutateAsync({
                  cohortId,
                  targetUserId: studentUserId,
                });
                void refetch();
              }}
              className="h-8 text-xs font-medium gap-1.5"
            >
              {createMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <PlusCircle className="w-3.5 h-3.5 text-primary" />
              )}
              Initialize Record
            </Button>
          )}

          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={isBusy}
                onClick={async () => {
                  await deleteMutation.mutateAsync({
                    cohortId,
                    userId: studentUserId,
                  });
                  setConfirmReset(false);
                  void refetch();
                }}
                className="h-8 text-xs font-medium"
              >
                {deleteMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                ) : null}
                Confirm Reset
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setConfirmReset(false)}
                className="h-8 text-xs"
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isBusy}
              onClick={() => setConfirmReset(true)}
              className="h-8 text-xs font-medium text-rose-700 border-rose-200 hover:bg-rose-50 gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Orientation
            </Button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-500">
          No orientation checklist items returned for this student yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {items.map((item) => (
            <label
              key={item.code}
              className={cn(
                "flex items-center justify-between gap-3 p-2.5 rounded-lg border text-xs transition-colors select-none cursor-pointer",
                item.completed
                  ? "bg-emerald-50/50 border-emerald-200 text-slate-900"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50",
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <input
                  type="checkbox"
                  checked={item.completed}
                  disabled={isBusy}
                  onChange={async (e) => {
                    await updateItemMutation.mutateAsync({
                      cohortId,
                      itemKey: item.code,
                      completed: e.target.checked,
                      targetUserId: studentUserId,
                    });
                    void refetch();
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary shrink-0"
                />
                <span className="font-semibold text-slate-500 shrink-0">
                  {item.code}
                </span>
                <span className="truncate font-medium">{item.title}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {item.instructorOnly && (
                  <Lock className="w-3 h-3 text-amber-600" />
                )}
                {item.completed && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                )}
              </div>
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

