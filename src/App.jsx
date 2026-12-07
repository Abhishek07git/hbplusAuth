import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Everything inside here requires a signed-in @hbplus.fit user */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
      </Route>

      {/* Example admin-only route:
      <Route element={<ProtectedRoute requireRole="admin" />}>
        <Route path="/admin" element={<AdminPage />} />
      </Route> */}

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}