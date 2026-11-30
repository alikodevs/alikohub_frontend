import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  User,
  LogOut,
  ChevronDown,
  Repeat,
  Clock,
  Sparkles,
  GraduationCap,
  FileCheck2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import logoLms from "@/assets/Aliko Academy LMS Icon.png";
import {
  useUser,
  useLogout,
  useSwitchAcademyRole,
} from "@/features/auth/hooks/useAuth";
import { toast } from "sonner";

const lmsLinks: { label: string; to: string; external?: boolean }[] = [
  { label: "Explore", to: "/courses" },
  { label: "My Learning", to: "/learning" },
  { label: "Certifications", to: "/certifications" },
  { label: "Career Hub", to: "https://career.alikohub.com/", external: true },
];

const LmsNavbar = () => {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const profileRef = useRef<HTMLDivElement>(null);
  const { data: user } = useUser();
  const logout = useLogout();
  const { mutate: switchRole, isPending: isSwitching } = useSwitchAcademyRole();

  const userInitials = user
    ? `${user.firstname?.charAt(0) || ""}${user.lastname?.charAt(0) || ""}`.toUpperCase()
    : "U";

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSwitchRole = () => {
    switchRole(
      { newRole: "instructor" },
      {
        onSuccess: () => {
          toast.success("Switched to Instructor role");
          navigate("/instructor");
        },
      },
    );
  };

  const instructorStatus = user?.instructorStatus?.toUpperCase();
  const isInstructor =
    user?.globalRole === "ADMIN" ||
    user?.academyUser?.role === "INSTRUCTOR" ||
    instructorStatus === "ACCEPTED" ||
    instructorStatus === "APPROVED" ||
    instructorStatus === "ACTIVE" ||
    user?.roleStatus?.instructor === "ACTIVE" ||
    user?.roleStatus?.instructor?.toUpperCase() === "ACTIVE";
  const isPending =
    user?.hasTeacherApplication ||
    instructorStatus === "PENDING" ||
    user?.roleStatus?.instructor === "pending" ||
    user?.roleStatus?.instructor?.toUpperCase() === "PENDING";

  const isOnApplyPage = location.pathname === "/instructor/apply";

  return (
    <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border shadow-sm">
      <div className="section-container flex items-center justify-between gap-4 h-16 md:h-20">
        <div className="flex items-center shrink-0">
          <Link to="/dashboard" className="flex items-center">
            <img
              src={logoLms}
              alt="Aliko Academy LMS"
              className="h-7 sm:h-8 lg:h-10 w-auto object-contain"
            />
          </Link>
        </div>

        <div className="hidden lg:flex items-center justify-center gap-6 xl:gap-8">
          {lmsLinks.map((link) =>
            link.external ? (
              <a
                key={link.to}
                href={link.to}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium whitespace-nowrap text-muted-foreground hover:text-primary transition-colors"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm font-medium whitespace-nowrap hover:text-primary transition-colors ${
                  location.pathname === link.to
                    ? "text-primary"
                    : "text-muted-foreground"
                }`}
              >
                {link.label}
              </Link>
            ),
          )}
        </div>

        <div className="hidden lg:flex justify-end items-center gap-3 shrink-0">
          {isInstructor ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleSwitchRole}
              disabled={isSwitching}
              className="gap-2 border-primary/20 text-primary cursor-pointer shadow-sm whitespace-nowrap"
            >
              <Repeat className="w-4 h-4 shrink-0" />
              Switch to Instructor
            </Button>
          ) : isOnApplyPage ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="gap-2 border-primary/20 text-primary hover:bg-primary/5 shadow-sm whitespace-nowrap"
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              Switch to Student
            </Button>
          ) : isPending ? (
            <Button
              variant="outline"
              size="sm"
              disabled
              className="gap-2 border-border text-muted-foreground shadow-sm whitespace-nowrap"
            >
              <Clock className="w-4 h-4 shrink-0" />
              Application pending
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              asChild
              className="gap-2 border-primary/20 text-primary hover:bg-primary/5 shadow-sm whitespace-nowrap"
            >
              <Link to="/instructor/apply">
                <Sparkles className="w-4 h-4 shrink-0" />
                Apply for instructor
              </Link>
            </Button>
          )}

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen(!profileOpen)}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-muted transition-colors"
            >
              <Avatar className="h-8 w-8 border border-border shrink-0">
                <AvatarImage
                  src={user?.profilePicture || undefined}
                  alt={user?.firstname}
                />
                <AvatarFallback className="bg-primary/10 text-primary font-bold">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium text-foreground max-w-[140px] xl:max-w-[180px] truncate">
                {user ? `${user.firstname} ${user.lastname}` : "Student"}
              </span>
              <ChevronDown className="w-3 h-3 text-muted-foreground shrink-0" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-card rounded-lg border shadow-lg py-2 z-[100]">
                <div className="px-4 py-3 border-b">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 border border-border">
                      <AvatarImage
                        src={user?.profilePicture || undefined}
                        alt={user?.firstname}
                      />
                      <AvatarFallback className="bg-primary/10 text-primary font-bold">
                        {userInitials}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {user
                          ? `${user.firstname} ${user.lastname}`
                          : "Student"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {user?.email || "student@alikohub.com"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="py-1">
                  <Link
                    to="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <User className="w-4 h-4" /> Profile
                  </Link>
                  <Link
                    to="/admissions"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <FileCheck2 className="w-4 h-4 text-primary" /> Admissions Clearance
                  </Link>
                  <Link
                    to="/orientation"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <GraduationCap className="w-4 h-4 text-[#D77510]" /> Orientation Checklist
                  </Link>
                  {/* <Link
                    to="/photo"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <Camera className="w-4 h-4" /> Photo
                  </Link>
                  <Link
                    to="/account-security"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <Shield className="w-4 h-4" /> Account Security
                  </Link>
                  <Link
                    to="/subscriptions"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <CreditCard className="w-4 h-4" /> Subscriptions
                  </Link>
                  <Link
                    to="/notifications"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <BellRing className="w-4 h-4" /> Notification Preferences
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <Settings className="w-4 h-4" /> Settings
                  </Link> */}
                </div>

                <div className="border-t py-1">
                  <button
                    onClick={() => {
                      logout();
                      setProfileOpen(false);
                    }}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-destructive hover:bg-muted transition-colors w-full text-left"
                  >
                    <LogOut className="w-4 h-4" /> Log Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="lg:hidden p-2 -mr-2 rounded-lg text-foreground hover:bg-muted transition-colors"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="lg:hidden absolute top-full left-0 right-0 bg-background/95 backdrop-blur-md border-b border-border px-4 sm:px-6 py-5 shadow-xl space-y-4 z-50 overflow-y-auto max-h-[calc(100vh-4rem)]"
          >
            {/* User Identity Banner */}
            <div className="flex items-center gap-3 pb-3 border-b border-border/60">
              <Avatar className="h-10 w-10 border border-border shrink-0">
                <AvatarImage
                  src={user?.profilePicture || undefined}
                  alt={user?.firstname}
                />
                <AvatarFallback className="bg-primary/10 text-primary font-bold">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">
                  {user ? `${user.firstname} ${user.lastname}` : "Student"}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {user?.email || "student@alikohub.com"}
                </p>
              </div>
            </div>

            {/* Primary Navigation */}
            <div className="space-y-1">
              {lmsLinks.map((link) =>
                link.external ? (
                  <a
                    key={link.to}
                    href={link.to}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-primary hover:bg-muted/60 transition-colors"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setOpen(false)}
                    className={`block px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      location.pathname === link.to
                        ? "text-primary bg-primary/10"
                        : "text-muted-foreground hover:text-primary hover:bg-muted/60"
                    }`}
                  >
                    {link.label}
                  </Link>
                ),
              )}
            </div>

            {/* Account & Admissions Shortcuts */}
            <div className="pt-2 border-t border-border/60 space-y-1">
              <Link
                to="/profile"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-foreground hover:bg-muted transition-colors"
              >
                <User className="w-4 h-4 shrink-0" /> Profile
              </Link>
              <Link
                to="/admissions"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-foreground hover:bg-muted transition-colors"
              >
                <FileCheck2 className="w-4 h-4 text-primary shrink-0" />{" "}
                Admissions Clearance
              </Link>
              <Link
                to="/orientation"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-foreground hover:bg-muted transition-colors"
              >
                <GraduationCap className="w-4 h-4 text-[#D77510] shrink-0" />{" "}
                Orientation Checklist
              </Link>
            </div>

            {isInstructor ? (
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2 border-primary/20 text-primary shadow-sm"
                  onClick={() => {
                    handleSwitchRole();
                    setOpen(false);
                  }}
                  disabled={isSwitching}
                >
                  <Repeat className="w-4 h-4" />
                  Switch to Instructor
                </Button>
              </div>
            ) : isOnApplyPage ? (
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2 border-primary/20 text-primary"
                  onClick={() => {
                    navigate("/dashboard");
                    setOpen(false);
                  }}
                >
                  <GraduationCap className="w-4 h-4" />
                  Switch to Student
                </Button>
              </div>
            ) : isPending ? (
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2 border-border text-muted-foreground"
                  disabled
                >
                  <Clock className="w-4 h-4" />
                  Application pending
                </Button>
              </div>
            ) : (
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2 border-primary/20 text-primary"
                  asChild
                  onClick={() => setOpen(false)}
                >
                  <Link to="/instructor/apply">
                    <Sparkles className="w-4 h-4" />
                    Apply for instructor
                  </Link>
                </Button>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-border/50">
              <Button
                variant="ghost"
                size="sm"
                className="flex-1 text-muted-foreground hover:text-primary h-10"
                asChild
              >
                <a
                  href="https://academy.alikohub.com"
                  onClick={() => setOpen(false)}
                >
                  Back to Website
                </a>
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="flex-1 h-10"
                onClick={() => {
                  logout();
                  setOpen(false);
                }}
              >
                Log Out
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default LmsNavbar;
