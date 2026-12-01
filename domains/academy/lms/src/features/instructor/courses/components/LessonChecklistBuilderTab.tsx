import React, { useState } from "react";
import {
  CheckSquare,
  Edit2,
  Link2,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Content } from "@/types/academy";
import {
  extractLessonChecklistContents,
  extractLessonOrientationConfig,
  resolveOrientationItemKeyForLesson,
  type OrientationUnlockRulesLike,
} from "@/features/orientation/utils";
import { useOrientationStatus } from "@/features/orientation/hooks/useOrientation";

interface ChecklistContentItem extends Content {
  body?: string | null;
}

interface LessonChecklistBuilderTabProps {
  lesson: {
    id: string | number;
    title: string;
    type?: string;
    order?: number | null;
    isOrientationLesson?: boolean;
    unlockRules?: OrientationUnlockRulesLike | null;
    contents?: ChecklistContentItem[];
  };
  moduleIsOrientation?: boolean;
  defaultCohortId?: number | null;
  isHealth?: boolean;
  isBusy?: boolean;
  isSavingLesson?: boolean;
  onCreateChecklistContent: (data: {
    lessonId: string;
    title: string;
    type: string;
    body?: string;
    visibility?: string;
    isDownloadable?: boolean;
  }) => Promise<unknown>;
  onUpdateChecklistContent: (
    contentId: string,
    data: { title?: string; body?: string },
  ) => Promise<unknown>;
  onDeleteChecklistContent: (contentId: string) => void;
  onUpdateLesson: (lessonId: string, data: Record<string, unknown>) => void;
}

export const LessonChecklistBuilderTab: React.FC<
  LessonChecklistBuilderTabProps
> = ({
  lesson,
  moduleIsOrientation = false,
  defaultCohortId = null,
  isHealth = false,
  isBusy = false,
  isSavingLesson = false,
  onCreateChecklistContent,
  onUpdateChecklistContent,
  onDeleteChecklistContent,
  onUpdateLesson,
}) => {
  const checklistItems = extractLessonChecklistContents(
    lesson,
  ) as ChecklistContentItem[];
  const initialConfig = extractLessonOrientationConfig(lesson);

  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");

  const [selectedOrientationKey, setSelectedOrientationKey] = useState(
    initialConfig.orientationItemKey,
  );
  const [agreementPrompt, setAgreementPrompt] = useState(
    initialConfig.agreementPrompt,
  );
  const [isOrientationLessonFlag, setIsOrientationLessonFlag] = useState(
    Boolean(lesson.isOrientationLesson || moduleIsOrientation),
  );

  // Sync local form state when navigating to a different lesson without calling setState in useEffect
  const [trackedLessonId, setTrackedLessonId] = useState(String(lesson.id));
  if (trackedLessonId !== String(lesson.id)) {
    const nextCfg = extractLessonOrientationConfig(lesson);
    setTrackedLessonId(String(lesson.id));
    setSelectedOrientationKey(nextCfg.orientationItemKey);
    setAgreementPrompt(nextCfg.agreementPrompt);
    setIsOrientationLessonFlag(
      Boolean(lesson.isOrientationLesson || moduleIsOrientation),
    );
    setEditingId(null);
  }

  const { data: orientationPreview } = useOrientationStatus(
    isHealth ? defaultCohortId : null,
  );

  const orientationKeyOptions = React.useMemo(() => {
    const backendList = Array.isArray(orientationPreview?.checklist)
      ? orientationPreview.checklist
      : [];
    if (backendList.length > 0) {
      return backendList
        .map((entry) => {
          const code = String(entry.key || entry.code || "");
          return {
            code,
            label: entry.title ? `${code} — ${entry.title}` : code,
          };
        })
        .filter((o) => Boolean(o.code));
    }
    return ["O-1", "O-2", "O-3", "O-4", "O-5", "O-6", "O-7", "O-8", "O-9"].map(
      (code) => ({ code, label: code }),
    );
  }, [orientationPreview]);

  const handleAddChecklistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isBusy) return;
    await onCreateChecklistContent({
      lessonId: String(lesson.id),
      title: newTitle.trim(),
      type: "CHECKLIST",
      ...(newBody.trim() ? { body: newBody.trim() } : {}),
      ...(isHealth ? { visibility: "ALL", isDownloadable: false } : {}),
    });
    setNewTitle("");
    setNewBody("");
  };

  const handleSaveEdit = async (contentId: string) => {
    if (!editTitle.trim() || isBusy) return;
    await onUpdateChecklistContent(contentId, {
      title: editTitle.trim(),
      body: editBody.trim(),
    });
    setEditingId(null);
  };

  const handleSaveOrientationLink = () => {
    const currentRules =
      lesson.unlockRules && typeof lesson.unlockRules === "object"
        ? lesson.unlockRules
        : {};
    onUpdateLesson(String(lesson.id), {
      isOrientationLesson: isOrientationLessonFlag,
      unlockRules: {
        ...currentRules,
        orientationItemKey: selectedOrientationKey || null,
        agreementPrompt: agreementPrompt.trim() || null,
      },
    });
  };

  const inferredOrientationKey = resolveOrientationItemKeyForLesson(lesson);
  const showOrientationSyncCard = Boolean(
    isHealth &&
      (moduleIsOrientation ||
        lesson.isOrientationLesson ||
        lesson.type === "CHECKLIST" ||
        lesson.type === "SIGNATURE" ||
        lesson.type === "LIVE"),
  );

  return (
    <div className="space-y-6">
      {/* Checklist Items Creator */}
      <div className="p-6 sm:p-7 rounded-3xl border border-slate-200 bg-white shadow-sm space-y-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-primary" />
              <h4 className="text-[16px] font-semibold text-slate-900 font-heading">
                Lesson Checklist Items
              </h4>
            </div>
            {(moduleIsOrientation || selectedOrientationKey || inferredOrientationKey) && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                {selectedOrientationKey || inferredOrientationKey
                  ? `Shown in /orientation under ${selectedOrientationKey || inferredOrientationKey}`
                  : "Shown in /orientation (Module 0)"}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Checkboxes created here appear in both the student&apos;s lesson view
            and their Orientation Checklist page, and all items must be ticked
            before the student can complete this lesson or requirement.
            PDFs, videos, and links in the Materials tab remain available
            alongside these checkboxes.
          </p>
        </div>

        <form
          onSubmit={handleAddChecklistItem}
          className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
        >
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">
              Checklist Item / Agreement Statement *
            </Label>
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., I have read the uploaded syllabus PDF and agree to the policy"
              className="h-10 bg-white"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">
              Optional Instructions / Details
            </Label>
            <Textarea
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Optional supporting notes shown beneath the checkbox..."
              rows={2}
              className="bg-white text-sm"
            />
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={!newTitle.trim() || isBusy}
              className="bg-primary hover:bg-[#084B78] text-white rounded-lg gap-1.5 font-medium"
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Add Checklist Item
            </Button>
          </div>
        </form>

        <div className="space-y-3">
          {checklistItems.length === 0 ? (
            <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <CheckSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-500 text-sm font-medium">
                No checklist items added to this lesson yet
              </p>
            </div>
          ) : (
            checklistItems.map((item, idx) => {
              const itemId = String(item.id);
              const isEditing = editingId === itemId;
              return (
                <div
                  key={itemId}
                  className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3"
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="h-9"
                      />
                      <Textarea
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        rows={2}
                        placeholder="Optional details..."
                        className="text-sm"
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                        >
                          <X className="w-3.5 h-3.5 mr-1" /> Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={!editTitle.trim() || isBusy}
                          onClick={() => void handleSaveEdit(itemId)}
                          className="bg-primary hover:bg-[#084B78] text-white"
                        >
                          <Save className="w-3.5 h-3.5 mr-1" /> Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-medium text-slate-900">
                            {item.title}
                          </p>
                          {item.body && (
                            <p className="text-xs text-slate-500 whitespace-pre-wrap">
                              {item.body}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-slate-400 hover:text-primary"
                          onClick={() => {
                            setEditingId(itemId);
                            setEditTitle(item.title || "");
                            setEditBody(item.body || "");
                          }}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          onClick={() => onDeleteChecklistContent(itemId)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* WABON Orientation Record Link */}
      {showOrientationSyncCard && (
        <div className="p-6 sm:p-7 rounded-3xl border border-slate-200 bg-white shadow-sm space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link2 className="w-5 h-5 text-primary" />
              <h4 className="text-[16px] font-semibold text-slate-900 font-heading">
                Orientation Checklist Sync
              </h4>
            </div>
            <p className="text-xs text-slate-500">
              Link this lesson to an Orientation Checklist item (O-1..O-9) in
              the backend orientation record and customize the acknowledgment
              label shown on this lesson.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Linked Backend Orientation Key
              </Label>
              <select
                value={selectedOrientationKey}
                onChange={(e) => setSelectedOrientationKey(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-white px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-primary outline-none"
              >
                <option value="">Auto-detect from lesson title / order</option>
                {orientationKeyOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Custom Agreement Prompt (optional)
              </Label>
              <Input
                value={agreementPrompt}
                onChange={(e) => setAgreementPrompt(e.target.value)}
                placeholder="Custom statement shown next to the orientation checkbox"
                className="h-10 bg-white"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isOrientationLessonFlag}
                onChange={(e) => setIsOrientationLessonFlag(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <span>Mark as non-gated Module 0 orientation lesson</span>
            </label>

            <Button
              type="button"
              size="sm"
              disabled={isSavingLesson}
              onClick={handleSaveOrientationLink}
              className="bg-primary hover:bg-[#084B78] text-white gap-1.5"
            >
              {isSavingLesson ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Save Orientation Sync
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

