import React, { useState } from "react";
import InstructorLayout from "@/features/instructor/components/InstructorLayout";
import StudentLayout from "@/features/student/components/StudentLayout";
import {
  LifeBuoy,
  Plus,
  Clock,
  CheckCircle2,
  Laptop,
  ShieldCheck,
  Server,
  GraduationCap,
  Send,
  Loader2,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  useMySupportTickets,
  useAllSupportTickets,
  useCreateSupportTicketMutation,
  useUpdateSupportTicketMutation,
  useSystemRequirements,
} from "@/features/rubric/hooks/useSupportDesk";
import { usePortalMode } from "@/features/auth/hooks/useAuth";
import type {
  SupportTicket,
  SupportCategory,
  SupportStatus,
  SupportPriority,
  CreateSupportTicketDto,
} from "@/features/rubric/types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const SupportDeskPage: React.FC = () => {
  const { isInstructorView, canManageStaffActions } = usePortalMode();
  const isInstructorOrAuditor = isInstructorView;

  // Data queries
  const {
    data: myTickets,
    isLoading: isMyTicketsLoading,
  } = useMySupportTickets(!isInstructorView);

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const {
    data: allTicketsData,
    isLoading: isAllTicketsLoading,
  } = useAllSupportTickets(
    {
      status: statusFilter === "ALL" ? undefined : statusFilter,
      category: categoryFilter === "ALL" ? undefined : categoryFilter,
    },
    isInstructorView
  );

  const { data: systemRequirements } = useSystemRequirements();

  // Create ticket dialog
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [category, setCategory] = useState<SupportCategory>("GENERAL");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<SupportPriority>("MEDIUM");
  const [attachmentUrl, setAttachmentUrl] = useState("");

  const createTicketMutation = useCreateSupportTicketMutation();

  // Instructor resolve dialog
  const [selectedTicketForResolution, setSelectedTicketForResolution] =
    useState<SupportTicket | null>(null);
  const [newStatus, setNewStatus] = useState<SupportStatus>("RESOLVED");
  const [resolutionText, setResolutionText] = useState("");

  const updateTicketMutation = useUpdateSupportTicketMutation();

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      toast.error("Please fill in subject and description.");
      return;
    }

    // Auto-capture browser diagnostics
    const diagnostics = {
      browser: navigator.userAgent,
      os: navigator.platform,
      screenResolution: `${window.screen.width}x${window.screen.height}`,
      cookiesEnabled: navigator.cookieEnabled,
      webRtcSupported: Boolean(
        navigator.mediaDevices && navigator.mediaDevices.getUserMedia
      ),
    };

    const dto: CreateSupportTicketDto = {
      category,
      subject: subject.trim(),
      description: description.trim(),
      priority,
      attachmentUrl: attachmentUrl.trim() || undefined,
      clientDiagnostics: diagnostics,
    };

    try {
      await createTicketMutation.mutateAsync(dto);
      setIsCreateOpen(false);
      setSubject("");
      setDescription("");
      setAttachmentUrl("");
    } catch {
      // Handled by toast
    }
  };

  const handleOpenResolve = (ticket: SupportTicket) => {
    setSelectedTicketForResolution(ticket);
    setNewStatus(ticket.status === "RESOLVED" ? "RESOLVED" : "IN_PROGRESS");
    setResolutionText(ticket.resolution || "");
  };

  const handleUpdateTicket = async () => {
    if (!selectedTicketForResolution) return;

    try {
      await updateTicketMutation.mutateAsync({
        ticketId: selectedTicketForResolution.id,
        dto: {
          status: newStatus,
          resolution: resolutionText.trim() || undefined,
        },
      });
      setSelectedTicketForResolution(null);
    } catch {
      // Handled by toast
    }
  };

  const rawTickets = isInstructorOrAuditor
    ? allTicketsData?.tickets || []
    : myTickets || [];

  const tickets = Array.isArray(rawTickets) ? rawTickets : [];

  const content = (
    <div className="min-h-screen bg-[#F2F5FB] py-6 sm:py-8">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

        {/* ── Header Row (V1 Page 35 Design) ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-[#0284C7] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <LifeBuoy className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#0F1B34] tracking-tight">
                Academic &amp; Technical Support Desk
              </h1>
              <p className="text-xs sm:text-sm text-[#5A6B8C] mt-0.5 font-normal">
                Academic advising, platform troubleshooting, and technical assistance.
              </p>
            </div>
          </div>

          <Button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="h-10 px-4 sm:px-5 rounded-xl text-xs font-semibold text-white bg-[#FF9147] hover:bg-[#F25C05] shadow-xs cursor-pointer flex items-center gap-1.5 transition-all w-full sm:w-auto justify-center"
          >
            <Plus className="w-4 h-4 mr-0.5" /> Submit Support Request
          </Button>
        </div>

        {/* ── SLA & System Requirements 3 Colored Cards (Page 35 Gradient Styling + User Content) ── */}
        {systemRequirements && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Card 1: Service Level Commitment (Sky Blue Gradient) */}
              <div className="rounded-2xl bg-gradient-to-br from-[#0284C7] to-[#38BDF8] text-white p-5 sm:p-6 shadow-xs flex flex-col justify-between min-h-[160px]">
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-white/80 block tracking-wider">
                      Service Level Commitment
                    </span>
                    <p className="text-sm font-heading font-bold text-white mt-0.5 leading-snug">
                      {systemRequirements.helpdeskSla
                        ? `Urgent: ${systemRequirements.helpdeskSla.urgentPriorityHours}h | High: ${systemRequirements.helpdeskSla.highPriorityHours}h | Standard: ${systemRequirements.helpdeskSla.mediumPriorityHours}h`
                        : "Support Queue Active"}
                    </p>
                    <p className="text-xs text-white/90 leading-relaxed mt-1">
                      {systemRequirements.helpdeskSla?.supportHoursDescription ||
                        "Tracked in support queue"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 2: System & Browser Compatibility (Violet Gradient) */}
              <div className="rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#A855F7] text-white p-5 sm:p-6 shadow-xs flex flex-col justify-between min-h-[160px]">
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Laptop className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-white/80 block tracking-wider">
                      System &amp; Browser Compatibility
                    </span>
                    <p className="text-sm font-heading font-bold text-white mt-0.5 leading-snug truncate" title={
                      Array.isArray(systemRequirements.supportedBrowsers)
                        ? systemRequirements.supportedBrowsers
                            .map((b: any) => (typeof b === "string" ? b : `${b.name} ${b.minVersion}+`))
                            .join(", ")
                        : "Modern Web Browsers"
                    }>
                      {Array.isArray(systemRequirements.supportedBrowsers)
                        ? systemRequirements.supportedBrowsers
                            .map((b: any) =>
                              typeof b === "string"
                                ? b
                                : `${b.name} ${b.minVersion}+`
                            )
                            .join(", ")
                        : "Modern Web Browsers"}
                    </p>
                    <p className="text-xs text-white/90 leading-relaxed mt-1">
                      {systemRequirements.hardwareRequirements
                        ? `Min ${Math.round((systemRequirements.hardwareRequirements.minimumRamMb || 4096) / 1024)}GB RAM · ${systemRequirements.hardwareRequirements.minimumDisplayResolution || "1280x720"} · ${
                            systemRequirements.hardwareRequirements.webcamRequiredForExams
                              ? "Webcam Required for Exams"
                              : "Standard Display"
                          }`
                        : "Audio / video support verified via diagnostics"}
                    </p>
                    {Array.isArray(systemRequirements.supportedOperatingSystems) && (
                      <p className="text-[11px] text-white/80 mt-1">
                        OS: {systemRequirements.supportedOperatingSystems.join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 3: Network & Security Diagnostics (Emerald Gradient) */}
              <div className="rounded-2xl bg-gradient-to-br from-[#059669] to-[#10B981] text-white p-5 sm:p-6 shadow-xs flex flex-col justify-between min-h-[160px]">
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-white/80 block tracking-wider">
                      Network &amp; Security Diagnostics
                    </span>
                    <p className="text-sm font-heading font-bold text-white mt-0.5 leading-snug">
                      {systemRequirements.networkRequirements
                        ? `Min ${systemRequirements.networkRequirements.minimumBandwidthMbps} Mbps (${systemRequirements.networkRequirements.recommendedBandwidthMbps} Mbps rec.)`
                        : "Automated client telemetry"}
                    </p>
                    <p className="text-xs text-white/90 leading-relaxed mt-1">
                      {systemRequirements.browserSettingsRequired
                        ? "Cookies, JavaScript, LocalStorage & WebRTC Camera enabled"
                        : "Browser, resolution & WebRTC check attached to tickets"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Three Help Topic Info Panels ── */}
            <div className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1E7F2] shadow-xs text-xs grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-violet-50 text-[#7C3AED] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-[#0F1B34] text-xs">
                    Privacy &amp; Data Security
                  </span>
                </div>
                <p className="text-slate-600 leading-relaxed text-[11px]">
                  Role-scoped access controls, encrypted HTTPS transport, and protected academic/clinical records.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-emerald-50 text-[#10B981] flex items-center justify-center shrink-0">
                    <Server className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-[#0F1B34] text-xs">
                    Reliability &amp; Data Backup
                  </span>
                </div>
                <p className="text-slate-600 leading-relaxed text-[11px]">
                  Seat-time telemetry, submissions, checkoffs, and clinical hours are atomically persisted in managed relational storage with automated backups.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-amber-50 text-[#EA8A00] flex items-center justify-center shrink-0">
                    <GraduationCap className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-[#0F1B34] text-xs">
                    LMS Training &amp; Tech Assistance
                  </span>
                </div>
                <p className="text-slate-600 leading-relaxed text-[11px]">
                  Platform onboarding completed during orientation; technical tickets include live browser/WebRTC diagnostics for troubleshooting.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── Instructor Filters ── */}
        {isInstructorOrAuditor && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-[#E1E7F2] shadow-xs">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-44 bg-white border-[#E1E7F2] text-xs font-semibold h-9 rounded-xl shadow-2xs">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="OPEN">Open</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="RESOLVED">Resolved</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                </SelectContent>
              </Select>

              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-48 bg-white border-[#E1E7F2] text-xs font-semibold h-9 rounded-xl shadow-2xs">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Categories</SelectItem>
                  <SelectItem value="LOGIN_AUTH">Login &amp; Auth</SelectItem>
                  <SelectItem value="VIDEO_CONTENT_PLAYER">Video Player</SelectItem>
                  <SelectItem value="QUIZ_EXAM_ERROR">Quiz / Exam Error</SelectItem>
                  <SelectItem value="DISCUSSION_SUBMISSION">Discussion Post</SelectItem>
                  <SelectItem value="BROWSER_COMPATIBILITY">Browser Compatibility</SelectItem>
                  <SelectItem value="GENERAL">General Inquiries</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <span className="text-xs font-medium text-slate-500">
              Total Tickets: <strong className="text-[#0F1B34]">{tickets.length}</strong>
            </span>
          </div>
        )}

        {/* ── Tickets List ── */}
        <div className="space-y-4">
          <h2 className="text-base font-heading font-bold text-[#0F1B34] tracking-tight">
            {isInstructorOrAuditor ? "Student Support Ticket Queue" : "Your Submitted Support Requests"}
          </h2>

          {(isInstructorOrAuditor ? isAllTicketsLoading : isMyTicketsLoading) ? (
            <div className="p-16 text-center text-slate-400 bg-white border border-[#E1E7F2] rounded-2xl shadow-xs">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
              <p className="text-xs font-medium">Loading support tickets...</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-16 text-center bg-white border border-[#E1E7F2] rounded-2xl space-y-2 shadow-xs">
              <HelpCircle className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No Support Tickets Found</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                If you experience any technical issues with video lectures, seat-time tracking, or quiz submissions, submit a request above.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {tickets.map((ticket) => {
                const isOpen = ticket.status === "OPEN";
                const isResolved =
                  ticket.status === "RESOLVED" || ticket.status === "CLOSED";

                return (
                  <div
                    key={ticket.id}
                    className="rounded-2xl border border-[#E1E7F2] bg-white p-5 shadow-xs space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-slate-500">
                          #{ticket.id}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] font-bold px-2 py-0.5",
                            isOpen
                              ? "bg-rose-50 text-rose-700 border-rose-300"
                              : isResolved
                              ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                              : "bg-blue-50 text-blue-700 border-blue-300"
                          )}
                        >
                          {ticket.status}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] text-slate-600 bg-slate-50 border-slate-200">
                          {ticket.category.replace(/_/g, " ")}
                        </Badge>
                        <Badge
                          className={cn(
                            "text-[9px] font-bold border-0",
                            ticket.priority === "URGENT"
                              ? "bg-rose-600 text-white"
                              : ticket.priority === "HIGH"
                              ? "bg-amber-600 text-white"
                              : "bg-slate-200 text-slate-700"
                          )}
                        >
                          {ticket.priority} PRIORITY
                        </Badge>
                      </div>

                      <span className="text-[11px] text-slate-400 font-medium">
                        Submitted {new Date(ticket.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-[#0F1B34]">
                        {ticket.subject}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 whitespace-pre-line leading-relaxed">
                        {ticket.description}
                      </p>
                    </div>

                    {/* Resolution Feedback */}
                    {ticket.resolution && (
                      <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                        <span className="font-bold text-[10px] uppercase text-emerald-700 block tracking-wider">
                          Support Staff Resolution Response:
                        </span>
                        <p className="text-xs text-slate-700 leading-relaxed">{ticket.resolution}</p>
                      </div>
                    )}

                    {/* Instructor Action */}
                    {canManageStaffActions && (
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                        <Button
                          size="sm"
                          onClick={() => handleOpenResolve(ticket)}
                          className="h-8 text-xs font-bold bg-[#0F1B34] hover:bg-slate-800 text-white rounded-xl shadow-2xs"
                        >
                          Update Status / Respond
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Submit Support Ticket Dialog ── */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="max-w-lg p-6 rounded-2xl">
            <DialogTitle className="text-base font-heading font-bold text-[#0F1B34] flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-[#FF9147]" />
              Submit Support Request
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Submit a request to AlikoHub Academy academic advisors or technical support.
            </DialogDescription>

            <form onSubmit={handleCreateTicket} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Issue Category
                  </label>
                  <Select
                    value={category}
                    onValueChange={(val) => setCategory(val as SupportCategory)}
                  >
                    <SelectTrigger className="bg-white border-[#E1E7F2] text-xs font-semibold h-9 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GENERAL">General Inquiries</SelectItem>
                      <SelectItem value="LOGIN_AUTH">Login &amp; Authentication</SelectItem>
                      <SelectItem value="VIDEO_CONTENT_PLAYER">Video Playback / Seat-Time</SelectItem>
                      <SelectItem value="QUIZ_EXAM_ERROR">Quiz / Exam Submission</SelectItem>
                      <SelectItem value="DISCUSSION_SUBMISSION">Discussion Forum</SelectItem>
                      <SelectItem value="BROWSER_COMPATIBILITY">Browser / Camera Issues</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Priority
                  </label>
                  <Select
                    value={priority}
                    onValueChange={(val) => setPriority(val as SupportPriority)}
                  >
                    <SelectTrigger className="bg-white border-[#E1E7F2] text-xs font-semibold h-9 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LOW">Low</SelectItem>
                      <SelectItem value="MEDIUM">Medium (Standard)</SelectItem>
                      <SelectItem value="HIGH">High</SelectItem>
                      <SelectItem value="URGENT">Urgent (Exam Blocker)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Subject
                </label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Video lecture not recording seat-time heartbeats"
                  className="h-9 text-xs rounded-xl border-[#E1E7F2]"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Description of the Issue
                </label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happened, any error messages, and what steps you took..."
                  rows={4}
                  className="text-xs rounded-xl border-[#E1E7F2]"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Screenshot / Attachment URL (Optional)
                </label>
                <Input
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://storage.example.com/screenshot.png"
                  className="h-9 text-xs rounded-xl border-[#E1E7F2]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsCreateOpen(false)}
                  className="h-9 text-xs rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={createTicketMutation.isPending}
                  className="h-9 text-xs font-bold bg-[#FF9147] hover:bg-[#F25C05] text-white rounded-xl shadow-xs"
                >
                  {createTicketMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-1.5" />
                  )}
                  Submit Ticket
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* ── Instructor Resolve Ticket Dialog ── */}
        <Dialog
          open={Boolean(selectedTicketForResolution)}
          onOpenChange={(open) => {
            if (!open) setSelectedTicketForResolution(null);
          }}
        >
          <DialogContent className="max-w-md p-6 rounded-2xl">
            <DialogTitle className="text-base font-heading font-bold text-[#0F1B34]">
              Update Ticket #{selectedTicketForResolution?.id}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {selectedTicketForResolution?.subject}
            </DialogDescription>

            <div className="space-y-4 pt-2">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Status
                </label>
                <Select
                  value={newStatus}
                  onValueChange={(val) => setNewStatus(val as SupportStatus)}
                >
                  <SelectTrigger className="bg-white border-[#E1E7F2] text-xs font-semibold h-9 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OPEN">Open</SelectItem>
                    <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                    <SelectItem value="RESOLVED">Resolved</SelectItem>
                    <SelectItem value="CLOSED">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Resolution Instructions &amp; Response
                </label>
                <Textarea
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                  placeholder="Explain the solution, steps taken to resolve the error, or advice to the student..."
                  rows={4}
                  className="text-xs rounded-xl border-[#E1E7F2]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedTicketForResolution(null)}
                  className="h-9 text-xs rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={updateTicketMutation.isPending}
                  onClick={handleUpdateTicket}
                  className="h-9 text-xs font-bold bg-[#FF9147] hover:bg-[#F25C05] text-white rounded-xl shadow-xs"
                >
                  {updateTicketMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  )}
                  Save Resolution
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

      </div>
    </div>
  );

  if (isInstructorOrAuditor) {
    return <InstructorLayout>{content}</InstructorLayout>;
  }
  return <StudentLayout>{content}</StudentLayout>;
};

export default SupportDeskPage;
