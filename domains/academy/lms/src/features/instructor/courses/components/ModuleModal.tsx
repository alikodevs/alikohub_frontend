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
  targetTheoryHours?: string;
  targetLabHours?: string;
  onUnitNumberChange?: (value: string) => void;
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
  targetTheoryHours = "",
  targetLabHours = "",
  onUnitNumberChange,
  onTargetTheoryHoursChange,
  onTargetLabHoursChange,
}: ModuleModalProps) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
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
              placeholder="e.g., Section 1: Introduction"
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
              className="resize-none min-h-[100px]"
            />
          </div>
          {isHealth && (
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Unit # (0–9)
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={unitNumber}
                  onChange={(e) => {
                    const val = sanitizeNumericString(e.target.value, false);
                    if (val !== null) onUnitNumberChange?.(val);
                  }}
                  placeholder="0"
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Theory Hours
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
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Lab Hours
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
                  className="h-10"
                />
              </div>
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
