import React, { useState, useMemo } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  LayoutGrid,
  FileText,
  BookOpen,
  PlayCircle,
  Users,
  Clock,
  ShieldCheck,
  Stethoscope,
  Building2,
  Award,
  MapPin,
  ListChecks,
  FolderArchive,
  MessageSquarePlus,
  Download,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  EyeOff,
  Eye,
  Loader2,
  Send,
  Plus,
  LogOut,
  Menu,
  X,
  Trash2,
  Search,
} from "lucide-react";
import { useLogout } from "@/features/auth/hooks/useAuth";
import { cn } from "@/lib/utils";
import logoLms from "@/assets/Aliko Academy LMS Icon.png";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useReviewerOverview,
  useReviewerProgramProfile,
  useReviewerCurriculum,
  useReviewerUnitDetail,
  useReviewerCohortRatios,
  useReviewerSeatTime,
  useReviewerStudentSeatTimeLog,
  useReviewerIntegrity,
  useReviewerSkills,
  useReviewerClinical,
  useReviewerFaculty,
  useReviewerFacilities,
  useReviewerCrosswalk,
  useReviewerRequests,
  useCreateReviewerRequest,
  useReplyToReviewerRequest,
  useUpdateReviewerRequestStatus,
  useDeleteReviewerRequest,
} from "../hooks/useHealthPortal";
import { healthReviewerService } from "../services/healthReviewerService";
import { downloadWabonSubmissionPacket } from "../utils/wabonSubmissionPacket";
import { toast } from "sonner";

type ReviewerTab =
  | "overview"
  | "program-profile"
  | "curriculum"
  | "unit-detail"
  | "cohorts"
  | "seat-time"
  | "integrity"
  | "skills"
  | "clinical"
  | "faculty"
  | "facilities"
  | "crosswalk"
  | "evidence-locker"
  | "requests";

export const ReviewerPortalPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { moduleId } = useParams<{ moduleId?: string }>();

  const activeTab: ReviewerTab = useMemo(() => {
    const p = location.pathname;
    if (moduleId || p.includes("/units/")) return "unit-detail";
    if (p.endsWith("/program-profile")) return "program-profile";
    if (p.endsWith("/curriculum")) return "curriculum";
    if (p.endsWith("/cohorts")) return "cohorts";
    if (p.endsWith("/seat-time")) return "seat-time";
    if (p.endsWith("/integrity")) return "integrity";
    if (p.endsWith("/skills")) return "skills";
    if (p.endsWith("/clinical")) return "clinical";
    if (p.endsWith("/faculty")) return "faculty";
    if (p.endsWith("/facilities")) return "facilities";
    if (p.endsWith("/crosswalk")) return "crosswalk";
    if (p.endsWith("/evidence-locker")) return "evidence-locker";
    if (p.endsWith("/requests")) return "requests";
    return "overview";
  }, [location.pathname, moduleId]);

  const [selectedCohortId, setSelectedCohortId] = useState<number | undefined>(
    undefined,
  );
  const [maskedNames, setMaskedNames] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [crosswalkFilter, setCrosswalkFilter] = useState<"ALL" | "MET" | "OPEN">(
    "ALL",
  );
  const [newReqOpen, setNewReqOpen] = useState(false);
  const [reqForm, setReqForm] = useState({
    title: "",
    description: "",
    category: "GENERAL",
  });
  const [replyTextByReq, setReplyTextByReq] = useState<Record<number, string>>({});
  const [exportingType, setExportingType] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const { data: overviewList } = useReviewerOverview(undefined);
  const { data: overview, isLoading: overviewLoading } =
    useReviewerOverview(selectedCohortId);
  const { data: curriculum } = useReviewerCurriculum();
  const { data: programProfile, isLoading: profileLoading } =
    useReviewerProgramProfile();
  const { data: unitDetail, isLoading: unitLoading } = useReviewerUnitDetail(
    activeTab === "unit-detail" ? moduleId : undefined,
    selectedCohortId || overview?.activeCohorts?.[0]?.id,
  );

  const cohorts: any[] = overviewList?.activeCohorts || overview?.activeCohorts || [];
  const activeCohortId = selectedCohortId || cohorts[0]?.id;
  const activeCourseId = curriculum?.courseId;

  const { data: ratiosData, isLoading: ratiosLoading } = useReviewerCohortRatios(
    activeTab === "cohorts" ? activeCohortId : undefined,
  );
  const { data: seatTimeData, isLoading: seatTimeLoading } = useReviewerSeatTime(
    activeTab === "seat-time" ? activeCohortId : undefined,
    maskedNames,
  );
  const { data: studentDailyLog } = useReviewerStudentSeatTimeLog(
    activeCohortId,
    selectedStudentId || undefined,
  );
  const { data: integrityData, isLoading: integrityLoading } =
    useReviewerIntegrity(activeTab === "integrity" ? activeCohortId : undefined);
  const { data: skillsData, isLoading: skillsLoading } = useReviewerSkills(
    activeTab === "skills" ? activeCohortId : undefined,
  );
  const { data: clinicalData, isLoading: clinicalLoading } = useReviewerClinical(
    activeTab === "clinical" ? activeCohortId : undefined,
  );
  const { data: facultyData, isLoading: facultyLoading } = useReviewerFaculty();
  const { data: facilitiesData, isLoading: facilitiesLoading } =
    useReviewerFacilities();
  const { data: crosswalkData, isLoading: crosswalkLoading } =
    useReviewerCrosswalk(activeCohortId);
  const [reqStatusFilter, setReqStatusFilter] = useState<string>("ALL");
  const [reqSearch, setReqSearch] = useState<string>("");
  const [confirmDeleteReqId, setConfirmDeleteReqId] = useState<number | string | null>(null);
  const { data: requestsData = [], isLoading: requestsLoading } =
    useReviewerRequests({
      ...(reqStatusFilter !== "ALL" ? { status: reqStatusFilter } : {}),
      ...(reqSearch.trim() ? { search: reqSearch.trim() } : {}),
      ...(activeCohortId ? { cohortId: Number(activeCohortId) } : {}),
    });

  const createReq = useCreateReviewerRequest();
  const replyReq = useReplyToReviewerRequest();
  const updateReqStatus = useUpdateReviewerRequestStatus();
  const deleteReq = useDeleteReviewerRequest();
  const logout = useLogout();

  const handleDownloadExport = async (type: string) => {
    if (!activeCohortId) {
      toast.error("Select a cohort first to generate an export.");
      return;
    }
    setExportingType(type);
    try {
      const res = await healthReviewerService.exportEvidence(type, activeCohortId);
      const isCsv = res?.format === "csv";
      const content = isCsv ? res.content : JSON.stringify(res, null, 2);
      const blob = new Blob([content], {
        type: isCsv ? "text/csv;charset=utf-8" : "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res?.filename || `wabons_${type}_${activeCohortId}.${isCsv ? "csv" : "json"}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${a.download}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Failed to export evidence");
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadSubmissionPacket = async () => {
    if (!activeCohortId) {
      toast.error("Select a cohort first");
      return;
    }
    try {
      setExportingType("packet");
      const dossierRes = await healthReviewerService.exportEvidence("dossier", activeCohortId);
      downloadWabonSubmissionPacket(
        {
          programName: programProfile?.programName,
          courseTitle: curriculum?.courseTitle,
          cohortName: cohorts.find((c: any) => c.id === activeCohortId)?.name || `Cohort #${activeCohortId}`,
          dossier: dossierRes,
          overview,
          programProfile,
          curriculum,
          crosswalk: crosswalkData,
          faculty: facultyData?.instructors || facultyData || [],
          facilities: facilitiesData?.facilities || facilitiesData || [],
        },
        `WABON_Submission_Packet_Cohort_${activeCohortId}.html`,
      );
      toast.success("Consolidated WABON submission packet downloaded");
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Failed to build submission packet");
    } finally {
      setExportingType(null);
    }
  };

  const navSections = [
    {
      title: "REVIEW",
      items: [
        { label: "Overview", href: "/health/reviewer/overview", icon: LayoutGrid, tab: "overview" },
        { label: "Program Profile", href: "/health/reviewer/program-profile", icon: FileText, tab: "program-profile" },
        { label: "Curriculum & Units", href: "/health/reviewer/curriculum", icon: BookOpen, tab: "curriculum" },
        ...(activeCourseId
          ? [
              {
                label: "Course Player (read-only)",
                href: `/learn/${activeCourseId}`,
                icon: PlayCircle,
                tab: "player",
              },
            ]
          : []),
      ],
    },
    {
      title: "COHORTS",
      items: [
        { label: "Cohorts & Ratios", href: "/health/reviewer/cohorts", icon: Users, tab: "cohorts" },
        { label: "Attendance & Seat-Time", href: "/health/reviewer/seat-time", icon: Clock, tab: "seat-time" },
        { label: "Assessments & Integrity", href: "/health/reviewer/integrity", icon: ShieldCheck, tab: "integrity" },
        { label: "Skills Lab Records", href: "/health/reviewer/skills", icon: Stethoscope, tab: "skills" },
        { label: "Clinical Records", href: "/health/reviewer/clinical", icon: Building2, tab: "clinical" },
      ],
    },
    {
      title: "PEOPLE & SITES",
      items: [
        { label: "Faculty Credentials", href: "/health/reviewer/faculty", icon: Award, tab: "faculty" },
        { label: "Clinical Facilities", href: "/health/reviewer/facilities", icon: MapPin, tab: "facilities" },
      ],
    },
    {
      title: "EVIDENCE",
      items: [
        { label: "Requirements Crosswalk", href: "/health/reviewer/crosswalk", icon: ListChecks, tab: "crosswalk" },
        { label: "Evidence Locker", href: "/health/reviewer/evidence-locker", icon: FolderArchive, tab: "evidence-locker" },
        {
          label: "Requests & Findings",
          href: "/health/reviewer/requests",
          icon: MessageSquarePlus,
          tab: "requests",
          badge: overview?.openRequestsCount,
        },
      ],
    },
  ];

  const renderNavSections = (onNavigate?: () => void) => (
    <nav className="flex-1 overflow-y-auto p-3 space-y-5">
      {navSections.map((sec) => (
        <div key={sec.title}>
          <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {sec.title}
          </p>
          <div className="space-y-0.5">
            {sec.items.map((item) => {
              const Icon = item.icon;
              const active =
                activeTab === item.tab ||
                (item.tab === "curriculum" && activeTab === "unit-detail");
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors",
                    active
                      ? "bg-[#EAF3F9] text-[#0A65A0] font-semibold"
                      : "text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof (item as any).badge === "number" && (item as any).badge > 0 && (
                    <Badge className="bg-amber-500 text-white border-0 text-[10px] px-1.5 py-0">
                      {(item as any).badge}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F8FB]">
      {/* Desktop Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 shrink-0 hidden lg:flex flex-col sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-100 shrink-0">
          <img src={logoLms} alt="Aliko Academy LMS" className="h-8 w-auto" />
        </div>
        {renderNavSections()}
      </aside>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white border-r border-slate-200 flex flex-col h-full shadow-xl z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100 shrink-0">
              <img src={logoLms} alt="Aliko Academy LMS" className="h-8 w-auto" />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="h-8 w-8 rounded-lg text-slate-500"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            {renderNavSections(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 min-h-16 py-2.5 bg-white border-b border-slate-200 px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Open reviewer menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden h-9 w-9 rounded-xl border border-slate-200 text-slate-700 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </Button>
            <Badge className="bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-semibold truncate max-w-[230px] sm:max-w-none">
              {overview?.readOnlyBanner || "Read-only review access · all views logged"}
            </Badge>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <select
              aria-label="Switch portal view"
              value="/health/reviewer/overview"
              onChange={(e) => {
                if (e.target.value) navigate(e.target.value);
              }}
              className="h-8 px-2.5 sm:px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 shrink-0"
            >
              <option value="/health/reviewer/overview">Reviewer Portal</option>
              <option value="/instructor">Instructor Portal (Read-Only)</option>
              <option value="/dashboard">Student Portal (Read-Only)</option>
            </select>
            {cohorts.length > 0 && (
              <select
                aria-label="Select cohort"
                value={activeCohortId || ""}
                onChange={(e) => setSelectedCohortId(Number(e.target.value))}
                className="h-8 px-2.5 sm:px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 flex-1 sm:flex-initial min-w-0 max-w-[220px]"
              >
                {cohorts.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 shrink-0">
              <div className="w-8 h-8 rounded-full bg-[#0F2A4A] text-white text-xs font-bold flex items-center justify-center shrink-0">
                WR
              </div>
              <div className="hidden md:block leading-tight">
                <p className="text-xs font-semibold text-slate-900">WABON Reviewer</p>
                <p className="text-[10px] text-slate-500">Nursing Education Consultant · read-only</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => logout()}
                title="Sign out"
                className="h-8 px-2 text-slate-500 hover:text-red-600 shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* W1 · Overview */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                    Program Review · Aliko Academy NA-C Training Program
                  </h1>
                  <p className="text-xs text-slate-500">
                    Washington State Board of Nursing · Traditional nursing assistant training program · WAC 246-841A
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleDownloadExport("dossier")}
                  disabled={exportingType === "dossier"}
                  className="bg-[#0F2A4A] hover:bg-[#173963] text-white text-xs rounded-xl w-full sm:w-auto shrink-0"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  {exportingType === "dossier" ? "Building..." : "Download Full Dossier"}
                </Button>
              </div>

              {overviewLoading ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="w-7 h-7 animate-spin text-primary" />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
                    <Card className="bg-[#10B981] text-white border-0">
                      <CardContent className="p-4">
                        <p className="text-[11px] uppercase font-semibold opacity-90">Requirements Met</p>
                        <p className="text-2xl font-bold mt-2">
                          {overview?.requirementsSummary?.met ?? 0} / {overview?.requirementsSummary?.total ?? 64}
                        </p>
                        <p className="text-[11px] opacity-80 mt-1">
                          {overview?.requirementsSummary?.open ?? 0} open
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="bg-[#0284C7] text-white border-0">
                      <CardContent className="p-4">
                        <p className="text-[11px] uppercase font-semibold opacity-90">Program Hours</p>
                        <p className="text-2xl font-bold mt-2">{overview?.programHours?.total ?? 108}</p>
                        <p className="text-[11px] opacity-80 mt-1">
                          {overview?.programHours?.theory ?? 35} theory · {overview?.programHours?.lab ?? 33} lab · {overview?.programHours?.clinical ?? 40} clinical
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="bg-[#7C3AED] text-white border-0">
                      <CardContent className="p-4">
                        <p className="text-[11px] uppercase font-semibold opacity-90">Active Cohorts</p>
                        <p className="text-2xl font-bold mt-2">{cohorts.length}</p>
                        <p className="text-[11px] opacity-80 mt-1">
                          {cohorts[0] ? `${cohorts[0].enrolledCount} students · cap ${cohorts[0].cap}` : "—"}
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="bg-[#F59E0B] text-white border-0">
                      <CardContent className="p-4">
                        <p className="text-[11px] uppercase font-semibold opacity-90">Open Findings</p>
                        <p className="text-2xl font-bold mt-2">{overview?.openRequestsCount ?? 0}</p>
                        <p className="text-[11px] opacity-80 mt-1">Requests &amp; Q&amp;A threads</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-[#0F172A] text-white border-0">
                      <CardContent className="p-4">
                        <p className="text-[11px] uppercase font-semibold opacity-90">Faculty</p>
                        <p className="text-2xl font-bold mt-2">{overview?.facultyCount ?? 0} RN</p>
                        <p className="text-[11px] opacity-80 mt-1">Active WA RN licenses</p>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <Card className="lg:col-span-2 border-slate-200/80 shadow-xs">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-bold text-slate-900">
                          Compliance by Area
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="overflow-x-auto">
                        <table className="w-full min-w-[540px] text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                              <th className="py-2 pr-3">Area</th>
                              <th className="py-2 px-2">Rule</th>
                              <th className="py-2 px-2">Status</th>
                              <th className="py-2 pl-2 text-right">Evidence</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(overview?.complianceByArea || []).map((row: any) => (
                              <tr
                                key={row.area}
                                onClick={() =>
                                  navigate(
                                    `/health/reviewer/${row.evidenceRoute === "ratios" ? "cohorts" : row.evidenceRoute}`,
                                  )
                                }
                                className="hover:bg-slate-50 cursor-pointer"
                              >
                                <td className="py-2.5 pr-3 font-semibold text-slate-900 whitespace-nowrap">{row.area}</td>
                                <td className="py-2.5 px-2 text-slate-600">{row.rule}</td>
                                <td className="py-2.5 px-2 whitespace-nowrap">
                                  <Badge
                                    variant="outline"
                                    className={
                                      row.status === "MET"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-amber-50 text-amber-700 border-amber-200"
                                    }
                                  >
                                    {row.status === "MET" ? "Met" : `Open ${row.detail || ""}`}
                                  </Badge>
                                </td>
                                <td className="py-2.5 pl-2 text-right font-semibold text-primary whitespace-nowrap">
                                  Open <ChevronRight className="w-3.5 h-3.5 inline" />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200/80 shadow-xs">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-bold text-slate-900">
                          Program at a Glance
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2.5 text-xs">
                        {Object.entries(overview?.programAtAGlance || {}).map(([k, v]) => (
                          <div key={k} className="flex flex-wrap justify-between gap-2 py-1 border-b border-slate-100">
                            <span className="text-slate-500 capitalize shrink-0">{k.replace(/([A-Z])/g, " $1")}</span>
                            <span className="font-semibold text-slate-900 text-right break-words min-w-0">{String(v)}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>
                </>
              )}
            </div>
          )}

          {/* W2 · Program Profile */}
          {activeTab === "program-profile" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Program Profile</h1>
                <p className="text-xs text-slate-500">Approved settings and read-only regulatory documents</p>
              </div>
              {profileLoading ? (
                <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card className="border-slate-200/80 shadow-xs">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-bold">Program Record</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5 text-xs">
                      {Object.entries(programProfile?.programRecord || {}).map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-3 py-1.5 border-b border-slate-100">
                          <span className="text-slate-500 capitalize">{k.replace(/([A-Z])/g, " $1")}</span>
                          <span className="font-semibold text-slate-900 text-right">{String(v)}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="border-slate-200/80 shadow-xs">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-bold">Documents (Read-Only)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {(programProfile?.documents || []).length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">No shared program documents yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 text-xs">
                          {(programProfile?.documents || []).map((doc: any) => (
                            <div key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate">{doc.title}</p>
                                <p className="text-[11px] text-slate-500">{doc.category}</p>
                              </div>
                              <a
                                href={doc.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-primary hover:underline shrink-0"
                              >
                                View
                              </a>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* W3 · Curriculum & Units */}
          {activeTab === "curriculum" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900">Curriculum &amp; Units</h1>
                  <p className="text-xs text-slate-500">
                    {curriculum?.courseTitle} · v{curriculum?.version}
                  </p>
                </div>
                {activeCourseId && (
                  <Button asChild variant="outline" size="sm" className="text-xs rounded-xl w-full sm:w-auto shrink-0">
                    <Link to={`/learn/${activeCourseId}`}>
                      <PlayCircle className="w-3.5 h-3.5 mr-1.5" /> Open Course Player (Read-Only)
                    </Link>
                  </Button>
                )}
              </div>

              <Card className="border-slate-200/80 shadow-xs">
                <CardContent className="pt-5 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                        <th className="py-2 pr-3">Unit</th>
                        <th className="py-2 px-2">Theory</th>
                        <th className="py-2 px-2">Lab</th>
                        <th className="py-2 px-2">Videos</th>
                        <th className="py-2 px-2">Stories / Quiz / Pyramid</th>
                        <th className="py-2 px-2">Status</th>
                        <th className="py-2 pl-2 text-right">Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(curriculum?.units || []).map((u: any) => (
                        <tr key={u.moduleId} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-3 font-semibold text-slate-900">{u.title}</td>
                          <td className="py-2.5 px-2">{u.theoryHours ?? 0} h</td>
                          <td className="py-2.5 px-2">{u.labHours ?? 0} h</td>
                          <td className="py-2.5 px-2">{u.videosLinked}/{u.videosTotal}</td>
                          <td className="py-2.5 px-2">
                            {u.storiesCount} · {u.quizzesCount} · {u.pyramidsCount}
                          </td>
                          <td className="py-2.5 px-2">
                            <Badge variant="outline" className={u.status === "Complete" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}>
                              {u.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                            <Link
                              to={`/health/reviewer/units/${u.moduleId}`}
                              className="font-semibold text-primary hover:underline"
                            >
                              Open ›
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {/* W4 · Unit Detail */}
          {activeTab === "unit-detail" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <Button variant="outline" size="sm" onClick={() => navigate("/health/reviewer/curriculum")} className="rounded-xl text-xs shrink-0">
                    <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back
                  </Button>
                  <div className="min-w-0">
                    <h1 className="text-lg sm:text-xl font-bold text-slate-900">{unitDetail?.title || "Unit Detail"}</h1>
                    <p className="text-xs text-slate-500">
                      Theory: {unitDetail?.totals?.theoryHours ?? 0}h · Lab: {unitDetail?.totals?.labHours ?? 0}h
                    </p>
                  </div>
                </div>
              </div>

              {unitLoading ? (
                <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <Card className="lg:col-span-2 border-slate-200/80 shadow-xs">
                    <CardHeader className="pb-3"><CardTitle className="text-sm font-bold">Item List</CardTitle></CardHeader>
                    <CardContent className="overflow-x-auto">
                      <table className="w-full min-w-[520px] text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                            <th className="py-2 pr-2">#</th>
                            <th className="py-2 px-2">Item</th>
                            <th className="py-2 px-2">Type</th>
                            <th className="py-2 px-2">Hour Type</th>
                            <th className="py-2 pl-2 text-right">Minutes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(unitDetail?.items || []).map((it: any) => (
                            <tr key={it.lessonId}>
                              <td className="py-2 pr-2 font-semibold text-slate-500">{it.itemNumber}</td>
                              <td className="py-2 px-2 font-medium text-slate-900">{it.title}</td>
                              <td className="py-2 px-2">{it.type}</td>
                              <td className="py-2 px-2">{it.hourType}</td>
                              <td className="py-2 pl-2 text-right font-semibold">{it.minutes}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>

                  <div className="space-y-4">
                    <Card className="border-slate-200/80 shadow-xs">
                      <CardHeader className="pb-2"><CardTitle className="text-sm font-bold">Teaching &amp; Learning Pattern</CardTitle></CardHeader>
                      <CardContent className="space-y-2 text-xs">
                        {Object.entries(unitDetail?.patternCheck || {}).map(([k, ok]) => (
                          <div key={k} className="flex items-center justify-between">
                            <span className="capitalize text-slate-700">{k.replace(/([A-Z])/g, " $1")}</span>
                            {ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-amber-500" />}
                          </div>
                        ))}
                      </CardContent>
                    </Card>

                    {unitDetail?.cohortResults && (
                      <Card className="border-slate-200/80 shadow-xs">
                        <CardHeader className="pb-2"><CardTitle className="text-sm font-bold">Cohort Results</CardTitle></CardHeader>
                        <CardContent className="space-y-2 text-xs">
                          <div className="flex justify-between"><span>Started</span><strong>{unitDetail.cohortResults.started}</strong></div>
                          <div className="flex justify-between"><span>Quiz Passed</span><strong>{unitDetail.cohortResults.quizPassed}</strong></div>
                          <div className="flex justify-between"><span>Avg Theory Hours</span><strong>{unitDetail.cohortResults.avgTheoryHours}h</strong></div>
                          <div className="flex justify-between"><span>Discussion Posts</span><strong>{unitDetail.cohortResults.discussionPosts}</strong></div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* W5 · Cohorts & Ratios */}
          {activeTab === "cohorts" && (
            <div className="space-y-6">
              <h1 className="text-xl font-bold text-slate-900">Cohorts &amp; Ratios</h1>
              {ratiosLoading ? (
                <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Async Theory</p><p className="text-xl font-bold mt-1">{ratiosData?.ratios?.asyncTheory?.enrolled ?? 0} / {ratiosData?.ratios?.asyncTheory?.cap ?? 30}</p></CardContent></Card>
                    <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Live Online</p><p className="text-xl font-bold mt-1">{ratiosData?.ratios?.liveOnline?.largestSession ?? 0} / {ratiosData?.ratios?.liveOnline?.cap ?? 20}</p></CardContent></Card>
                    <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Skills Lab</p><p className="text-xl font-bold mt-1">{ratiosData?.ratios?.skillsLab?.ratio || "1:0"}</p></CardContent></Card>
                    <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Clinical</p><p className="text-xl font-bold mt-1">{ratiosData?.ratios?.clinical?.ratio || "1:0"}</p></CardContent></Card>
                  </div>
                  <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-bold">Sessions &amp; Groups ({ratiosData?.threeMonthWindow?.daysRemaining ?? 0} days left in 3-month window)</CardTitle></CardHeader>
                    <CardContent className="overflow-x-auto">
                      <table className="w-full min-w-[520px] text-xs">
                        <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">Event</th><th className="py-2">Kind</th><th className="py-2">Group Size</th><th className="py-2">Date</th></tr></thead>
                        <tbody className="divide-y">
                          {(ratiosData?.sessionsAndGroups || []).map((s: any, idx: number) => (
                            <tr key={idx}><td className="py-2 font-medium">{s.title}</td><td className="py-2">{s.kind}</td><td className="py-2">{s.groupSize}</td><td className="py-2">{s.date ? new Date(s.date).toLocaleDateString() : "—"}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          )}

          {/* W6 · Attendance & Seat-Time */}
          {activeTab === "seat-time" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900">Attendance &amp; Seat-Time</h1>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    {maskedNames ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    Mask Student Names
                    <Switch checked={maskedNames} onCheckedChange={setMaskedNames} />
                  </label>
                  <Button size="sm" variant="outline" onClick={() => handleDownloadExport("seat-time")} className="text-xs rounded-xl">
                    <Download className="w-3.5 h-3.5 mr-1" /> Export CSV
                  </Button>
                </div>
              </div>
              {seatTimeLoading ? (
                <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-bold">How Seat-Time Is Counted</CardTitle></CardHeader><CardContent className="space-y-2 text-xs text-slate-600">{(seatTimeData?.countingRules || []).map((r: string, i: number) => <p key={i}>{i + 1}. {r}</p>)}</CardContent></Card>
                  <Card className="lg:col-span-2">
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-bold">Student Log</CardTitle></CardHeader>
                    <CardContent className="overflow-x-auto">
                      <table className="w-full min-w-[540px] text-xs">
                        <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">Student</th><th className="py-2">Orientation</th><th className="py-2">Week 1</th><th className="py-2">Theory Hours</th><th className="py-2">Pace</th></tr></thead>
                        <tbody className="divide-y">
                          {(seatTimeData?.students || []).map((st: any, idx: number) => (
                            <tr key={idx} onClick={() => st.userId && setSelectedStudentId(st.userId)} className="hover:bg-slate-50 cursor-pointer">
                              <td className="py-2 font-semibold">{st.studentLabel}</td>
                              <td className="py-2">{st.orientation}</td>
                              <td className="py-2">{st.week1Attendance}</td>
                              <td className="py-2">{st.theoryHours} h</td>
                              <td className="py-2"><Badge variant="outline">{st.paceStatus}</Badge></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>
                </div>
              )}
              <Dialog open={Boolean(selectedStudentId)} onOpenChange={(o) => !o && setSelectedStudentId(null)}>
                <DialogContent className="w-[95vw] sm:max-w-lg rounded-2xl"><DialogHeader><DialogTitle>Day-by-Day Seat-Time Log</DialogTitle></DialogHeader>
                  <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
                    {(studentDailyLog?.dailyLog || []).length === 0 ? <p className="text-slate-500">No daily logs recorded.</p> : (studentDailyLog?.dailyLog || []).map((d: any) => (
                      <div key={d.date} className="flex justify-between py-1.5 border-b"><span>{d.date}</span><strong>{d.activeMinutes} min</strong></div>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}

          {/* W7 · Assessments & Integrity */}
          {activeTab === "integrity" && (
            <div className="space-y-6">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">Assessments &amp; Integrity</h1>
              {integrityLoading ? <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div> : (
                <Card><CardContent className="pt-5 overflow-x-auto">
                  <table className="w-full min-w-[620px] text-xs">
                    <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">Unit Quiz</th><th className="py-2">Pool / Drawn</th><th className="py-2">Sessions</th><th className="py-2">ID Verified</th><th className="py-2">Flags</th><th className="py-2">Cleared</th><th className="py-2">Pass Rate</th></tr></thead>
                    <tbody className="divide-y">
                      {(integrityData?.units || []).map((u: any) => (
                        <tr key={u.unitNumber}><td className="py-2.5 font-semibold">{u.unitLabel}</td><td className="py-2.5">{u.poolAndDrawn}</td><td className="py-2.5">{u.sessionsCount}</td><td className="py-2.5">{u.idVerifiedCount}</td><td className="py-2.5">{u.flagsCount}</td><td className="py-2.5">{u.clearedFlagsCount}</td><td className="py-2.5 font-semibold">{u.passRatePercent}%</td></tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent></Card>
              )}
            </div>
          )}

          {/* W8 · Skills Lab Records */}
          {activeTab === "skills" && (
            <div className="space-y-6">
              <h1 className="text-xl font-bold text-slate-900">Skills Lab Records</h1>
              {skillsLoading ? <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div> : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Skills Checked Off</p><p className="text-xl font-bold mt-1">{skillsData?.checkedOffTotal ?? 0} / {skillsData?.totalPossible ?? 0}</p></CardContent></Card>
                    <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Largest Lab Group</p><p className="text-xl font-bold mt-1">{skillsData?.largestLabGroup || "1:0"}</p></CardContent></Card>
                    <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Approved Evaluators</p><p className="text-xl font-bold mt-1">{skillsData?.approvedEvaluatorsCount ?? 0}</p></CardContent></Card>
                  </div>
                  <Card><CardContent className="pt-5 overflow-x-auto">
                    <table className="w-full min-w-[560px] text-xs">
                      <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">No.</th><th className="py-2">Skill</th><th className="py-2">Unit</th><th className="py-2">Students Passed</th><th className="py-2">Last Check-off</th></tr></thead>
                      <tbody className="divide-y">
                        {(skillsData?.skills || []).map((s: any) => (
                          <tr key={s.skillNumber}><td className="py-2">#{s.skillNumber}</td><td className="py-2 font-semibold">{s.name}</td><td className="py-2">{s.taughtInUnit || "—"}</td><td className="py-2">{s.studentsPassed} / {s.totalStudents}</td><td className="py-2">{s.lastCheckoffDate ? new Date(s.lastCheckoffDate).toLocaleDateString() : "—"}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent></Card>
                </>
              )}
            </div>
          )}

          {/* W9 · Clinical Records */}
          {activeTab === "clinical" && (
            <div className="space-y-6">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">Clinical Records</h1>
              {clinicalLoading ? <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div> : (
                <Card><CardContent className="pt-5 overflow-x-auto">
                  <table className="w-full min-w-[540px] text-xs">
                    <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">Date</th><th className="py-2">Facility</th><th className="py-2">Group</th><th className="py-2">Students</th><th className="py-2">Signed Hours</th></tr></thead>
                    <tbody className="divide-y">
                      {(clinicalData || []).map((c: any) => (
                        <tr key={c.id}><td className="py-2">{new Date(c.shiftDate).toLocaleDateString()}</td><td className="py-2 font-semibold">{c.facilityName}</td><td className="py-2">{c.groupName || "—"}</td><td className="py-2">{c.studentRoster?.length ?? 0}</td><td className="py-2">{c.studentRoster?.reduce((s: number, r: any) => s + (r.hoursCompleted || 0), 0) ?? 0} h</td></tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent></Card>
              )}
            </div>
          )}

          {/* W10 · Faculty Credentials */}
          {activeTab === "faculty" && (
            <div className="space-y-6">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">Faculty Credentials</h1>
              {facultyLoading ? <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div> : (
                <Card><CardContent className="pt-5 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-xs">
                    <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">Instructor</th><th className="py-2">WA License</th><th className="py-2">Expires</th><th className="py-2">LTC Exp</th><th className="py-2">Verified</th></tr></thead>
                    <tbody className="divide-y">
                      {(facultyData || []).map((f: any) => (
                        <tr key={f.id}><td className="py-2 font-semibold">{f.instructorUserId}</td><td className="py-2">{f.rnLicenseNumber}</td><td className="py-2">{new Date(f.rnLicenseExpiration).toLocaleDateString()}</td><td className="py-2">{f.yearsLongTermCareExp} yrs</td><td className="py-2"><Badge variant="outline" className={f.isVerified ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}>{f.isVerified ? "Verified" : "Pending"}</Badge></td></tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent></Card>
              )}
            </div>
          )}

          {/* W11 · Clinical Facilities */}
          {activeTab === "facilities" && (
            <div className="space-y-6">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">Clinical Facilities</h1>
              {facilitiesLoading ? <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div> : (
                <Card><CardContent className="pt-5 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-xs">
                    <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">Facility</th><th className="py-2">Unit Type</th><th className="py-2">Agreement</th><th className="py-2">Max Ratio</th><th className="py-2">Status</th></tr></thead>
                    <tbody className="divide-y">
                      {(facilitiesData || []).map((f: any) => (
                        <tr key={f.id}><td className="py-2 font-semibold">{f.name}</td><td className="py-2">{f.unitType}</td><td className="py-2">{f.agreementSigned && Boolean(f.agreementUrl) ? "Signed" : "Pending"}</td><td className="py-2">{f.maxRatio || 10}:1</td><td className="py-2"><Badge variant="outline">{f.status}</Badge></td></tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent></Card>
              )}
            </div>
          )}

          {/* W12 · Requirements Crosswalk (64 items) */}
          {activeTab === "crosswalk" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900">Requirements Crosswalk — 64 items</h1>
                  <p className="text-xs text-slate-500">64 WABON WAC 246-841A requirements mapped to live LMS evidence</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(["ALL", "MET", "OPEN"] as const).map((tab) => (
                    <Button
                      key={tab}
                      size="sm"
                      variant={crosswalkFilter === tab ? "default" : "outline"}
                      onClick={() => setCrosswalkFilter(tab)}
                      className="text-xs rounded-xl h-8"
                    >
                      {tab === "ALL" ? `All ${crosswalkData?.totalItems ?? 64}` : tab === "MET" ? `Met ${crosswalkData?.metCount ?? 0}` : `Open ${crosswalkData?.openCount ?? 0}`}
                    </Button>
                  ))}
                </div>
              </div>
              {crosswalkLoading ? <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div> : (
                <Card><CardContent className="pt-5 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-xs">
                    <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">#</th><th className="py-2">Requirement</th><th className="py-2">Where It Is Met</th><th className="py-2">Evidence</th><th className="py-2">Status</th></tr></thead>
                    <tbody className="divide-y">
                      {(crosswalkData?.items || [])
                        .filter((i: any) => crosswalkFilter === "ALL" || i.status === crosswalkFilter)
                        .map((i: any) => (
                          <tr key={i.id}>
                            <td className="py-2 font-semibold">{i.id}</td>
                            <td className="py-2 font-medium text-slate-900">{i.requirement}</td>
                            <td className="py-2 text-slate-600">{i.whereMet}</td>
                            <td className="py-2 text-slate-600">{i.evidence}</td>
                            <td className="py-2"><Badge variant="outline" className={i.status === "MET" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}>{i.status === "MET" ? "Met" : "Open"}</Badge></td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </CardContent></Card>
              )}
            </div>
          )}

          {/* Evidence Locker */}
          {activeTab === "evidence-locker" && (
            <div className="space-y-6">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">Evidence Locker</h1>
              <Card><CardContent className="pt-5 overflow-x-auto">
                <table className="w-full min-w-[440px] text-xs">
                  <thead><tr className="border-b text-left text-[11px] uppercase text-slate-500"><th className="py-2">Export</th><th className="py-2">Format</th><th className="py-2 text-right">Download</th></tr></thead>
                  <tbody className="divide-y">
                    {[
                      { type: "dossier", label: "Full program dossier", format: "JSON" },
                      { type: "seat-time", label: "Cohort seat-time log", format: "CSV" },
                      { type: "integrity", label: "Integrity log (all quizzes)", format: "CSV" },
                      { type: "skills", label: "Skills check-off records", format: "JSON" },
                      { type: "clinical", label: "Clinical sign-off sheets", format: "JSON" },
                    ].map((exp) => (
                      <tr key={exp.type}>
                        <td className="py-3 font-semibold text-slate-900">{exp.label}</td>
                        <td className="py-3">{exp.format}</td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <Button size="sm" variant="outline" disabled={exportingType === exp.type} onClick={() => handleDownloadExport(exp.type)} className="h-7 text-xs rounded-lg">
                            <Download className="w-3.5 h-3.5 mr-1" /> {exportingType === exp.type ? "Generating..." : "Download"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td className="py-3 font-semibold text-slate-900">Consolidated WABON Submission Packet</td>
                      <td className="py-3">HTML / Print PDF</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <Button size="sm" disabled={exportingType === "packet"} onClick={handleDownloadSubmissionPacket} className="h-7 text-xs rounded-lg bg-[#0F2A4A] text-white">
                          <Download className="w-3.5 h-3.5 mr-1" /> {exportingType === "packet" ? "Building..." : "Download Packet"}
                        </Button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </CardContent></Card>
            </div>
          )}

          {/* Requests & Findings */}
          {activeTab === "requests" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900">Requests &amp; Findings</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-44 sm:w-56">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={reqSearch}
                      onChange={(e) => setReqSearch(e.target.value)}
                      placeholder="Filter requests..."
                      className="h-8 pl-8 text-xs rounded-xl bg-white"
                    />
                  </div>
                  <select
                    value={reqStatusFilter}
                    onChange={(e) => setReqStatusFilter(e.target.value)}
                    className="h-8 px-2.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-700"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="OPEN">OPEN</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </select>
                  <Button size="sm" onClick={() => setNewReqOpen(true)} className="bg-[#0F2A4A] text-white text-xs rounded-xl shrink-0">
                    <Plus className="w-3.5 h-3.5 mr-1" /> New Request
                  </Button>
                </div>
              </div>
              {requestsLoading ? <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div> : requestsData.length === 0 ? (
                <Card><CardContent className="py-10 text-center text-xs text-slate-500">No reviewer requests or findings yet.</CardContent></Card>
              ) : (
                <div className="space-y-4">
                  {requestsData.map((req: any) => (
                    <Card key={req.id}>
                      <CardContent className="p-4 sm:p-5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                            {req.description && <p className="text-xs text-slate-600 mt-1">{req.description}</p>}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Badge variant="outline">{req.status}</Badge>
                            {req.status !== "RESOLVED" && (
                              <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => updateReqStatus.mutate({ id: req.id, status: "RESOLVED" })}>
                                Mark Resolved
                              </Button>
                            )}
                            {confirmDeleteReqId === req.id ? (
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-7 px-2 text-[11px]"
                                disabled={deleteReq.isPending}
                                onClick={() =>
                                  deleteReq.mutate(req.id, {
                                    onSuccess: () => setConfirmDeleteReqId(null),
                                  })
                                }
                              >
                                Confirm
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => setConfirmDeleteReqId(req.id)}
                                title="Delete request"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                        {(req.replies || []).length > 0 && (
                          <div className="pl-4 border-l-2 border-slate-200 space-y-2">
                            {req.replies.map((rep: any) => (
                              <div key={rep.id} className="text-xs bg-slate-50 rounded-lg p-2.5 break-words">
                                <span className="font-semibold text-slate-800">{rep.authorRole}:</span> {rep.body}
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                          <Input
                            value={replyTextByReq[req.id] || ""}
                            onChange={(e) => setReplyTextByReq((p) => ({ ...p, [req.id]: e.target.value }))}
                            placeholder="Write a reply..."
                            className="h-8 text-xs flex-1 min-w-0"
                          />
                          <Button
                            size="sm"
                            className="h-8 text-xs shrink-0"
                            disabled={!replyTextByReq[req.id]?.trim() || replyReq.isPending}
                            onClick={() => {
                              const body = replyTextByReq[req.id]?.trim();
                              if (!body) return;
                              replyReq.mutate({ id: req.id, body }, {
                                onSuccess: () => setReplyTextByReq((p) => ({ ...p, [req.id]: "" })),
                              });
                            }}
                          >
                            <Send className="w-3.5 h-3.5 mr-1" /> Reply
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
              <Dialog open={newReqOpen} onOpenChange={setNewReqOpen}>
                <DialogContent className="w-[95vw] sm:max-w-lg rounded-2xl"><DialogHeader><DialogTitle>New Reviewer Request / Finding</DialogTitle></DialogHeader>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!reqForm.title.trim()) return;
                      createReq.mutate({ ...reqForm, cohortId: activeCohortId }, {
                        onSuccess: () => {
                          setNewReqOpen(false);
                          setReqForm({ title: "", description: "", category: "GENERAL" });
                        },
                      });
                    }}
                    className="space-y-3 pt-2"
                  >
                    <Input value={reqForm.title} onChange={(e) => setReqForm((p) => ({ ...p, title: e.target.value }))} placeholder="Request title *" required />
                    <Textarea value={reqForm.description} onChange={(e) => setReqForm((p) => ({ ...p, description: e.target.value }))} placeholder="Details or question for the program..." />
                    <Button type="submit" disabled={createReq.isPending} className="w-full">Submit Request</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

