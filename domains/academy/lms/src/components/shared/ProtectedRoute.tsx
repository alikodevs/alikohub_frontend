import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useUser } from "@/features/auth/hooks/useAuth";
import { Loader2 } from "lucide-react";

const ProtectedRoute = () => {
  const { data: user, isLoading, isFetched } = useUser();
  const location = useLocation();

  if (isLoading || !isFetched) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const roles = [
    user.globalRole,
    user.academyRole,
    user.academyActiveRole,
    user.academyUser?.role,
    user.academyUser?.activeRole,
  ]
    .filter(Boolean)
    .map((r) => String(r).toUpperCase());

  const isReviewerOnly =
    (roles.includes("WABON_REVIEWER") || roles.includes("COMMISSION_AUDITOR")) &&
    !roles.includes("ADMIN");

  const reviewerAllowedPrefixes = [
    "/health/reviewer",
    "/learn/",
    "/instructor",
    "/dashboard",
    "/courses",
    "/learning",
    "/schedules",
    "/grades",
    "/announcements",
    "/certifications",
    "/rubrics",
    "/evaluations",
    "/skills-lab",
    "/clinical",
    "/curriculum",
    "/study-groups",
    "/support",
    "/audit",
  ];

  const isReviewerAllowedPath = reviewerAllowedPrefixes.some((prefix) =>
    location.pathname.startsWith(prefix),
  );

  if (
    isReviewerOnly &&
    (!isReviewerAllowedPath ||
      location.pathname === "/instructor/apply" ||
      location.pathname === "/instructor/courses/new")
  ) {
    return <Navigate to="/health/reviewer/overview" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
