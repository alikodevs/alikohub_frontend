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

  if (
    isReviewerOnly &&
    !location.pathname.startsWith("/health/reviewer") &&
    !location.pathname.startsWith("/learn/")
  ) {
    return <Navigate to="/health/reviewer/overview" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
