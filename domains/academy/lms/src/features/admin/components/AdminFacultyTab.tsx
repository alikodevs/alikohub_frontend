import React, { useState } from "react";
import {
  useApproveInstructorCredentials,
} from "@/hooks/useAcademy";
import { useVerifyDohCredential } from "@/features/health-portal/hooks/useHealthPortal";
import {
  useAllInstructorsList,
  useDeleteCredentialsMutation,
} from "@/features/rubric/hooks/useSkillsLab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle2,
  Clock,
  Search,
  ShieldCheck,
  Loader2,
  Award,
  Trash2,
} from "lucide-react";

interface AdminFacultyTabProps {
  userMap: Record<string, string>;
}

export const AdminFacultyTab: React.FC<AdminFacultyTabProps> = ({ userMap }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [dohFilter, setDohFilter] = useState<string>("ALL");
  const [approvedFilter, setApprovedFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const { data: instructorsPage, isLoading } = useAllInstructorsList({
    page,
    pageSize: 20,
    ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
    ...(dohFilter === "VERIFIED"
      ? { dohVerified: true }
      : dohFilter === "UNVERIFIED"
        ? { dohVerified: false }
        : {}),
    ...(approvedFilter === "APPROVED"
      ? { approved: true }
      : approvedFilter === "PENDING"
        ? { approved: false }
        : {}),
  });
  const approveMutation = useApproveInstructorCredentials();
  const verifyDohMutation = useVerifyDohCredential();
  const deleteCredentialsMutation = useDeleteCredentialsMutation();

  const instructors = instructorsPage?.items ?? [];
  const totalPages = instructorsPage?.totalPages ?? 1;

  const handleApprove = async (userId: string) => {
    setApprovingId(userId);
    try {
      await approveMutation.mutateAsync(userId);
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            Qualified Faculty Roster &amp; Credentials
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Review registered RN credentials, verify WA DOH license, and issue Program Director (RN) approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={dohFilter}
            onValueChange={(val) => {
              setDohFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36 h-9 text-xs bg-slate-50 border-[#E2E8F0]">
              <SelectValue placeholder="DOH Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All DOH Status</SelectItem>
              <SelectItem value="VERIFIED">DOH Verified</SelectItem>
              <SelectItem value="UNVERIFIED">Unverified</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={approvedFilter}
            onValueChange={(val) => {
              setApprovedFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36 h-9 text-xs bg-slate-50 border-[#E2E8F0]">
              <SelectValue placeholder="Approval" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Approvals</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search faculty by name or license..."
              className="pl-9 h-9 text-xs bg-slate-50 border-[#E2E8F0]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-slate-500 uppercase text-xs font-bold border-b border-[#E2E8F0]">
              <tr>
                <th className="px-6 py-4">Instructor</th>
                <th className="px-6 py-4">RN License #</th>
                <th className="px-6 py-4">License Expiration</th>
                <th className="px-6 py-4">LTC Experience</th>
                <th className="px-6 py-4">Train-the-Trainer</th>
                <th className="px-6 py-4">Director Approval</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-zinc-500">
                    <Clock className="w-7 h-7 animate-spin mx-auto mb-2 text-zinc-400" />
                    Loading qualified instructors...
                  </td>
                </tr>
              ) : instructors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-zinc-500 text-xs">
                    No instructor credential records found.
                  </td>
                </tr>
              ) : (
                instructors.map((inst, idx) => {
                  const rawRecord = inst as unknown as Record<string, unknown>;
                  const uid = String(inst.userId || inst.firebaseId || "");
                  const displayName =
                    inst.user?.firstname || inst.user?.lastname
                      ? `${inst.user?.firstname || ""} ${inst.user?.lastname || ""}`.trim()
                      : userMap[uid] || uid;
                  const email = inst.user?.email || "";
                  const approved = Boolean(
                    rawRecord.isDirectorApproved ?? inst.approved,
                  );
                  const isConfirmingDelete = Boolean(uid && confirmDeleteUserId === uid);

                  return (
                    <tr
                      key={String(inst.id || uid || idx)}
                      className="hover:bg-[#EAF3F9] transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900 text-xs">
                          {displayName}
                        </div>
                        {email && (
                          <div className="text-[11px] text-slate-500">{email}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs font-mono font-bold text-slate-800">
                        {inst.rnLicenseNumber || "—"}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {inst.rnLicenseExpiration
                          ? new Date(inst.rnLicenseExpiration).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-700">
                        {inst.yearsLongTermCareExp != null
                          ? `${inst.yearsLongTermCareExp} Years`
                          : "—"}
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant="outline"
                          className={
                            inst.isTrainTheTrainerCertified
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
                              : "bg-slate-50 text-slate-500 border-slate-200 text-[10px]"
                          }
                        >
                          {inst.isTrainTheTrainerCertified ? "CERTIFIED" : "PENDING"}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant="outline"
                          className={
                            approved
                              ? "bg-[#EAF3F9] text-primary border-primary/20 text-[10px]"
                              : "bg-amber-50 text-amber-700 border-amber-200 text-[10px]"
                          }
                        >
                          {approved ? "APPROVED" : "PENDING APPROVAL"}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2 justify-end">
                          {!inst.dohVerifiedAt && uid && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={verifyDohMutation.isPending}
                              onClick={() =>
                                verifyDohMutation.mutate({
                                  instructorUserId: uid,
                                  roleTitle: "Instructor (RN)",
                                  approve: true,
                                })
                              }
                              className="h-8 text-xs font-medium"
                            >
                              Verify &amp; Approve (DOH)
                            </Button>
                          )}
                          {!approved ? (
                            <Button
                              size="sm"
                              disabled={!uid || approveMutation.isPending}
                              onClick={() => handleApprove(uid)}
                              className="h-8 text-xs font-medium bg-primary hover:bg-[#084B78] text-white"
                            >
                              {approvingId === uid ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                              )}
                              Approve Credentials
                            </Button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                            </span>
                          )}
                          {uid && (
                            isConfirmingDelete ? (
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={deleteCredentialsMutation.isPending}
                                onClick={async () => {
                                  await deleteCredentialsMutation.mutateAsync(uid);
                                  setConfirmDeleteUserId(null);
                                }}
                                className="h-8 text-xs font-medium"
                              >
                                Confirm
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmDeleteUserId(uid)}
                                className="h-8 px-2 text-red-600 hover:text-red-700 hover:bg-red-50"
                                title="Remove credentials"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-[#E2E8F0] text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} ({instructorsPage?.total ?? instructors.length} records)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-3 text-xs"
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-7 px-3 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

