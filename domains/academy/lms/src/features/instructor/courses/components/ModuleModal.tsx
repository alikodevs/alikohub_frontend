import React from "react";
import { PlusCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { sanitizeNumericString } from "@/components/ui/numeric-input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface ModuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: () => void;
  title: string;
  description: string;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  isCreating: boolean;
  isHealth?: boolean;
  unitNumber?: string;
  isOrientationModule?: boolean;
  track?: string;
  targetTheoryHours?: string;
  targetLabHours?: string;
  onUnitNumberChange?: (value: string) => void;
  onIsOrientationModuleChange?: (value: boolean) => void;
  onTrackChange?: (value: string) => void;
  onTargetTheoryHoursChange?: (value: string) => void;
  onTargetLabHoursChange?: (value: string) => void;
}

export const ModuleModal = ({
  isOpen,
  onClose,
  onCreate,
  title,
  description,
  onTitleChange,
  onDescriptionChange,
  isCreating,
  isHealth = false,
  unitNumber = "",
  isOrientationModule = false,
  track = "THEORY_ASYNC",
  targetTheoryHours = "",
  targetLabHours = "",
  onUnitNumberChange,
  onIsOrientationModuleChange,
  onTrackChange,
  onTargetTheoryHoursChange,
  onTargetLabHoursChange,
}: ModuleModalProps) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>Create New Module</DialogTitle>
          <DialogDescription>
            Add a new section to organize your course lessons.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">
              Module Title *
            </label>
            <Input
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="e.g., Unit 1: Role & Communication"
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">
              Description (optional)
            </label>
            <Textarea
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder="Brief description of this module..."
              className="resize-none min-h-[88px]"
            />
          </div>
          {isHealth && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isOrientationModule}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onIsOrientationModuleChange?.(checked);
                    if (checked && !unitNumber) {
                      onUnitNumberChange?.("0");
                    }
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-800">
                    This is the Orientation Module (Module 0)
                  </span>
                  <span className="block text-xs text-slate-500">
                    Students must complete Orientation first. Name does not
                    matter—checking this box is what satisfies the Orientation
                    check.
                  </span>
                </span>
              </label>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Unit Number {isOrientationModule ? "(0 for Orientation)" : "(1–9 for core units)"}
                  </label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={unitNumber}
                    onChange={(e) => {
                      const val = sanitizeNumericString(e.target.value, false);
                      if (val !== null) onUnitNumberChange?.(val);
                    }}
                    placeholder={isOrientationModule ? "0" : "1"}
                    className="h-10 bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Delivery Track
                  </label>
                  <select
                    value={track}
                    onChange={(e) => onTrackChange?.(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-primary outline-none"
                  >
                    <option value="THEORY_ASYNC">Theory (Online Async)</option>
                    <option value="THEORY_SYNC">Theory (Live Sync)</option>
                    <option value="SKILLS_LAB_IN_PERSON">Skills Lab (In Person)</option>
                    <option value="CLINICAL_IN_PERSON">Clinical Training (In Person)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Target Theory Hours (reference)
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={targetTheoryHours}
                    onChange={(e) => {
                      const val = sanitizeNumericString(e.target.value, true);
                      if (val !== null) onTargetTheoryHoursChange?.(val);
                    }}
                    placeholder="0"
                    className="h-10 bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Target Lab Hours (reference)
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={targetLabHours}
                    onChange={(e) => {
                      const val = sanitizeNumericString(e.target.value, true);
                      if (val !== null) onTargetLabHoursChange?.(val);
                    }}
                    placeholder="0"
                    className="h-10 bg-white"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug m-0">
                Note: The 35h / 33h / 40h publish check sums hours entered on individual lessons inside each module.
              </p>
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
            {isCreating ? "Creating..." : "Create Module"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
