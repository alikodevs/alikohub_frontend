import React from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Layers,
  Award,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ArrowRight,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useHealthAdminDashboard } from "@/features/health-portal/hooks/useHealthPortal";

export const AdminHealthOverviewTab: React.FC = () => {
  const { data, isLoading } = useHealthAdminDashboard();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const cohortCompliance: any[] = data?.cohortCompliance || [];
  const alerts: any[] = data?.alerts || [];
  const passRateByUnit: any[] = data?.passRateByUnit || [];
  const enrollmentAndPayments = data?.enrollmentAndPayments || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Admin Dashboard</h2>
          <p className="text-xs text-slate-500">
            Aliko Academy · Health · Program-wide WABON compliance &amp; oversight
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
            <Link to="/health/reviewer/overview">
              <ShieldCheck className="w-3.5 h-3.5 mr-1.5" /> Open Reviewer View
            </Link>
          </Button>
          <Button asChild size="sm" className="rounded-xl text-xs">
            <Link to="/admin/enrollments">Manage Cohorts</Link>
          </Button>
        </div>
      </div>

      {/* Top 5 KPI Cards (matching PDF A1) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="bg-[#0284C7] text-white border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider opacity-90">
              <span>Active Cohorts</span>
              <Layers className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold mt-2">{kpis.activeHealthCohorts ?? 0}</p>
            <p className="text-[11px] opacity-80 mt-1">
              {cohortCompliance[0]?.cohortName || "HEALTH cohorts"}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[#10B981] text-white border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider opacity-90">
              <span>Enrolled Students</span>
              <Users className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold mt-2">{kpis.totalEnrolledStudents ?? 0}</p>
            <p className="text-[11px] opacity-80 mt-1">Across active HEALTH cohorts</p>
          </CardContent>
        </Card>

        <Card className="bg-[#7C3AED] text-white border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider opacity-90">
              <span>Pending Credentials</span>
              <Award className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold mt-2">{kpis.pendingCredentialsCount ?? 0}</p>
            <p className="text-[11px] opacity-80 mt-1">Awaiting DOH / Director sign-off</p>
          </CardContent>
        </Card>

        <Card className="bg-[#F59E0B] text-white border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider opacity-90">
              <span>Active Alerts</span>
              <AlertTriangle className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold mt-2">{alerts.length}</p>
            <p className="text-[11px] opacity-80 mt-1">Items needing admin action</p>
          </CardContent>
        </Card>

        <Card className="bg-[#0F172A] text-white border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider opacity-90">
              <span>Health Courses</span>
              <BookOpen className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold mt-2">{kpis.activeHealthCourses ?? 0}</p>
            <p className="text-[11px] opacity-80 mt-1">Non-archived programs</p>
          </CardContent>
        </Card>
      </div>

      {/* Cohort Compliance + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-slate-200/80 shadow-xs">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Cohort Compliance
              </CardTitle>
              <p className="text-xs text-slate-500">
                Live enrollment caps, 10:1 ratios, 3-month window &amp; agreements
              </p>
            </div>
            <Link
              to="/admin/compliance"
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              Compliance &amp; Audits <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {cohortCompliance.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No active HEALTH cohorts found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                      <th className="py-2 pr-3">Cohort</th>
                      <th className="py-2 px-2">Students</th>
                      <th className="py-2 px-2">Ratios</th>
                      <th className="py-2 px-2">3-Month Window</th>
                      <th className="py-2 px-2">Agreements</th>
                      <th className="py-2 pl-2 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cohortCompliance.map((c) => (
                      <tr key={c.cohortId} className="hover:bg-slate-50/60">
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900">{c.cohortName}</div>
                          <div className="text-[11px] text-slate-500">
                            {c.courseTitle} {c.courseVersion ? `· v${c.courseVersion}` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-medium text-slate-700">
                          {c.enrolledCount} / {c.maxTheoryCap}
                        </td>
                        <td className="py-2.5 px-2">
                          <Badge
                            variant="outline"
                            className={
                              c.within30Cap && c.within10Ratio
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }
                          >
                            {c.within30Cap && c.within10Ratio ? "OK" : "Check"}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-2">
                          <Badge
                            variant="outline"
                            className={
                              c.within90Days
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-red-50 text-red-700 border-red-200"
                            }
                          >
                            {c.within90Days ? "Within 90d" : "Over 90d"}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-2 text-slate-700">
                          {c.agreementsSigned} / {c.enrolledCount}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <span className="font-bold text-slate-900">
                            {c.complianceScorePercent}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Alerts */}
        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-900">Alerts</CardTitle>
            <p className="text-xs text-slate-500">Items requiring admin action</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {alerts.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>All WABON compliance alerts are clear.</span>
              </div>
            ) : (
              alerts.map((alert, idx) => (
                <div
                  key={`${alert.type}-${idx}`}
                  className="p-3 rounded-xl border border-amber-200 bg-amber-50/60 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-900">{alert.type}</span>
                    <Badge className="bg-amber-100 text-amber-800 border-0 text-[10px]">
                      {alert.count}
                    </Badge>
                  </div>
                  <p className="text-amber-800/90">{alert.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Hours + Unit Pass Rates + Agreements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-900">
              Program Hours (WABON Standard)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-around py-4">
            {[
              { label: "Theory", hrs: 35, color: "border-[#0284C7] text-[#0284C7]" },
              { label: "Lab", hrs: 33, color: "border-[#10B981] text-[#10B981]" },
              { label: "Clinical", hrs: 40, color: "border-[#7C3AED] text-[#7C3AED]" },
            ].map((item) => (
              <div key={item.label} className="text-center space-y-2">
                <div
                  className={`w-16 h-16 rounded-full border-4 ${item.color} flex items-center justify-center font-bold text-base mx-auto`}
                >
                  {item.hrs}
                </div>
                <span className="text-xs font-medium text-slate-600 block">
                  {item.label}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-900">
              Quiz Pass Rate by Unit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between gap-1.5 h-32 pt-4">
              {passRateByUnit.map((u) => (
                <div key={u.code} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[10px] font-semibold text-slate-600">
                    {u.attempts > 0 ? `${u.passRatePercent}%` : "–"}
                  </span>
                  <div className="w-full bg-slate-100 rounded-t-md h-20 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-[#0284C7] rounded-t-md transition-all"
                      style={{ height: `${Math.max(4, u.passRatePercent)}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 font-medium">{u.code}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-900">
              Enrollment &amp; Agreements
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">Agreements signed</span>
              <span className="font-bold text-slate-900">
                {enrollmentAndPayments.agreementsSigned ?? 0} /{" "}
                {enrollmentAndPayments.totalEnrolled ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-600">TRTF fees</span>
              <span className="font-semibold text-slate-800">
                {enrollmentAndPayments.trtfReporting || "Reported quarterly"}
              </span>
            </div>
            <div className="pt-1 flex gap-2">
              <Button asChild variant="outline" size="sm" className="w-full text-xs rounded-xl">
                <Link to="/admin/programs">Programs &amp; Approvals</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

