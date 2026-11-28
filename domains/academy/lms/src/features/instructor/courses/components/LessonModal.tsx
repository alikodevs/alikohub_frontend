import React from "react";
import { Input } from "@/components/ui/input";
import { sanitizeNumericString } from "@/components/ui/numeric-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface LessonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: () => void;
  title: string;
  lessonType: string;
  onTitleChange: (value: string) => void;
  onTypeChange: (value: string) => void;
  isCreating: boolean;
  isHealth?: boolean;
  estimatedHours?: string;
  hourType?: string;
  isCreditHour?: boolean;
  onEstimatedHoursChange?: (value: string) => void;
  onHourTypeChange?: (value: string) => void;
  onIsCreditHourChange?: (value: boolean) => void;
}

export const LessonModal = ({
  isOpen,
  onClose,
  onCreate,
  title,
  lessonType,
  onTitleChange,
  onTypeChange,
  isCreating,
  isHealth = false,
  estimatedHours = "",
  hourType = "THEORY",
  isCreditHour = true,
  onEstimatedHoursChange,
  onHourTypeChange,
  onIsCreditHourChange,
}: LessonModalProps) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Create New Lesson</DialogTitle>
          <DialogDescription>
            Add a new lesson with video, reading, lab, or clinical content.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">
              Lesson Title *
            </label>
            <Input
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="e.g., L2 · Introduction video"
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">
              Lesson Type
            </label>
            <select
              value={lessonType}
              onChange={(e) => onTypeChange(e.target.value)}
              className="flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-primary outline-none cursor-pointer"
            >
              <option value="VIDEO">Video Lesson</option>
              <option value="WEBINAR">Live Webinar</option>
              <option value="QUIZ">Quiz</option>
              <option value="ASSIGNMENT">Assignment</option>
              {isHealth && (
                <>
                  <option value="TEXT">Text / Mini-Lesson</option>
                  <option value="READING">Textbook / Reading</option>
                  <option value="DISCUSSION">Unit Discussion</option>
                  <option value="SKILLS">Skills Lab</option>
                  <option value="CLINICAL">Clinical Training</option>
                  <option value="LIVE">Live Orientation Session</option>
                  <option value="CHECKLIST">Orientation Checklist</option>
                  <option value="SIGNATURE">Agreement Signature</option>
                </>
              )}
            </select>
          </div>

          {isHealth && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Credit Hours
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={estimatedHours}
                    onChange={(e) => {
                      const val = sanitizeNumericString(e.target.value, true);
                      if (val !== null) onEstimatedHoursChange?.(val);
                    }}
                    placeholder="e.g., 1.5"
                    className="h-10 bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Counts Toward
                  </label>
                  <select
                    value={hourType}
                    onChange={(e) => onHourTypeChange?.(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-primary outline-none"
                  >
                    <option value="THEORY">Theory (35h req)</option>
                    <option value="LAB">Skills Lab (33h req)</option>
                    <option value="CLINICAL">Clinical (40h req)</option>
                    <option value="NON_CREDIT">Non-Credit (0h)</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isCreditHour}
                  onChange={(e) => onIsCreditHourChange?.(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                <span>Include in WABON required hour totals (Theory / Lab / Clinical)</span>
              </label>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="font-medium">
            Cancel
          </Button>
          <Button
            onClick={onCreate}
            disabled={isCreating}
            className="bg-primary hover:bg-[#084B78] text-white font-medium border-0"
          >
            {isCreating ? "Creating..." : "Create Lesson"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
