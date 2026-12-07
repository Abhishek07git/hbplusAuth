import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Spinner from "./Spinner";

// Wrap any route that needs a signed-in company user.
// Pass requireRole="admin" for admin-only pages.
export default function ProtectedRoute({ requireRole }) {
  const { isAuthenticated, loading, role } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner fullScreen label="Checking your session…" />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (requireRole && role !== requireRole) return <Navigate to="/dashboard" replace />;

  return <Outlet />;
}