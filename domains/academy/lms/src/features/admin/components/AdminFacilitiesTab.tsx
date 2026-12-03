import React, { useState } from "react";
import { Building2, Plus, Loader2, ExternalLink, Trash2, Pencil } from "lucide-react";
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
  useHealthAdminFacilities,
  useCreateFacility,
  useUpdateFacility,
  useDeleteFacility,
} from "@/features/health-portal/hooks/useHealthPortal";

export const AdminFacilitiesTab: React.FC = () => {
  const { data: facilities = [], isLoading } = useHealthAdminFacilities();
  const createFacility = useCreateFacility();
  const updateFacility = useUpdateFacility();
  const deleteFacility = useDeleteFacility();

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "",
    unitType: "Subacute Unit",
    address: "",
    agreementSigned: false,
    agreementUrl: "",
    agreementExpiresAt: "",
    maxRatio: 10,
  });

  const resetForm = () => {
    setEditingId(null);
    setForm({
      name: "",
      unitType: "Subacute Unit",
      address: "",
      agreementSigned: false,
      agreementUrl: "",
      agreementExpiresAt: "",
      maxRatio: 10,
    });
  };

  const handleOpenEdit = (f: Record<string, unknown>) => {
    setEditingId(Number(f.id));
    setForm({
      name: String(f.name || ""),
      unitType: String(f.unitType || "Subacute Unit"),
      address: String(f.address || ""),
      agreementSigned: Boolean(f.agreementSigned ?? false),
      agreementUrl: String(f.agreementUrl || ""),
      agreementExpiresAt: f.agreementExpiresAt
        ? String(f.agreementExpiresAt).slice(0, 10)
        : "",
      maxRatio: Number(f.maxRatio ?? 10),
    });
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editingId !== null) {
      updateFacility.mutate(
        {
          id: editingId,
          payload: {
            ...form,
            agreementExpiresAt: form.agreementExpiresAt || null,
          },
        },
        {
          onSuccess: () => {
            setOpen(false);
            resetForm();
          },
        },
      );
      return;
    }

    createFacility.mutate(
      {
        ...form,
        agreementExpiresAt: form.agreementExpiresAt || undefined,
      },
      {
        onSuccess: () => {
          setOpen(false);
          resetForm();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Clinical Facilities</h2>
          <p className="text-xs text-slate-500">
            Clinical rotation sites, signed affiliation agreements, and 10:1 max group caps
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            resetForm();
            setOpen(true);
          }}
          className="rounded-xl text-xs"
        >
          <Plus className="w-3.5 h-3.5 mr-1" /> Add Clinical Facility
        </Button>
      </div>

      <Card className="border-slate-200/80 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-primary" /> Affiliated Facilities ({facilities.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : facilities.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No clinical facilities registered yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Facility</th>
                    <th className="py-2 px-2">Unit Type</th>
                    <th className="py-2 px-2">Max Ratio</th>
                    <th className="py-2 px-2">Agreement</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(facilities as Array<{
                    id: number;
                    name: string;
                    unitType?: string;
                    address?: string;
                    agreementSigned?: boolean;
                    agreementUrl?: string;
                    maxRatio?: number;
                    status?: string;
                  }>).map((f) => (
                    <tr key={f.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900">{f.name}</div>
                        {f.address && <div className="text-[11px] text-slate-500">{f.address}</div>}
                      </td>
                      <td className="py-2.5 px-2 text-slate-700">{f.unitType}</td>
                      <td className="py-2.5 px-2 text-slate-700">{f.maxRatio || 10}:1</td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={
                              f.agreementSigned && Boolean(f.agreementUrl)
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }
                          >
                            {f.agreementSigned && Boolean(f.agreementUrl) ? "Signed" : "Pending"}
                          </Badge>
                          {f.agreementUrl && (
                            <a
                              href={f.agreementUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <Badge variant="outline">{f.status || "ACTIVE"}</Badge>
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[11px] rounded-lg"
                            onClick={() => handleOpenEdit(f)}
                            title="Edit facility"
                          >
                            <Pencil className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] rounded-lg"
                            onClick={() =>
                              updateFacility.mutate({
                                id: f.id,
                                payload: {
                                  status: f.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                                },
                              })
                            }
                          >
                            {f.status === "ACTIVE" ? "Deactivate" : "Activate"}
                          </Button>
                          {confirmDeleteId === f.id ? (
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={deleteFacility.isPending}
                              onClick={() =>
                                deleteFacility.mutate(f.id, {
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
                              onClick={() => setConfirmDeleteId(f.id)}
                              className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg"
                              title="Delete facility"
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

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingId !== null ? "Edit Clinical Facility" : "Add Clinical Facility"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-700">Facility Name *</label>
              <Input
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Swedish Medical Center — Subacute"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Unit Type</label>
              <Input
                value={form.unitType}
                onChange={(e) => setForm((p) => ({ ...p, unitType: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Address</label>
              <Input
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Agreement File URL</label>
              <Input
                value={form.agreementUrl}
                onChange={(e) => setForm((p) => ({ ...p, agreementUrl: e.target.value }))}
                placeholder="https://..."
              />
            </div>
            <Button type="submit" disabled={createFacility.isPending} className="w-full">
              {createFacility.isPending ? "Saving..." : "Save Facility"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

