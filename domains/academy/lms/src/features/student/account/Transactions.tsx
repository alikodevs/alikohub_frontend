import React, { useMemo, useState } from "react";
import {
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  BookOpen,
  Stethoscope,
  Laptop,
  HeartPulse,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import StudentLayout from "@/features/student/components/StudentLayout";
import { useMyTransactions } from "@/hooks/useAcademy";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

// ── Helpers ──────────────────────────────────────────────────────────────────
type TxStatus = "PENDING" | "COMPLETED" | "FAILED";

const formatCurrency = (amount: number, currency: string = "ETB") => {
  const curr = currency?.toUpperCase() || "ETB";
  if (curr === "ETB") {
    return `ETB ${Number(amount || 0).toFixed(2)}`;
  }
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: curr,
    }).format(amount);
  } catch {
    return `${curr} ${Number(amount || 0).toFixed(2)}`;
  }
};

const formatDate = (iso: string) => {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return iso;
  }
};

// Course discipline thumbnail icon helper
const getDisciplineIcon = (title: string = "") => {
  const lower = title.toLowerCase();
  if (lower.includes("nurs") || lower.includes("cna") || lower.includes("patient")) {
    return {
      icon: Stethoscope,
      bg: "bg-[#FFE4E6] text-[#E11D48]", // Rose
    };
  }
  if (lower.includes("cad") || lower.includes("civil") || lower.includes("python") || lower.includes("tech")) {
    return {
      icon: Laptop,
      bg: "bg-[#E0F2FE] text-[#0284C7]", // Sky
    };
  }
  if (lower.includes("nutrit") || lower.includes("health")) {
    return {
      icon: HeartPulse,
      bg: "bg-[#DCFCE7] text-[#16A34A]", // Emerald
    };
  }
  return {
    icon: BookOpen,
    bg: "bg-[#F3E8FF] text-[#7C3AED]", // Violet
  };
};

const getCleanTitle = (tx: any) => {
  if (tx.course?.title) return tx.course.title;
  if (tx.courseTitle) return tx.courseTitle;
  if (tx.purpose) {
    const cleaned = tx.purpose.replace(/_/g, " ").toLowerCase();
    return cleaned.replace(/\b\w/g, (c: string) => c.toUpperCase());
  }
  return `Course Purchase #${tx.id}`;
};

// ── Component ─────────────────────────────────────────────────────────────────
const TransactionsPage = () => {
  const { data: transactions, isLoading, isError, refetch } = useMyTransactions();
  const [timeFilter, setTimeFilter] = useState<string>("ALL");

  // Filter out free enrollments (amount === 0)
  const paidTransactions = useMemo(() => {
    if (!Array.isArray(transactions)) return [];
    return transactions.filter((t: any) => Number(t.amount) > 0);
  }, [transactions]);

  // Time-filtered transactions
  const filteredTransactions = useMemo(() => {
    if (timeFilter === "ALL") return paidTransactions;
    const now = new Date();
    const daysLimit = timeFilter === "30" ? 30 : timeFilter === "90" ? 90 : 365;
    const cutoff = new Date(now.getTime() - daysLimit * 24 * 60 * 60 * 1000);

    return paidTransactions.filter((t: any) => new Date(t.createdAt) >= cutoff);
  }, [paidTransactions, timeFilter]);

  // Aggregate stats (Dynamic source of truth)
  const completed = useMemo(
    () => paidTransactions.filter((t: any) => t.status === "COMPLETED").length,
    [paidTransactions]
  );
  const pending = useMemo(
    () => paidTransactions.filter((t: any) => t.status === "PENDING").length,
    [paidTransactions]
  );
  const failed = useMemo(
    () => paidTransactions.filter((t: any) => t.status === "FAILED").length,
    [paidTransactions]
  );

  const totalSpent = useMemo(
    () =>
      paidTransactions
        .filter((t: any) => t.status === "COMPLETED")
        .reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0),
    [paidTransactions]
  );

  const pendingTotal = useMemo(
    () =>
      paidTransactions
        .filter((t: any) => t.status === "PENDING")
        .reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0),
    [paidTransactions]
  );

  const primaryCurrency = useMemo(() => {
    const found = paidTransactions.find((t: any) => t.currency);
    return found?.currency || "ETB";
  }, [paidTransactions]);

  const handleDownloadReceipts = () => {
    if (!paidTransactions.length) {
      toast.info("No transaction history available to export.");
      return;
    }
    const headers = ["ID", "Course / Purpose", "Reference", "Provider", "Amount", "Currency", "Status", "Date"];
    const rows: (string | number)[][] = paidTransactions.map((tx: any) => [
      tx.id,
      `"${getCleanTitle(tx).replace(/"/g, '""')}"`,
      tx.reference || `CHP-${tx.id}`,
      tx.provider || "Chapa",
      tx.amount,
      tx.currency || primaryCurrency,
      tx.status,
      `"${formatDate(tx.createdAt)}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Aliko-Transactions-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Transaction summary exported successfully.");
  };

  return (
    <StudentLayout>
      <div className="min-h-screen bg-[#F2F5FB] py-6 sm:py-8">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

          {/* ── Top Header Bar (V1 Page 39 Design) ── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {/* Green Icon Box */}
              <div className="w-10 h-10 rounded-2xl bg-[#059669] text-white flex items-center justify-center shrink-0 shadow-2xs">
                <CreditCard className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#0F1B34] tracking-tight">
                  Transactions
                </h1>
                <p className="text-xs sm:text-sm text-[#5A6B8C] mt-0.5 font-normal">
                  All payments you&apos;ve made on Aliko Academy
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
              {/* Time Range Filter */}
              <Select value={timeFilter} onValueChange={setTimeFilter}>
                <SelectTrigger className="w-36 bg-white border-[#E1E7F1] text-xs font-semibold h-10 rounded-xl shadow-2xs text-[#0F1B34]">
                  <SelectValue placeholder="All time" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All time</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                  <SelectItem value="365">This year</SelectItem>
                </SelectContent>
              </Select>

              {/* Download Receipts Button */}
              <Button
                type="button"
                variant="outline"
                onClick={handleDownloadReceipts}
                className="h-10 px-3.5 sm:px-4 rounded-xl text-xs font-semibold text-[#0F1B34] bg-white border-[#E1E7F1] hover:bg-slate-50 shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#5A6B8C]" />
                Download receipts
              </Button>
            </div>
          </div>

          {/* ── Four Vivid Gradient KPI Cards (V1 Page 39) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Card 1: Total Paid (Emerald Gradient) */}
            <div className="rounded-2xl bg-gradient-to-br from-[#059669] to-[#10B981] text-white p-5 shadow-xs flex flex-col justify-between min-h-[135px]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs font-semibold text-white/90">
                  Total paid
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-heading font-bold text-white tracking-tight">
                  {formatCurrency(totalSpent, primaryCurrency)}
                </div>
                <p className="text-xs text-white/80 mt-0.5">
                  {completed > 0
                    ? `${completed} completed payment${completed > 1 ? "s" : ""}`
                    : "No completed payments yet"}
                </p>
              </div>
            </div>

            {/* Card 2: Pending (Amber Gradient) */}
            <div className="rounded-2xl bg-gradient-to-br from-[#EA8A00] to-[#FBBF24] text-white p-5 shadow-xs flex flex-col justify-between min-h-[135px]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs font-semibold text-white/90">
                  Pending
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-heading font-bold text-white tracking-tight">
                  {formatCurrency(pendingTotal, primaryCurrency)}
                </div>
                <p className="text-xs text-white/80 mt-0.5">
                  {pending > 0
                    ? `${pending} payment${pending > 1 ? "s" : ""} awaiting Chapa`
                    : "No pending payments"}
                </p>
              </div>
            </div>

            {/* Card 3: Failed (Rose Gradient) */}
            <div className="rounded-2xl bg-gradient-to-br from-[#E11D48] to-[#FB7185] text-white p-5 shadow-xs flex flex-col justify-between min-h-[135px]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <XCircle className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs font-semibold text-white/90">
                  Failed
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-heading font-bold text-white tracking-tight">
                  {failed}
                </div>
                <p className="text-xs text-white/80 mt-0.5">
                  {failed > 0
                    ? `${failed} failed payment${failed > 1 ? "s" : ""}`
                    : "No failed payments"}
                </p>
              </div>
            </div>

            {/* Card 4: Courses Purchased (Sky Blue Gradient) */}
            <div className="rounded-2xl bg-gradient-to-br from-[#0284C7] to-[#38BDF8] text-white p-5 shadow-xs flex flex-col justify-between min-h-[135px]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs font-semibold text-white/90">
                  Courses purchased
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-heading font-bold text-white tracking-tight">
                  {completed}
                </div>
                <p className="text-xs text-white/80 mt-0.5">
                  Access granted on payment
                </p>
              </div>
            </div>
          </div>

          {/* ── Transactions Table (Page 39 Layout) ── */}
          <div className="bg-white rounded-2xl border border-[#E1E7F2] shadow-xs overflow-hidden">
            <Table>
              <TableHeader className="bg-slate-50/80">
                <TableRow className="border-b border-slate-200/60">
                  <TableHead className="py-3.5 pl-6 font-bold text-slate-500 text-xs uppercase tracking-wider">
                    Course
                  </TableHead>
                  <TableHead className="py-3.5 font-bold text-slate-500 text-xs uppercase tracking-wider">
                    Reference
                  </TableHead>
                  <TableHead className="py-3.5 font-bold text-slate-500 text-xs uppercase tracking-wider">
                    Method
                  </TableHead>
                  <TableHead className="py-3.5 font-bold text-slate-500 text-xs uppercase tracking-wider">
                    Date
                  </TableHead>
                  <TableHead className="py-3.5 font-bold text-slate-500 text-xs uppercase tracking-wider">
                    Amount
                  </TableHead>
                  <TableHead className="py-3.5 pr-6 text-right font-bold text-slate-500 text-xs uppercase tracking-wider">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i} className="animate-pulse">
                      <TableCell colSpan={6} className="py-5 px-6">
                        <div className="h-5 bg-slate-100 rounded w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : isError ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <XCircle className="w-8 h-8 text-rose-500" />
                        <p className="text-sm font-semibold text-slate-800">Failed to load transactions</p>
                        <p className="text-xs text-slate-400">Please check your connection and try again.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-20 text-center">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                          <CreditCard className="w-7 h-7" />
                        </div>
                        <p className="text-sm font-semibold text-slate-800">No transactions found</p>
                        <p className="text-xs text-slate-400 max-w-sm">
                          When you enroll in courses or make tuition payments, your transaction history will appear here.
                        </p>
                        <Button asChild size="sm" className="bg-[#FF9147] hover:bg-[#F25C05] text-white text-xs font-semibold rounded-xl mt-2">
                          <Link to="/courses">Browse courses</Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTransactions.map((tx: any) => {
                    const isCompleted = tx.status === "COMPLETED";
                    const isPending = tx.status === "PENDING";
                    const isTxFailed = tx.status === "FAILED";
                    const cleanTitle = getCleanTitle(tx);
                    const discipline = getDisciplineIcon(cleanTitle);
                    const DisciplineIcon = discipline.icon;

                    return (
                      <TableRow
                        key={tx.id}
                        className="group hover:bg-slate-50/60 border-b border-slate-100 transition-colors"
                      >
                        {/* COURSE */}
                        <TableCell className="py-4 pl-6 align-middle">
                          <div className="flex items-center gap-3">
                            <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs", discipline.bg)}>
                              <DisciplineIcon className="w-4 h-4" />
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-slate-900 text-sm truncate max-w-[200px] sm:max-w-[280px]" title={cleanTitle}>
                                {cleanTitle}
                              </span>
                              <span className="text-[11px] text-slate-400 font-medium mt-0.5">
                                Course purchase #{tx.id}
                              </span>
                            </div>
                          </div>
                        </TableCell>

                        {/* REFERENCE */}
                        <TableCell className="py-4 align-middle font-mono text-xs text-slate-700">
                          <span className="bg-slate-100 border border-slate-200/70 px-2 py-0.5 rounded-md text-[11px]">
                            {tx.reference || `CHP-${tx.id}`}
                          </span>
                        </TableCell>

                        {/* METHOD */}
                        <TableCell className="py-4 align-middle">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/60">
                            {tx.provider || "Chapa"}
                          </span>
                        </TableCell>

                        {/* DATE */}
                        <TableCell className="py-4 align-middle text-xs text-slate-500 font-medium whitespace-nowrap">
                          {formatDate(tx.createdAt)}
                        </TableCell>

                        {/* AMOUNT */}
                        <TableCell className="py-4 align-middle text-sm font-bold text-slate-900 whitespace-nowrap">
                          {formatCurrency(tx.amount, tx.currency || primaryCurrency)}
                        </TableCell>

                        {/* STATUS */}
                        <TableCell className="py-4 pr-6 align-middle text-right">
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Completed
                            </span>
                          ) : isPending ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                              Pending
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              Failed
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

        </div>
      </div>
    </StudentLayout>
  );
};

export default TransactionsPage;
