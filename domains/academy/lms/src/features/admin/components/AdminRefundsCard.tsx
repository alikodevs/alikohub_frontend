import React, { useState } from "react";
import { Loader2, Plus, Receipt, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/ui/numeric-input";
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
  useCreateRefund,
  useDeleteRefund,
  useHealthAdminRefunds,
  useUpdateRefund,
} from "@/features/health-portal/hooks/useHealthPortal";

interface RefundRecord {
  id: number | string;
  userId?: string;
  cohortId?: number | null;
  tuitionPaid: number;
  progressPercent: number;
  calculatedRefundAmount: number;
  agreementRuleApplied?: string;
  reason?: string | null;
  status: string;
  createdAt?: string;
}

export const AdminRefundsCard: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | string | null>(null);
  const [form, setForm] = useState({
    userId: "",
    tuitionPaid: 0,
    progressPercent: 0,
    reason: "",
  });

  const { data: refundsRaw = [], isLoading } = useHealthAdminRefunds(
    statusFilter !== "ALL" ? { status: statusFilter } : undefined,
  );
  const createRefund = useCreateRefund();
  const updateRefund = useUpdateRefund();
  const deleteRefund = useDeleteRefund();

  const refunds = refundsRaw as RefundRecord[];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createRefund.mutate(
      {
        ...(form.userId.trim() ? { userId: form.userId.trim() } : {}),
        tuitionPaid: Number(form.tuitionPaid) || 0,
        progressPercent: Number(form.progressPercent) || 0,
        ...(form.reason.trim() ? { reason: form.reason.trim() } : {}),
      },
      {
        onSuccess: () => {
          setShowCreateModal(false);
          setForm({ userId: "", tuitionPaid: 0, progressPercent: 0, reason: "" });
        },
      },
    );
  };

  return (
    <Card className="border-slate-200/80 shadow-xs">
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-primary" /> Workforce Board Refund Requests ({refunds.length})
          </CardTitle>
          <p className="text-xs text-slate-500 mt-0.5">
            Pro-rata WAC 490-105 refund calculations, review decisions, and cancellations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="OPEN">OPEN</SelectItem>
              <SelectItem value="APPROVED">APPROVED</SelectItem>
              <SelectItem value="DENIED">DENIED</SelectItem>
              <SelectItem value="PAID">PAID</SelectItem>
            </SelectContent>
          </Select>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowCreateModal(true)}
            className="h-8 text-xs rounded-xl"
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> New Refund Request
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="py-6 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        ) : refunds.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No refund requests recorded.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-3">Student / User ID</th>
                  <th className="py-2 px-2">Tuition Paid</th>
                  <th className="py-2 px-2">Completion</th>
                  <th className="py-2 px-2">Calculated Refund</th>
                  <th className="py-2 px-2">Rule / Reason</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {refunds.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-800">
                      {r.userId || `#${r.id}`}
                    </td>
                    <td className="py-2.5 px-2 text-slate-700">
                      ${Number(r.tuitionPaid || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-slate-700">
                      {Number(r.progressPercent || 0)}%
                    </td>
                    <td className="py-2.5 px-2 font-semibold text-slate-900">
                      ${Number(r.calculatedRefundAmount || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-slate-600 max-w-xs truncate">
                      {r.agreementRuleApplied || r.reason || "—"}
                    </td>
                    <td className="py-2.5 px-2">
                      <Badge
                        variant="outline"
                        className={
                          r.status === "APPROVED" || r.status === "PAID"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : r.status === "DENIED"
                              ? "bg-red-50 text-red-700 border-red-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                        }
                      >
                        {r.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <Select
                          value={r.status}
                          onValueChange={(val) =>
                            updateRefund.mutate({ id: r.id, status: val })
                          }
                        >
                          <SelectTrigger className="h-7 w-28 text-[11px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="OPEN">OPEN</SelectItem>
                            <SelectItem value="APPROVED">APPROVED</SelectItem>
                            <SelectItem value="DENIED">DENIED</SelectItem>
                            <SelectItem value="PAID">PAID</SelectItem>
                          </SelectContent>
                        </Select>

                        {confirmDeleteId === r.id ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={deleteRefund.isPending}
                            onClick={() => {
                              deleteRefund.mutate(r.id, {
                                onSuccess: () => setConfirmDeleteId(null),
                              });
                            }}
                            className="h-7 px-2 text-[11px]"
                          >
                            Confirm
                          </Button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(r.id)}
                            className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                            title="Delete refund record"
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

      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Refund Request</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-700">Student User ID</label>
              <Input
                value={form.userId}
                onChange={(e) => setForm((p) => ({ ...p, userId: e.target.value }))}
                placeholder="Firebase UID (optional — defaults to current user)"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700">Tuition Paid ($)</label>
                <NumericInput
                  min={0}
                  value={form.tuitionPaid}
                  onValueChange={(val) => setForm((p) => ({ ...p, tuitionPaid: val }))}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Completion (%)</label>
                <NumericInput
                  min={0}
                  max={100}
                  value={form.progressPercent}
                  onValueChange={(val) => setForm((p) => ({ ...p, progressPercent: val }))}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Reason</label>
              <Input
                value={form.reason}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                placeholder="Withdrawal / schedule conflict..."
              />
            </div>
            <Button type="submit" disabled={createRefund.isPending} className="w-full">
              {createRefund.isPending ? "Saving..." : "Calculate & Save Refund"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

