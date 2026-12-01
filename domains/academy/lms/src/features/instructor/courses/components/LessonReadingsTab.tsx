import React, { useState } from "react";
import {
  BookOpen,
  Plus,
  Library,
  Loader2,
  CheckCircle2,
  Pencil,
  Trash2,
  Save,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  useCourseTextbooks,
  useAddTextbookMutation,
  useUpdateTextbookMutation,
  useDeleteTextbookMutation,
  useLessonReadings,
  useAssignReadingMutation,
  useUpdateReadingMutation,
  useDeleteReadingMutation,
} from "@/features/rubric/hooks/useCurriculumCrosswalk";
import type { CourseTextbook, LessonReading } from "@/features/rubric/types";
import { toast } from "sonner";

interface LessonReadingsTabProps {
  courseId?: number | string;
  lessonId: number | string;
  lessonTitle?: string;
}

const EMPTY_TEXTBOOK_FORM = {
  title: "",
  author: "",
  edition: "",
  isbn: "",
  publisher: "",
};

export const LessonReadingsTab: React.FC<LessonReadingsTabProps> = ({
  courseId,
  lessonId,
  lessonTitle,
}) => {
  const { data: textbooks = [], isLoading: isTextbooksLoading } =
    useCourseTextbooks(courseId);
  const { data: readings = [], isLoading: isReadingsLoading } =
    useLessonReadings(lessonId);

  const addTextbookMutation = useAddTextbookMutation();
  const updateTextbookMutation = useUpdateTextbookMutation();
  const deleteTextbookMutation = useDeleteTextbookMutation();
  const assignReadingMutation = useAssignReadingMutation();
  const updateReadingMutation = useUpdateReadingMutation();
  const deleteReadingMutation = useDeleteReadingMutation();

  const [showTextbookForm, setShowTextbookForm] = useState(false);
  const [editingTextbookId, setEditingTextbookId] = useState<number | null>(null);
  const [confirmDeleteTextbookId, setConfirmDeleteTextbookId] = useState<number | null>(null);
  const [tbForm, setTbForm] = useState(EMPTY_TEXTBOOK_FORM);

  const [readingForm, setReadingForm] = useState({
    textbookId: "",
    chapters: "",
    pageRange: "",
  });

  const [editingReadingId, setEditingReadingId] = useState<number | null>(null);
  const [editReadingForm, setEditReadingForm] = useState({
    textbookId: "",
    chapters: "",
    pageRange: "",
  });
  const [confirmDeleteReadingId, setConfirmDeleteReadingId] = useState<number | null>(null);

  const selectedTextbookId =
    readingForm.textbookId || (textbooks[0]?.id ? String(textbooks[0].id) : "");

  const resetTextbookForm = () => {
    setTbForm(EMPTY_TEXTBOOK_FORM);
    setEditingTextbookId(null);
    setShowTextbookForm(false);
  };

  const handleOpenEditTextbook = (tb: CourseTextbook) => {
    setEditingTextbookId(tb.id);
    setTbForm({
      title: tb.title || "",
      author: tb.author || "",
      edition: tb.edition || "",
      isbn: tb.isbn || "",
      publisher: tb.publisher || "",
    });
    setShowTextbookForm(true);
  };

  const handleSaveTextbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId && editingTextbookId === null) return;
    if (!tbForm.title.trim() || !tbForm.author.trim()) {
      toast.error("Textbook title and author are required.");
      return;
    }

    try {
      if (editingTextbookId !== null) {
        await updateTextbookMutation.mutateAsync({
          id: editingTextbookId,
          courseId,
          dto: {
            title: tbForm.title.trim(),
            author: tbForm.author.trim(),
            edition: tbForm.edition.trim() || null,
            isbn: tbForm.isbn.trim() || null,
            publisher: tbForm.publisher.trim() || null,
          },
        });
        resetTextbookForm();
      } else {
        const created = await addTextbookMutation.mutateAsync({
          courseId: Number(courseId),
          title: tbForm.title.trim(),
          author: tbForm.author.trim(),
          ...(tbForm.edition.trim() ? { edition: tbForm.edition.trim() } : {}),
          ...(tbForm.isbn.trim() ? { isbn: tbForm.isbn.trim() } : {}),
          ...(tbForm.publisher.trim() ? { publisher: tbForm.publisher.trim() } : {}),
        });
        resetTextbookForm();
        if (created?.id) {
          setReadingForm((prev) => ({ ...prev, textbookId: String(created.id) }));
        }
      }
    } catch {
      // handled by mutation onError toast
    }
  };

  const handleAssignReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTextbookId) {
      toast.error("Select or register a course textbook first.");
      return;
    }
    if (!readingForm.chapters.trim() || !readingForm.pageRange.trim()) {
      toast.error("Please enter assigned chapters and page range.");
      return;
    }

    try {
      await assignReadingMutation.mutateAsync({
        lessonId: Number(lessonId),
        textbookId: Number(selectedTextbookId),
        chapters: readingForm.chapters.trim(),
        pageRange: readingForm.pageRange.trim(),
        courseId: courseId ? Number(courseId) : undefined,
      });
      setReadingForm((prev) => ({ ...prev, chapters: "", pageRange: "" }));
    } catch {
      // handled by mutation onError toast
    }
  };

  const handleStartEditReading = (r: LessonReading) => {
    setEditingReadingId(r.id);
    setEditReadingForm({
      textbookId: String(r.textbookId),
      chapters: r.chapters || "",
      pageRange: r.pageRange || "",
    });
  };

  const handleSaveEditReading = async (readingId: number) => {
    if (!editReadingForm.chapters.trim() || !editReadingForm.pageRange.trim()) {
      toast.error("Chapters and page range are required.");
      return;
    }
    await updateReadingMutation.mutateAsync({
      id: readingId,
      dto: {
        ...(editReadingForm.textbookId
          ? { textbookId: Number(editReadingForm.textbookId) }
          : {}),
        chapters: editReadingForm.chapters.trim(),
        pageRange: editReadingForm.pageRange.trim(),
      },
    });
    setEditingReadingId(null);
  };

  const isSavingTextbook =
    addTextbookMutation.isPending || updateTextbookMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Assigned Lesson Readings */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" />
              Linked Textbook Readings
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Required reading crosswalk for{" "}
              <span className="font-medium text-slate-700">
                {lessonTitle || "this unit"}
              </span>{" "}
              (WAC 246-841A-440 syllabus correlation).
            </p>
          </div>
          <Badge variant="outline" className="text-[11px] font-medium w-fit">
            {readings.length} Assigned
          </Badge>
        </div>

        {isReadingsLoading ? (
          <div className="py-6 text-center text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1.5" />
            Loading lesson readings...
          </div>
        ) : readings.length > 0 ? (
          <div className="space-y-2.5">
            {readings.map((r, idx) => {
              const isEditing = editingReadingId === r.id;
              const isConfirming = confirmDeleteReadingId === r.id;

              if (isEditing) {
                return (
                  <div
                    key={r.id ?? idx}
                    className="p-3.5 rounded-xl border border-primary/30 bg-[#F7FAFC] grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
                  >
                    <div className="sm:col-span-2 space-y-1">
                      <Label className="text-[10px] text-slate-600">Textbook</Label>
                      <select
                        value={editReadingForm.textbookId}
                        onChange={(e) =>
                          setEditReadingForm((p) => ({ ...p, textbookId: e.target.value }))
                        }
                        className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      >
                        {textbooks.map((tb) => (
                          <option key={tb.id} value={tb.id}>
                            {tb.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-slate-600">Chapters</Label>
                      <Input
                        value={editReadingForm.chapters}
                        onChange={(e) =>
                          setEditReadingForm((p) => ({ ...p, chapters: e.target.value }))
                        }
                        className="h-8 text-xs bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-slate-600">Page Range</Label>
                      <Input
                        value={editReadingForm.pageRange}
                        onChange={(e) =>
                          setEditReadingForm((p) => ({ ...p, pageRange: e.target.value }))
                        }
                        className="h-8 text-xs bg-white"
                      />
                    </div>
                    <div className="sm:col-span-4 flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingReadingId(null)}
                        className="h-7 px-2.5 text-xs"
                      >
                        <X className="w-3.5 h-3.5 mr-1" /> Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={updateReadingMutation.isPending}
                        onClick={() => handleSaveEditReading(r.id)}
                        className="h-7 px-3 text-xs bg-primary text-white"
                      >
                        <Save className="w-3.5 h-3.5 mr-1" /> Save
                      </Button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={r.id ?? idx}
                  className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="text-xs font-medium text-slate-900">
                        {r.textbook?.title || `Textbook #${r.textbookId}`}
                      </span>
                      {r.textbook?.edition && (
                        <Badge className="bg-slate-200/70 text-slate-700 border-0 text-[10px]">
                          {r.textbook.edition}
                        </Badge>
                      )}
                    </div>
                    {r.textbook?.author && (
                      <p className="text-[11px] text-slate-500 pl-5">
                        Author: {r.textbook.author}
                        {r.textbook?.isbn ? ` · ISBN: ${r.textbook.isbn}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 pl-5 sm:pl-0 flex-wrap">
                    <Badge className="bg-[#EAF3F9] text-primary border border-primary/20 text-[11px] font-medium">
                      {r.chapters}
                    </Badge>
                    <Badge variant="outline" className="text-[11px] font-medium">
                      {r.pageRange}
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleStartEditReading(r)}
                      className="h-7 px-2 text-slate-500 hover:text-primary"
                      title="Edit reading assignment"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    {isConfirming ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={deleteReadingMutation.isPending}
                        onClick={async () => {
                          await deleteReadingMutation.mutateAsync(r.id);
                          setConfirmDeleteReadingId(null);
                        }}
                        className="h-7 px-2 text-[11px]"
                      >
                        Confirm
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteReadingId(r.id)}
                        className="h-7 px-2 text-slate-400 hover:text-red-600"
                        title="Remove reading"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center text-xs text-slate-500">
            No textbook chapters assigned to this lesson yet.
          </div>
        )}

        {/* Assign Reading Form */}
        <form
          onSubmit={handleAssignReading}
          className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-[11px] font-medium text-slate-600">
              Course Textbook
            </Label>
            <select
              value={selectedTextbookId}
              onChange={(e) =>
                setReadingForm((prev) => ({
                  ...prev,
                  textbookId: e.target.value,
                }))
              }
              disabled={isTextbooksLoading || textbooks.length === 0}
              className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              {textbooks.length === 0 ? (
                <option value="">Register a textbook below first...</option>
              ) : (
                textbooks.map((tb) => (
                  <option key={tb.id} value={tb.id}>
                    {tb.title} ({tb.author})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-[11px] font-medium text-slate-600">
              Chapters
            </Label>
            <Input
              value={readingForm.chapters}
              onChange={(e) =>
                setReadingForm((prev) => ({ ...prev, chapters: e.target.value }))
              }
              placeholder="e.g. Ch. 4 - Infection Control"
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[11px] font-medium text-slate-600">
              Page Range
            </Label>
            <Input
              value={readingForm.pageRange}
              onChange={(e) =>
                setReadingForm((prev) => ({ ...prev, pageRange: e.target.value }))
              }
              placeholder="e.g. pp. 52-74"
              className="h-9 text-xs"
            />
          </div>

          <div className="md:col-span-4 flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={
                assignReadingMutation.isPending || textbooks.length === 0
              }
              className="h-9 px-4 bg-primary hover:bg-[#084B78] text-white text-xs font-medium rounded-lg"
            >
              {assignReadingMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5 mr-1.5" />
              )}
              Link Reading to Lesson
            </Button>
          </div>
        </form>
      </div>

      {/* Course Textbooks Catalog */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Library className="w-4 h-4 text-slate-600" />
              Registered Course Textbooks ({textbooks.length})
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Textbooks available across all units in this course.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (showTextbookForm) {
                resetTextbookForm();
              } else {
                setEditingTextbookId(null);
                setTbForm(EMPTY_TEXTBOOK_FORM);
                setShowTextbookForm(true);
              }
            }}
            className="h-8 text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            {showTextbookForm ? "Close Form" : "Register Textbook"}
          </Button>
        </div>

        {showTextbookForm && (
          <form
            onSubmit={handleSaveTextbook}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-800">
              {editingTextbookId !== null
                ? "Edit Course Textbook"
                : "Register New Course Textbook"}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-medium">
                  Textbook Title *
                </Label>
                <Input
                  value={tbForm.title}
                  onChange={(e) =>
                    setTbForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="e.g. Hartman's Nursing Assistant Care"
                  className="h-9 text-xs bg-white"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-medium">Author *</Label>
                <Input
                  value={tbForm.author}
                  onChange={(e) =>
                    setTbForm((p) => ({ ...p, author: e.target.value }))
                  }
                  placeholder="e.g. Jetta Fuzy, RN, MS"
                  className="h-9 text-xs bg-white"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-medium">Edition</Label>
                <Input
                  value={tbForm.edition}
                  onChange={(e) =>
                    setTbForm((p) => ({ ...p, edition: e.target.value }))
                  }
                  placeholder="e.g. 5th Edition"
                  className="h-9 text-xs bg-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-medium">ISBN</Label>
                <Input
                  value={tbForm.isbn}
                  onChange={(e) =>
                    setTbForm((p) => ({ ...p, isbn: e.target.value }))
                  }
                  placeholder="e.g. 978-1604251401"
                  className="h-9 text-xs bg-white"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label className="text-[11px] font-medium">Publisher</Label>
                <Input
                  value={tbForm.publisher}
                  onChange={(e) =>
                    setTbForm((p) => ({ ...p, publisher: e.target.value }))
                  }
                  placeholder="e.g. Hartman Publishing"
                  className="h-9 text-xs bg-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              {editingTextbookId !== null && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetTextbookForm}
                  className="h-8 px-3 text-xs"
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                size="sm"
                disabled={isSavingTextbook}
                className="h-8 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
              >
                {isSavingTextbook ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : null}
                {editingTextbookId !== null
                  ? "Update Textbook"
                  : "Save Course Textbook"}
              </Button>
            </div>
          </form>
        )}

        {textbooks.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {textbooks.map((tb) => {
              const isConfirming = confirmDeleteTextbookId === tb.id;
              return (
                <div
                  key={tb.id}
                  className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 text-xs flex items-start justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-medium text-slate-800 truncate">{tb.title}</div>
                    <div className="text-slate-500">
                      {tb.author}
                      {tb.edition ? ` · ${tb.edition}` : ""}
                      {tb.publisher ? ` · ${tb.publisher}` : ""}
                    </div>
                    {tb.isbn && (
                      <div className="text-[10px] font-mono text-slate-400">
                        ISBN: {tb.isbn}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEditTextbook(tb)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-white transition-colors"
                      title="Edit textbook"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {isConfirming ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={deleteTextbookMutation.isPending}
                        onClick={async () => {
                          await deleteTextbookMutation.mutateAsync(tb.id);
                          setConfirmDeleteTextbookId(null);
                        }}
                        className="h-7 px-2 text-[10px]"
                      >
                        Confirm
                      </Button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTextbookId(tb.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete textbook"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

