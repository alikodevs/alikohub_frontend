import { Navigate, Outlet } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useUser } from "@/features/auth/hooks/useAuth";

const ALLOWED_REVIEWER_ROLES = new Set([
  "WABON_REVIEWER",
  "COMMISSION_AUDITOR",
  "ADMIN",
  "COURSE_MANAGER",
  "INSTRUCTOR",
]);

const ReviewerRoute = () => {
  const { data: user, isLoading, isFetched } = useUser();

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

  const hasAccess = roles.some((r) => ALLOWED_REVIEWER_ROLES.has(r));
  if (!hasAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default ReviewerRoute;

