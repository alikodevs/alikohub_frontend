import { useMemo, useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Compass,
  Award,
  Briefcase,
  X,
  Receipt,
  MessageSquareText,
  CalendarDays,
  MessageCircle,
  ChevronDown,
  GraduationCap,
  FileCheck2,
  Stethoscope,
  Building2,
  FileSpreadsheet,
  Users,
  LifeBuoy,
  Star,
} from "lucide-react";
import logoLms from "@/assets/Aliko Academy LMS Icon.png";
import { cn } from "@/lib/utils";
import {
  useEnrollments,
  useMyTransactions,
  checkHasHealthEnrollment,
} from "@/hooks/useAcademy";
import { extractTransactionsList } from "@/services/paymentService";

const achieveNav = [
  { label: "Certifications", to: "/certifications", icon: Award },
  {
    label: "Career Hub",
    to: "https://career.alikohub.com/",
    icon: Briefcase,
    external: true,
  },
];

const accountNav = [
  { label: "Transactions", to: "/transactions", icon: Receipt },
];

interface StudentSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

let studentSidebarScrollTop = 0;

const StudentSidebar = ({ isOpen = false, onClose }: StudentSidebarProps) => {
  const location = useLocation();
  const navRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (navRef.current && studentSidebarScrollTop > 0) {
      navRef.current.scrollTop = studentSidebarScrollTop;
    }
  }, []);
  const { data: enrollments } = useEnrollments();
  const { data: myTransactions } = useMyTransactions();

  const completedTxCourseIds = new Set(
    extractTransactionsList(myTransactions)
      .filter((tx) => tx.status === "COMPLETED")
      .map((tx) => tx.metadata?.courseId)
      .filter(Boolean),
  );

  const activeEnrollmentsCount =
    enrollments?.filter(
      (e: any) =>
        e.status === "ACTIVE" ||
        e.status === "COMPLETED" ||
        completedTxCourseIds.has(e.courseId ?? e.course?.id),
    ).length || 0;

  const hasHealthEnrollment = useMemo(
    () => checkHasHealthEnrollment(enrollments),
    [enrollments],
  );

  const sections = useMemo(() => {
    const allSections = [
      {
        title: "Main",
        items: [
          { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
          {
            label: "My Learning",
            to: "/learning",
            icon: BookOpen,
            badge: activeEnrollmentsCount,
          },
          { label: "Explore", to: "/courses", icon: Compass },
          { label: "My Schedule", to: "/schedules", icon: CalendarDays },
          { label: "My Grades", to: "/grades", icon: Award },
          { label: "Chat", to: "/chat", icon: MessageCircle },
        ],
      },
      ...(hasHealthEnrollment
        ? [
            {
              title: "Health Program",
              items: [
                { label: "Admissions", to: "/admissions", icon: FileCheck2 },
                { label: "Orientation", to: "/orientation", icon: GraduationCap },
                { label: "Curriculum Crosswalk", to: "/curriculum", icon: FileSpreadsheet },
              ],
            },
            {
              title: "Training",
              items: [
                { label: "Skills Lab", to: "/skills-lab", icon: Stethoscope },
                { label: "Clinical Training", to: "/clinical", icon: Building2 },
              ],
            },
          ]
        : []),
      {
        title: "Community & Support",
        items: [
          { label: "Study Groups", to: "/study-groups", icon: Users },
          { label: "Peer Grading", to: "/peer-grading", icon: MessageSquareText },
          { label: "Program Evaluation", to: "/evaluations", icon: Star },
          { label: "Support Desk", to: "/support", icon: LifeBuoy },
        ],
      },
      { title: "Achieve", items: achieveNav },
      { title: "Account", items: accountNav },
    ];
    return allSections;
  }, [hasHealthEnrollment, activeEnrollmentsCount]);

  const isActive = (to: string) => location.pathname === to;

  const NavItem = ({
    item,
  }: {
    item: {
      label: string;
      to: string;
      icon: React.ElementType;
      badge?: number;
      external?: boolean;
    };
  }) => {
    const active = isActive(item.to);
    const Icon = item.icon;
    const content = (
      <span
        className={cn(
          "relative flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] transition-all duration-150 w-full group font-medium",
          active
            ? "bg-[#EAF3F9] text-[#0A65A0]"
            : "text-slate-600 hover:bg-[#F4F8FB] hover:text-[#1E293B]",
        )}
      >
        {active && (
          <span className="absolute -left-4 top-2 bottom-2 w-[3px] rounded-r bg-[#D77510]" />
        )}
        <Icon
          className={cn(
            "w-[18px] h-[18px] shrink-0",
            active
              ? "text-[#0A65A0]"
              : "text-slate-400 group-hover:text-slate-600",
          )}
        />
        <span className="flex-1">{item.label}</span>
        {item.badge != null && item.badge > 0 && (
          <span
            className={cn(
              "text-[11px] font-medium rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5 leading-none",
              active
                ? "bg-white text-[#0A65A0] border border-[#0A65A0]/20"
                : "bg-[#EAF3F9] text-[#0A65A0]",
            )}
          >
            {item.badge}
          </span>
        )}
      </span>
    );

    if (item.external) {
      return (
        <a
          href={item.to}
          target="_blank"
          rel="noopener noreferrer"
          className="block"
        >
          {content}
        </a>
      );
    }
    return (
      <Link to={item.to} className="block" onClick={onClose}>
        {content}
      </Link>
    );
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          "relative w-[272px] shrink-0 flex flex-col h-screen bg-white border-r border-[#E2E8F0] z-50 text-slate-600",
          // Desktop: always visible
          "hidden lg:flex lg:sticky lg:top-0",
          // Mobile: slide-in overlay
          isOpen && "!flex fixed top-0 left-0 shadow-2xl",
        )}
      >
        {/* Logo + mobile close */}
        <div className="relative h-20 shrink-0 flex items-center justify-center px-6 border-b border-[#E2E8F0]">
          <img
            src="/Aliko Academy - LMS 2.png"
            alt="Aliko Academy LMS"
            className="h-10 w-auto max-w-[180px] object-contain"
          />
          <button
            onClick={onClose}
            className="absolute right-5 lg:hidden p-2 hover:bg-slate-100 rounded-md transition-colors"
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Nav */}
        <nav
          ref={navRef}
          onScroll={(e) => {
            studentSidebarScrollTop = e.currentTarget.scrollTop;
          }}
          className="flex-1 overflow-y-auto sidebar-scroll py-5 px-4 space-y-5 pb-10"
        >
          {sections.map((section) => (
            <div key={section.title}>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-[0.08em] px-3 mb-1.5">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <NavItem key={item.to} item={item} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Floating Circular Down Arrow Scroll Cue */}
        <div className="absolute bottom-[136px] left-0 right-0 pointer-events-none flex justify-center z-30">
          <button
            type="button"
            aria-label="Scroll down sidebar"
            onClick={() => {
              navRef.current?.scrollBy({ top: 160, behavior: "smooth" });
            }}
            className="pointer-events-auto w-7 h-7 rounded-full bg-white text-[#0A65A0] shadow-md flex items-center justify-center hover:bg-[#EAF3F9] hover:scale-105 transition-all cursor-pointer border border-[#E2E8F0]"
          >
            <ChevronDown size={15} />
          </button>
        </div>

        {/* Bottom motivational card with light brand coloring, keeping text & 3D mountain artwork intact */}
        <div className="px-3 pb-3 pt-2 shrink-0">
          <div
            className="relative overflow-hidden rounded-2xl p-5 border border-[#E2E8F0] shadow-xs min-h-[118px] flex flex-col justify-center"
            style={{
              background:
                "linear-gradient(135deg, #EAF3F9 0%, #F4F8FB 50%, #ffffff 100%)",
            }}
          >
            {/* Subtle brand glow */}
            <div
              className="absolute -top-6 -right-6 w-28 h-28 rounded-full pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle, rgba(10,101,160,0.12) 0%, transparent 70%)",
              }}
            />

            <div className="relative z-10">
              <p className="text-[#0A65A0] font-heading font-bold text-[14px] leading-tight pr-4">
                Learn · Grow ·<br />
                <span className="text-[#1E293B]">Succeed</span>
              </p>
              {/* Orange underline bar */}
              <div className="w-8 h-1 bg-[#D77510] rounded-full mt-2.5 shadow-xs" />
            </div>

            {/* 3D Mountain vector artwork preserved exactly */}
            <div className="absolute right-0 bottom-0 w-28 h-24 pointer-events-none opacity-90">
              <svg
                viewBox="0 0 120 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-full"
              >
                <polygon points="10,90 35,40 55,90" fill="url(#blue-grad-1)" />
                <polygon
                  points="35,40 55,90 40,90"
                  fill="#3b82f6"
                  opacity="0.8"
                />

                <polygon points="30,90 65,15 95,90" fill="url(#blue-grad-2)" />
                <polygon
                  points="65,15 95,90 75,90"
                  fill="#1d4ed8"
                  opacity="0.9"
                />
                <polygon
                  points="65,15 80,50 65,90"
                  fill="#60a5fa"
                  opacity="0.6"
                />

                <polygon points="70,90 95,35 115,90" fill="url(#blue-grad-3)" />
                <polygon points="95,35 115,90 102,90" fill="#2563eb" />

                <polygon points="5,90 25,65 45,90" fill="url(#orange-grad-1)" />
                <polygon points="25,65 45,90 35,90" fill="#ea580c" />

                <defs>
                  <linearGradient
                    id="blue-grad-1"
                    x1="10"
                    y1="40"
                    x2="55"
                    y2="90"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stopColor="#60a5fa" />
                    <stop offset="1" stopColor="#1e40af" />
                  </linearGradient>
                  <linearGradient
                    id="blue-grad-2"
                    x1="30"
                    y1="15"
                    x2="95"
                    y2="90"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stopColor="#93c5fd" />
                    <stop offset="0.5" stopColor="#2563eb" />
                    <stop offset="1" stopColor="#1e3a8a" />
                  </linearGradient>
                  <linearGradient
                    id="blue-grad-3"
                    x1="70"
                    y1="35"
                    x2="115"
                    y2="90"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stopColor="#3b82f6" />
                    <stop offset="1" stopColor="#1d4ed8" />
                  </linearGradient>
                  <linearGradient
                    id="orange-grad-1"
                    x1="5"
                    y1="65"
                    x2="45"
                    y2="90"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stopColor="#ff782c" />
                    <stop offset="1" stopColor="#c2410c" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default StudentSidebar;
