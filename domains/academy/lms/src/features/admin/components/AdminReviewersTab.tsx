import React, { useState } from "react";
import { ShieldCheck, Plus, Loader2, Eye, Lock, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useHealthAdminReviewers,
  useInviteReviewer,
  useUpdateReviewerStatus,
  useDeleteReviewer,
  useReviewerAuditLogs,
} from "@/features/health-portal/hooks/useHealthPortal";

const getDefaultExpiryDate = () =>
  new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const AdminReviewersTab: React.FC = () => {
  const { data: reviewers = [], isLoading } = useHealthAdminReviewers();
  const { data: auditLogs = [], isLoading: logsLoading } = useReviewerAuditLogs();
  const inviteReviewer = useInviteReviewer();
  const updateStatus = useUpdateReviewerStatus();
  const deleteReviewer = useDeleteReviewer();
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => ({
    email: "",
    agency: "WABON",
    reviewerTitle: "Nursing education consultant",
    scope: "Program + all cohorts + course player",
    maskStudentNames: false,
    expiresAt: getDefaultExpiryDate(),
  }));

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email.trim()) return;
    inviteReviewer.mutate(form, {
      onSuccess: () => {
        setOpen(false);
        setForm({
          email: "",
          agency: "WABON",
          reviewerTitle: "Nursing education consultant",
          scope: "Program + all cohorts + course player",
          maskStudentNames: false,
          expiresAt: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10),
        });
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">WABON Reviewer Access</h2>
          <p className="text-xs text-slate-500">
            Give Board of Nursing &amp; Workforce Board staff read-only access to program, cohorts, and evidence
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} className="rounded-xl text-xs">
          <Plus className="w-3.5 h-3.5 mr-1" /> Invite Reviewer
        </Button>
      </div>

      {/* Reviewer Access Table */}
      <Card className="border-slate-200/80 shadow-xs">
        <CardContent className="pt-5">
          {isLoading ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : reviewers.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No reviewers invited yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Reviewer</th>
                    <th className="py-2 px-2">Agency</th>
                    <th className="py-2 px-2">Scope</th>
                    <th className="py-2 px-2">Expires</th>
                    <th className="py-2 px-2">Last Active</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reviewers as Array<{
                    id: number;
                    reviewerTitle?: string;
                    email: string;
                    agency?: string;
                    scope?: string;
                    expiresAt?: string;
                    lastActiveAt?: string;
                    status: string;
                  }>).map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900">{r.reviewerTitle}</div>
                        <div className="text-[11px] text-slate-500">{r.email}</div>
                      </td>
                      <td className="py-2.5 px-2 font-medium text-slate-700">{r.agency}</td>
                      <td className="py-2.5 px-2 text-slate-600">{r.scope}</td>
                      <td className="py-2.5 px-2 text-slate-600">
                        {r.expiresAt ? new Date(r.expiresAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-2.5 px-2 text-slate-600">
                        {r.lastActiveAt ? new Date(r.lastActiveAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-2.5 px-2">
                        <Badge
                          variant="outline"
                          className={
                            r.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : r.status === "REVOKED"
                                ? "bg-red-50 text-red-700 border-red-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                          }
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] rounded-lg"
                            onClick={() =>
                              updateStatus.mutate({
                                id: r.id,
                                status: r.status === "REVOKED" ? "ACTIVE" : "REVOKED",
                              })
                            }
                          >
                            {r.status === "REVOKED" ? "Restore" : "Revoke"}
                          </Button>
                          {confirmDeleteId === r.id ? (
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={deleteReviewer.isPending}
                              onClick={() =>
                                deleteReviewer.mutate(r.id, {
                                  onSuccess: () => setConfirmDeleteId(null),
                                })
                              }
                              className="h-7 px-2 text-[11px] rounded-lg"
                            >
                              Confirm
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteId(r.id)}
                              className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg"
                              title="Delete reviewer access"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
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

      {/* Scope / Limits / Audit Info (matching PDF A8) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-primary" /> What reviewers can see
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600 space-y-1">
            <p>• Program profile and documents</p>
            <p>• All 9 units in the read-only player</p>
            <p>• Cohort ratios, seat-time &amp; integrity logs</p>
            <p>• Skills, clinical &amp; faculty files</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-600" /> What they cannot do
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600 space-y-1">
            <p>• Edit content, courses, or grades</p>
            <p>• Message or contact students</p>
            <p>• See payment card data</p>
            <p>• Download WABON-owned media outside LMS</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Audit log
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600">
            Every reviewer page view and export is logged with timestamp and IP. Student names can be masked for review.
          </CardContent>
        </Card>
      </div>

      {/* Live Audit Log */}
      <Card className="border-slate-200/80 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-slate-900">
            Reviewer Audit Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No reviewer audit events recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Reviewer</th>
                    <th className="py-2 px-2">Action</th>
                    <th className="py-2 px-2">Resource</th>
                    <th className="py-2 px-2">IP</th>
                    <th className="py-2 pl-2 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(auditLogs as Array<{
                    id: number;
                    reviewerId?: number;
                    action: string;
                    resource?: string;
                    ipAddress?: string;
                    createdAt: string;
                    reviewer?: { email?: string };
                  }>).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-3 font-medium text-slate-800">
                        {log.reviewer?.email || `Reviewer #${log.reviewerId}`}
                      </td>
                      <td className="py-2 px-2">
                        <Badge variant="outline" className="text-[10px]">
                          {log.action}
                        </Badge>
                      </td>
                      <td className="py-2 px-2 text-slate-600">{log.resource}</td>
                      <td className="py-2 px-2 text-slate-500">{log.ipAddress || "—"}</td>
                      <td className="py-2 pl-2 text-right text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite WABON / WTB Reviewer</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-700">Email *</label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="consultant@doh.wa.gov"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700">Agency</label>
                <Input
                  value={form.agency}
                  onChange={(e) => setForm((p) => ({ ...p, agency: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Expires At</label>
                <Input
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Reviewer Title</label>
              <Input
                value={form.reviewerTitle}
                onChange={(e) => setForm((p) => ({ ...p, reviewerTitle: e.target.value }))}
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="mask-names"
                checked={form.maskStudentNames}
                onCheckedChange={(v) =>
                  setForm((p) => ({ ...p, maskStudentNames: Boolean(v) }))
                }
              />
              <label htmlFor="mask-names" className="text-xs text-slate-700">
                Mask student names by default
              </label>
            </div>
            <Button type="submit" disabled={inviteReviewer.isPending} className="w-full">
              {inviteReviewer.isPending ? "Sending..." : "Create Reviewer Access"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

