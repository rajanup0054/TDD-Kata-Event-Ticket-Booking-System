import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="text-lg font-bold text-indigo-600">
          Event Tickets
        </Link>
        {user && (
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:inline">{user.email}</span>
            {isAdmin && <span className="badge">Admin</span>}
            <button type="button" className="btn-secondary" onClick={logout}>
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}