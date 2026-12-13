import { Link } from "react-router-dom";
import { AuthLayout } from "./AuthLayout";
import { useAuth } from "./AuthContext";
import { CredentialsForm } from "./CredentialsForm";

export function LoginPage() {
  const { login } = useAuth();

  return (
    <AuthLayout
      title="Sign in"
      footer={
        <>
          New here?{" "}
          <Link to="/register" className="font-medium text-indigo-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <CredentialsForm submitLabel="Sign in" onSubmit={login} />
    </AuthLayout>
  );
}