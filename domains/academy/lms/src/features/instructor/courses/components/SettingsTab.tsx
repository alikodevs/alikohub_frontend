import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  GitBranch,
  Lock,
  Send,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Course } from "@/types/academy";
import {
  isHealthCourse,
  useCoursePublishChecks,
  useCreateNewCourseVersion,
  useCourseVersionDiff,
} from "@/hooks/useAcademy";

interface SettingsTabProps {
  course?: Course;
  onSubmitForApproval: () => void;
  isSubmitting: boolean;
  onUnpublish?: () => void;
  isUpdatingStatus?: boolean;
}

export const SettingsTab = ({
  course,
  onSubmitForApproval,
  isSubmitting,
  onUnpublish,
  isUpdatingStatus = false,
}: SettingsTabProps) => {
  const navigate = useNavigate();
  const isHealth = isHealthCourse(course);
  const [showDiff, setShowDiff] = useState(false);

  const { data: publishChecks, isLoading: checksLoading } =
    useCoursePublishChecks(course?.id, Boolean(course?.id && isHealth));
  const createNewVersionMutation = useCreateNewCourseVersion();
  const { data: versionDiff, isLoading: diffLoading } = useCourseVersionDiff(
    course?.id,
    Boolean(course?.id && isHealth && showDiff),
  );

  const checksList: any[] = Array.isArray(publishChecks?.checks)
    ? publishChecks.checks
    : Array.isArray(publishChecks?.items)
    ? publishChecks.items
    : [];
  const canPublish =
    publishChecks?.canPublish ??
    (checksList.length > 0 ? checksList.every((c) => c.passed) : true);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {isHealth && course?.id && (
        <>
          {/* WABON Publish Readiness Checks */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4.5 h-4.5 text-primary" /> WABON
                  Publish Readiness
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Required unit, hour, and quiz checks before submitting a HEALTH
                  course for approval.
                </p>
              </div>
              <Badge
                variant="outline"
                className={
                  canPublish
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-amber-300 bg-amber-50 text-amber-700"
                }
              >
                {canPublish ? "Ready to Submit" : "Action Required"}
              </Badge>
            </div>

            {checksLoading ? (
              <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Checking WABON
                readiness...
              </div>
            ) : checksList.length > 0 ? (
              <div className="space-y-2">
                {checksList.map((chk: any, idx: number) => (
                  <div
                    key={chk.key || idx}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/70 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      {chk.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <span className="font-medium text-slate-800">
                        {chk.label || chk.name || chk.message || chk.key}
                      </span>
                    </div>
                    {chk.detail && (
                      <span className="text-slate-500">{chk.detail}</span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                All baseline checks loaded.
              </p>
            )}

            <div className="flex justify-end pt-2">
              <Button
                onClick={onSubmitForApproval}
                disabled={isSubmitting || !canPublish || course.status === "PUBLISHED"}
                className="gap-2 bg-primary hover:bg-[#084B78] text-white"
              >
                <Send className="w-4 h-4" />
                {isSubmitting ? "Submitting..." : "Submit for Approval"}
              </Button>
            </div>
          </div>

          {/* Course Versioning */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <GitBranch className="w-4.5 h-4.5 text-primary" /> Course
                  Versioning &amp; Lock
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Current Version: v{course.version ?? 1}
                  {course.isLocked ? " · Locked for active cohort delivery" : ""}
                </p>
              </div>
              {course.isLocked && (
                <Badge
                  variant="outline"
                  className="gap-1 border-slate-300 bg-slate-100 text-slate-700"
                >
                  <Lock className="w-3 h-3" /> Locked
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={createNewVersionMutation.isPending}
                onClick={() =>
                  createNewVersionMutation.mutate(course.id, {
                    onSuccess: (res: any) => {
                      const newId = res?.id || res?.course?.id;
                      if (newId) navigate(`/instructor/courses/${newId}`);
                    },
                  })
                }
                className="gap-1.5"
              >
                <GitBranch className="w-3.5 h-3.5" />
                {createNewVersionMutation.isPending
                  ? "Cloning..."
                  : "Create New Version"}
              </Button>
              {course.parentCourseId && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDiff((prev) => !prev)}
                >
                  {showDiff ? "Hide Version Diff" : "View Version Diff"}
                </Button>
              )}
            </div>

            {showDiff && (
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700">
                {diffLoading ? (
                  "Loading diff..."
                ) : versionDiff ? (
                  <pre className="whitespace-pre-wrap font-mono text-[11px] max-h-48 overflow-auto">
                    {JSON.stringify(versionDiff, null, 2)}
                  </pre>
                ) : (
                  "No diff available."
                )}
              </div>
            )}
          </div>
        </>
      )}

      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <h2 className="text-base font-semibold text-red-600 mb-5 flex items-center gap-2">
          <AlertTriangle className="w-4.5 h-4.5 text-red-500" /> Danger Zone
        </h2>

        <div className="space-y-6">
          {course?.status === "PUBLISHED" && onUnpublish && (
            <div className="flex items-center justify-between gap-6 p-5 bg-amber-50/70 rounded-xl border border-amber-200">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-amber-900">
                  Unpublish Course
                </p>
                <p className="text-xs text-amber-700">
                  Move this course back to Draft so it is hidden from the
                  public catalog until re-approved.
                </p>
              </div>

              <Button
                variant="outline"
                disabled={isUpdatingStatus}
                onClick={onUnpublish}
                className="font-medium rounded-lg h-10 px-6 shrink-0 border-amber-300 bg-white text-amber-800 hover:bg-amber-100"
              >
                {isUpdatingStatus ? "Unpublishing..." : "Unpublish"}
              </Button>
            </div>
          )}

          {/* Delete */}
          <div className="flex items-center justify-between gap-6 p-5 bg-red-50/60 rounded-xl border border-red-100">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-red-900">
                Delete Permanently
              </p>
              <p className="text-xs text-red-500">
                All course data, modules, and lessons will be lost. This action
                is irreversible and will remove access for all currently
                enrolled students.
              </p>
            </div>

            <Button
              variant="destructive"
              className="font-medium rounded-lg h-10 px-6 shrink-0 bg-red-600 hover:bg-red-700"
            >
              Delete Course
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
