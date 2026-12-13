import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthContext";

export function GuestRoute() {
  const { user } = useAuth();
  return user ? <Navigate to="/" replace /> : <Outlet />;
}