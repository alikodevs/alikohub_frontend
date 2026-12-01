import React, { useState } from "react";
import {
  FileText,
  Lock,
  Unlock,
  Plus,
  Trash2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Pencil,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useHealthAdminApprovals,
  useCreateApproval,
  useUpdateApproval,
  useDeleteApproval,
  useProgramDocuments,
  useCreateProgramDocument,
  useUpdateProgramDocument,
  useDeleteProgramDocument,
  useLockCourse,
} from "@/features/health-portal/hooks/useHealthPortal";
import { AdminRefundsCard } from "@/features/admin/components/AdminRefundsCard";
import { useAdminCourses } from "@/hooks/useAcademy";

export const AdminProgramsApprovalsTab: React.FC = () => {
  const { data: approvals = [], isLoading: approvalsLoading } = useHealthAdminApprovals();
  const { data: documents = [], isLoading: docsLoading } = useProgramDocuments();
  const { data: coursesData } = useAdminCourses(1, 50);

  const createApproval = useCreateApproval();
  const updateApproval = useUpdateApproval();
  const deleteApproval = useDeleteApproval();
  const createDoc = useCreateProgramDocument();
  const updateDoc = useUpdateProgramDocument();
  const deleteDoc = useDeleteProgramDocument();
  const lockCourse = useLockCourse();

  const [confirmDeleteApprovalId, setConfirmDeleteApprovalId] = useState<number | null>(null);
  const [editingDocId, setEditingDocId] = useState<number | null>(null);

  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalForm, setApprovalForm] = useState({
    agency: "WABON",
    title: "",
    statuteRef: "",
    status: "SUBMITTED",
    nextStep: "",
  });

  const [showDocModal, setShowDocModal] = useState(false);
  const [docForm, setDocForm] = useState({
    title: "",
    category: "APPLICATION_PACKAGE",
    fileUrl: "",
    sharedWithReviewer: true,
  });

  interface ApprovalItem {
    id: number;
    agency: string;
    title: string;
    statuteRef?: string;
    status: string;
    nextStep?: string;
  }
  interface ProgramDocItem {
    id: number;
    title: string;
    category?: string;
    fileUrl: string;
    sharedWithReviewer?: boolean;
  }
  interface HealthCourseItem {
    id: string | number;
    title: string;
    domain?: string;
    version?: string;
    status?: string;
    isLocked?: boolean;
  }

  const allCourses: HealthCourseItem[] = Array.isArray(coursesData)
    ? (coursesData as unknown as HealthCourseItem[])
    : ((coursesData as { courses?: HealthCourseItem[]; items?: HealthCourseItem[] } | undefined)?.courses ||
        (coursesData as { courses?: HealthCourseItem[]; items?: HealthCourseItem[] } | undefined)?.items ||
        []);
  const healthCourses = allCourses.filter(
    (c) => (c.domain || "").toUpperCase() === "HEALTH",
  );

  const handleCreateApproval = (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvalForm.title.trim()) return;
    createApproval.mutate(approvalForm, {
      onSuccess: () => {
        setShowApprovalModal(false);
        setApprovalForm({
          agency: "WABON",
          title: "",
          statuteRef: "",
          status: "SUBMITTED",
          nextStep: "",
        });
      },
    });
  };

  const resetDocForm = () => {
    setEditingDocId(null);
    setDocForm({
      title: "",
      category: "APPLICATION_PACKAGE",
      fileUrl: "",
      sharedWithReviewer: true,
    });
  };

  const handleOpenEditDoc = (doc: {
    id: number;
    title: string;
    category?: string;
    fileUrl: string;
    sharedWithReviewer?: boolean;
  }) => {
    setEditingDocId(doc.id);
    setDocForm({
      title: doc.title || "",
      category: doc.category || "APPLICATION_PACKAGE",
      fileUrl: doc.fileUrl || "",
      sharedWithReviewer: doc.sharedWithReviewer !== false,
    });
    setShowDocModal(true);
  };

  const handleCreateDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docForm.title.trim() || !docForm.fileUrl.trim()) return;
    if (editingDocId !== null) {
      updateDoc.mutate(
        { id: editingDocId, payload: docForm },
        {
          onSuccess: () => {
            setShowDocModal(false);
            resetDocForm();
          },
        },
      );
      return;
    }
    createDoc.mutate(docForm, {
      onSuccess: () => {
        setShowDocModal(false);
        resetDocForm();
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Programs &amp; Approvals</h2>
          <p className="text-xs text-slate-500">
            Regulatory approvals, approved curriculum version lock, and program documents shared with WABON
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowApprovalModal(true)}
            className="rounded-xl text-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> Add Regulator Record
          </Button>
          <Button
            size="sm"
            onClick={() => {
              resetDocForm();
              setShowDocModal(true);
            }}
            className="rounded-xl text-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> Add Program Document
          </Button>
        </div>
      </div>

      {/* Regulators + Approved Version */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-slate-200/80 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-900">Regulators</CardTitle>
          </CardHeader>
          <CardContent>
            {approvalsLoading ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
              </div>
            ) : approvals.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No regulatory approval records yet. Click &quot;Add Regulator Record&quot; to create one.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                      <th className="py-2 pr-3">Agency</th>
                      <th className="py-2 px-2">What</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 px-2">Next Step</th>
                      <th className="py-2 pl-2 text-right">Update</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(approvals as ApprovalItem[]).map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">{a.agency}</td>
                        <td className="py-2.5 px-2">
                          <div className="font-medium text-slate-800">{a.title}</div>
                          {a.statuteRef && (
                            <div className="text-[11px] text-slate-500">{a.statuteRef}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          <Badge
                            variant="outline"
                            className={
                              a.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : a.status === "SUBMITTED"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-slate-100 text-slate-700"
                            }
                          >
                            {a.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-2 text-slate-600">{a.nextStep || "—"}</td>
                        <td className="py-2.5 pl-2 text-right">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <Select
                              value={a.status}
                              onValueChange={(val) =>
                                updateApproval.mutate({
                                  id: a.id,
                                  payload: {
                                    status: val,
                                    ...(val === "APPROVED"
                                      ? { approvedAt: new Date().toISOString() }
                                      : {}),
                                  },
                                })
                              }
                            >
                              <SelectTrigger className="h-7 w-28 text-[11px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="PLANNED">PLANNED</SelectItem>
                                <SelectItem value="SUBMITTED">SUBMITTED</SelectItem>
                                <SelectItem value="IN_REVIEW">IN_REVIEW</SelectItem>
                                <SelectItem value="APPROVED">APPROVED</SelectItem>
                              </SelectContent>
                            </Select>
                            {confirmDeleteApprovalId === a.id ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={deleteApproval.isPending}
                                onClick={() =>
                                  deleteApproval.mutate(a.id, {
                                    onSuccess: () => setConfirmDeleteApprovalId(null),
                                  })
                                }
                                className="h-7 px-2 text-[11px]"
                              >
                                Confirm
                              </Button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteApprovalId(a.id)}
                                className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                                title="Delete approval record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Approved Curriculum Version & Lock */}
        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary" /> Approved Curriculum Version
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {healthCourses.length === 0 ? (
              <p className="text-xs text-slate-500">No HEALTH courses found.</p>
            ) : (
              healthCourses.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{c.title}</p>
                      <p className="text-[11px] text-slate-500">
                        v{c.version || "1.0"} · {c.status}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        c.isLocked
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
                          : "bg-amber-50 text-amber-700 border-amber-200 text-[10px]"
                      }
                    >
                      {c.isLocked ? "Locked" : "Unlocked"}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={lockCourse.isPending}
                    onClick={() =>
                      lockCourse.mutate({ courseId: c.id, locked: !c.isLocked })
                    }
                    className="w-full h-7 text-[11px] rounded-lg"
                  >
                    {c.isLocked ? (
                      <>
                        <Unlock className="w-3 h-3 mr-1" /> Unlock Version
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3 mr-1" /> Lock Approved Version
                      </>
                    )}
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Program Documents */}
      <Card className="border-slate-200/80 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-slate-900">
            Program Documents (Shared Read-Only with WABON Reviewer)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {docsLoading ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : documents.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No program documents uploaded yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(documents as ProgramDocItem[]).map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {doc.title}
                      </p>
                      <p className="text-[11px] text-slate-500">{doc.category}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1"
                    >
                      View <ExternalLink className="w-3 h-3" />
                    </a>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditDoc(doc)}
                        className="text-slate-400 hover:text-primary transition-colors"
                        title="Edit document"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDoc.mutate(doc.id)}
                        className="text-slate-400 hover:text-red-600 transition-colors"
                        title="Delete document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Workforce Board Refund Agreements & Requests */}
      <AdminRefundsCard />

      {/* Add Approval Modal */}
      <Dialog open={showApprovalModal} onOpenChange={setShowApprovalModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Regulatory Approval Record</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateApproval} className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-700">Agency</label>
              <Input
                value={approvalForm.agency}
                onChange={(e) => setApprovalForm((p) => ({ ...p, agency: e.target.value }))}
                placeholder="WABON / Workforce Board / Credentia"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Title</label>
              <Input
                value={approvalForm.title}
                onChange={(e) => setApprovalForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Program approval · WAC 246-841A"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Statute / Ref</label>
              <Input
                value={approvalForm.statuteRef}
                onChange={(e) => setApprovalForm((p) => ({ ...p, statuteRef: e.target.value }))}
                placeholder="WAC 246-841A"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Next Step</label>
              <Input
                value={approvalForm.nextStep}
                onChange={(e) => setApprovalForm((p) => ({ ...p, nextStep: e.target.value }))}
                placeholder="e.g. Site visit / reviewer access"
              />
            </div>
            <Button type="submit" disabled={createApproval.isPending} className="w-full">
              {createApproval.isPending ? "Saving..." : "Save Approval Record"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Document Modal */}
      <Dialog
        open={showDocModal}
        onOpenChange={(nextOpen) => {
          setShowDocModal(nextOpen);
          if (!nextOpen) resetDocForm();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingDocId !== null ? "Edit Program Document" : "Add Program Document"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateDoc} className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-700">Document Title</label>
              <Input
                value={docForm.title}
                onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. WABON Application 2026"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Category</label>
              <Input
                value={docForm.category}
                onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                placeholder="APPLICATION_PACKAGE"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Document URL</label>
              <Input
                value={docForm.fileUrl}
                onChange={(e) => setDocForm((p) => ({ ...p, fileUrl: e.target.value }))}
                placeholder="https://..."
                required
              />
            </div>
            <Button
              type="submit"
              disabled={createDoc.isPending || updateDoc.isPending}
              className="w-full"
            >
              {createDoc.isPending || updateDoc.isPending
                ? "Saving..."
                : editingDocId !== null
                  ? "Update Document"
                  : "Add Document"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

