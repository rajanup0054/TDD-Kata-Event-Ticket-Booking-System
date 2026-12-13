import { Navigate, Route, Routes } from "react-router-dom";
import { GuestRoute } from "./auth/GuestRoute";
import { LoginPage } from "./auth/LoginPage";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { RegisterPage } from "./auth/RegisterPage";
import { BookingsPage } from "./bookings/BookingsPage";
import { AppLayout } from "./components/AppLayout";
import { EventsPage } from "./events/EventsPage";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route element={<ProtectedRoute />}>
          <Route index element={<EventsPage />} />
          <Route path="bookings" element={<BookingsPage />} />
        </Route>
        <Route element={<GuestRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        {/* Unknown paths go home, which sends a signed-out visitor on to Sign in. */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}