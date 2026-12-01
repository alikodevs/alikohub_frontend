import React, { useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Pencil,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { NumericInput } from "@/components/ui/numeric-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useCheckoffsList,
  useDeleteCheckoffMutation,
  useUpdateCheckoffMutation,
} from "../hooks/useSkillsLab";
import type { Skill, SkillCheckoff } from "../types";

interface SkillsLabCheckoffsPanelProps {
  cohortId?: string;
  studentUserId?: string;
  skills: Skill[];
  studentNameById: Record<string, string>;
}

const EditCheckoffForm: React.FC<{
  checkoff: SkillCheckoff;
  isSaving: boolean;
  onClose: () => void;
  onSave: (dto: {
    passed: boolean;
    attempts: number;
    comments?: string;
  }) => Promise<void>;
}> = ({ checkoff, isSaving, onClose, onSave }) => {
  const initialPassed =
    checkoff.passed ?? checkoff.status?.toUpperCase() === "PASSED";
  const [passed, setPassed] = useState<boolean>(Boolean(initialPassed));
  const [attempts, setAttempts] = useState<number>(
    checkoff.attempts ?? checkoff.attemptNumber ?? 1,
  );
  const [comments, setComments] = useState<string>(
    checkoff.comments || checkoff.evaluatorNotes || "",
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      passed,
      attempts: Math.max(1, attempts),
      comments: comments.trim() || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Outcome</label>
          <Select
            value={passed ? "PASSED" : "FAILED"}
            onValueChange={(val) => setPassed(val === "PASSED")}
          >
            <SelectTrigger className="h-9 text-xs rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PASSED">Satisfactory (PASSED)</SelectItem>
              <SelectItem value="FAILED">Needs Practice (FAILED)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">
            Attempt Number
          </label>
          <NumericInput
            min={1}
            max={20}
            defaultValueOnBlur={1}
            value={attempts}
            onValueChange={setAttempts}
            className="h-9 text-xs rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700">
          Evaluator Comments
        </label>
        <Textarea
          rows={3}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder="Observation feedback or remediation notes..."
          className="text-xs rounded-xl"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="h-8 text-xs rounded-xl"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSaving}
          className="h-8 text-xs font-semibold bg-primary hover:bg-[#084B78] text-white rounded-xl"
        >
          {isSaving ? (
            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5 mr-1.5" />
          )}
          Update Record
        </Button>
      </div>
    </form>
  );
};

export const SkillsLabCheckoffsPanel: React.FC<
  SkillsLabCheckoffsPanelProps
> = ({ cohortId, studentUserId, skills, studentNameById }) => {
  const [page, setPage] = useState(1);
  const [passedFilter, setPassedFilter] = useState<string>("ALL");
  const [skillFilter, setSkillFilter] = useState<string>("ALL");
  const [filterBySelectedStudent, setFilterBySelectedStudent] = useState(false);
  const [editingCheckoff, setEditingCheckoff] = useState<SkillCheckoff | null>(
    null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<
    string | number | null
  >(null);

  const queryParams = {
    page,
    pageSize: 15,
    sortBy: "createdAt",
    sortOrder: "desc" as const,
    ...(cohortId ? { cohortId: Number(cohortId) } : {}),
    ...(filterBySelectedStudent && studentUserId ? { studentUserId } : {}),
    ...(skillFilter !== "ALL" ? { skillId: Number(skillFilter) } : {}),
    ...(passedFilter === "PASSED"
      ? { passed: true }
      : passedFilter === "FAILED"
        ? { passed: false }
        : {}),
  };

  const { data: checkoffsPage, isLoading } = useCheckoffsList(queryParams);
  const updateCheckoffMutation = useUpdateCheckoffMutation();
  const deleteCheckoffMutation = useDeleteCheckoffMutation();

  const items = checkoffsPage?.items ?? [];
  const totalPages = checkoffsPage?.totalPages ?? 1;
  const skillById = new Map(skills.map((s) => [Number(s.id), s]));

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-heading font-semibold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-primary" />
            Recorded Skill Checkoff Attempts ({checkoffsPage?.total ?? items.length})
          </h3>
          <p className="text-xs text-slate-500">
            Review, edit, or delete individual in-person competency evaluation attempts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {studentUserId && (
            <Button
              type="button"
              size="sm"
              variant={filterBySelectedStudent ? "default" : "outline"}
              onClick={() => {
                setFilterBySelectedStudent((v) => !v);
                setPage(1);
              }}
              className="h-8 text-xs rounded-xl"
            >
              {filterBySelectedStudent ? "Showing Selected Student" : "Filter: Selected Student"}
            </Button>
          )}

          <Select
            value={skillFilter}
            onValueChange={(v) => {
              setSkillFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-44 text-xs rounded-xl">
              <SelectValue placeholder="All skills" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              <SelectItem value="ALL">All Skills</SelectItem>
              {skills.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.skillNumber}: {s.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={passedFilter}
            onValueChange={(v) => {
              setPassedFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-36 text-xs rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Results</SelectItem>
              <SelectItem value="PASSED">Passed Only</SelectItem>
              <SelectItem value="FAILED">Needs Practice</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-8 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
          No checkoff records match your current filter.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                <th className="py-2 pr-3">Skill</th>
                <th className="py-2 px-2">Student</th>
                <th className="py-2 px-2">Result</th>
                <th className="py-2 px-2">Attempt</th>
                <th className="py-2 px-2">Comments</th>
                <th className="py-2 px-2">Date</th>
                <th className="py-2 pl-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const skillInfo = item.skill || skillById.get(Number(item.skillId));
                const skillLabel = skillInfo
                  ? `${skillInfo.skillNumber || `#${item.skillId}`} · ${skillInfo.title || skillInfo.name || ""}`
                  : `Skill #${item.skillId}`;
                const studentDisplay =
                  item.student?.firstname || item.student?.lastname
                    ? `${item.student.firstname || ""} ${item.student.lastname || ""}`.trim()
                    : studentNameById[item.studentUserId] ||
                      item.student?.email ||
                      item.studentUserId;
                const isPassed =
                  item.passed ?? item.status?.toUpperCase() === "PASSED";
                const recordId = item.id ?? `${item.skillId}-${item.studentUserId}`;
                const isConfirming = confirmDeleteId === item.id;

                return (
                  <tr key={recordId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-medium text-slate-800">
                      {skillLabel}
                    </td>
                    <td className="py-2.5 px-2 text-slate-700">{studentDisplay}</td>
                    <td className="py-2.5 px-2">
                      <Badge
                        variant="outline"
                        className={
                          isPassed
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
                            : "bg-amber-50 text-amber-700 border-amber-200 text-[10px]"
                        }
                      >
                        {isPassed ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> PASSED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <XCircle className="w-3 h-3" /> NEEDS PRACTICE
                          </span>
                        )}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-2 text-slate-600">
                      #{item.attempts ?? item.attemptNumber ?? 1}
                    </td>
                    <td className="py-2.5 px-2 text-slate-600 max-w-xs truncate">
                      {item.comments || item.evaluatorNotes || "—"}
                    </td>
                    <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">
                      {item.evaluatedAt || item.createdAt
                        ? new Date(
                            item.evaluatedAt || item.createdAt || "",
                          ).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      {item.id !== undefined && (
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingCheckoff(item)}
                            className="h-7 px-2 text-[11px] rounded-lg"
                          >
                            <Pencil className="w-3 h-3 mr-1" /> Edit
                          </Button>
                          {isConfirming ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={deleteCheckoffMutation.isPending}
                              onClick={async () => {
                                await deleteCheckoffMutation.mutateAsync(item.id!);
                                setConfirmDeleteId(null);
                              }}
                              className="h-7 px-2 text-[11px] rounded-lg"
                            >
                              Confirm
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteId(item.id!)}
                              className="h-7 px-2 text-[11px] text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg"
                              title="Delete checkoff record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 px-3 text-xs rounded-lg"
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="h-7 px-3 text-xs rounded-lg"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(editingCheckoff)}
        onOpenChange={(open) => !open && setEditingCheckoff(null)}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogTitle className="text-base font-heading font-semibold text-slate-900">
            Edit Checkoff Attempt
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Modify outcome, attempt count, or observation notes for this record.
          </DialogDescription>
          {editingCheckoff && editingCheckoff.id !== undefined && (
            <EditCheckoffForm
              key={editingCheckoff.id}
              checkoff={editingCheckoff}
              isSaving={updateCheckoffMutation.isPending}
              onClose={() => setEditingCheckoff(null)}
              onSave={async (dto) => {
                await updateCheckoffMutation.mutateAsync({
                  checkoffId: editingCheckoff.id!,
                  dto,
                });
                setEditingCheckoff(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

