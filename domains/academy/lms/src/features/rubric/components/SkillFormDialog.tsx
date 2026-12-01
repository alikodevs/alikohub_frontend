import React, { useState } from "react";
import { Loader2, Plus, Save, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Skill, UpsertSkillDto } from "../types";
import { toast } from "sonner";

interface SkillFormDialogProps {
  open: boolean;
  skill?: Skill | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (dto: UpsertSkillDto, skillId?: string | number) => Promise<void>;
}

const InnerSkillForm: React.FC<{
  skill?: Skill | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (dto: UpsertSkillDto, skillId?: string | number) => Promise<void>;
}> = ({ skill, isSubmitting, onClose, onSubmit }) => {
  const isEdit = Boolean(skill?.id);
  const [skillNumber, setSkillNumber] = useState(skill?.skillNumber ?? "");
  const [name, setName] = useState(skill?.title || skill?.name || "");
  const [category, setCategory] = useState(skill?.category || "Basic Nursing");
  const [taughtInUnit, setTaughtInUnit] = useState(skill?.taughtInUnit ?? "");
  const [demoVideoUrl, setDemoVideoUrl] = useState(skill?.demoVideoUrl ?? "");
  const [stepsText, setStepsText] = useState(
    (skill?.criticalSteps || skill?.steps || []).join("\n"),
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const steps = stepsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!skillNumber.trim() || !name.trim() || !category.trim()) {
      toast.error("Skill number, title, and category are required.");
      return;
    }
    if (name.trim().length < 3) {
      toast.error("Skill title must be at least 3 characters.");
      return;
    }
    if (steps.length === 0) {
      toast.error("Enter at least one evaluation step (one per line).");
      return;
    }

    await onSubmit(
      {
        skillNumber: skillNumber.trim(),
        name: name.trim(),
        category: category.trim(),
        steps,
        taughtInUnit: taughtInUnit.trim() || null,
        demoVideoUrl: demoVideoUrl.trim() || null,
      },
      skill?.id,
    );
  };

  return (
    <form onSubmit={handleSave} className="space-y-3 pt-1">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">
            Skill Number *
          </label>
          <Input
            value={skillNumber}
            onChange={(e) => setSkillNumber(e.target.value)}
            placeholder="e.g. SK-23"
            className="h-9 text-xs rounded-xl"
            required
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">
            Category *
          </label>
          <Input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Infection Control"
            className="h-9 text-xs rounded-xl"
            required
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700">
          Skill Title *
        </label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Donning and Removing PPE Gown and Gloves"
          className="h-9 text-xs rounded-xl"
          required
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">
            Taught In Unit
          </label>
          <Input
            value={taughtInUnit}
            onChange={(e) => setTaughtInUnit(e.target.value)}
            placeholder="e.g. Unit 2: Infection Control"
            className="h-9 text-xs rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">
            Demo Video URL
          </label>
          <Input
            type="url"
            value={demoVideoUrl}
            onChange={(e) => setDemoVideoUrl(e.target.value)}
            placeholder="https://..."
            className="h-9 text-xs rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700">
          Critical Steps * (one step per line)
        </label>
        <Textarea
          rows={5}
          value={stepsText}
          onChange={(e) => setStepsText(e.target.value)}
          placeholder={
            "Perform hand hygiene before putting on PPE\nPut on gown and tie both neck and waist ties\nPut on gloves extending over gown cuffs"
          }
          className="text-xs resize-none rounded-xl"
          required
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="h-8 text-xs font-medium rounded-xl"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSubmitting}
          className="h-8 text-xs font-semibold bg-primary hover:bg-[#084B78] text-white border-0 rounded-xl"
        >
          {isSubmitting ? (
            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
          ) : isEdit ? (
            <Save className="w-3.5 h-3.5 mr-1.5" />
          ) : (
            <Plus className="w-3.5 h-3.5 mr-1.5" />
          )}
          {isEdit ? "Save Changes" : "Register Skill"}
        </Button>
      </div>
    </form>
  );
};

export const SkillFormDialog: React.FC<SkillFormDialogProps> = ({
  open,
  skill,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const isEdit = Boolean(skill?.id);

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 max-w-lg space-y-3">
        <div className="space-y-1">
          <DialogTitle className="text-base font-heading font-semibold text-slate-900 flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-primary" />
            {isEdit ? "Edit Core Competency Skill" : "Register Core Competency Skill"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 font-medium">
            {isEdit
              ? `Update competency metadata, unit mapping, demo link, or critical steps for ${skill?.skillNumber || "skill"}.`
              : "Add a state-aligned CNA lab skill and its critical evaluation steps."}
          </DialogDescription>
        </div>

        {open && (
          <InnerSkillForm
            key={skill?.id ? `edit-${skill.id}` : "create-new"}
            skill={skill}
            isSubmitting={isSubmitting}
            onClose={onClose}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

