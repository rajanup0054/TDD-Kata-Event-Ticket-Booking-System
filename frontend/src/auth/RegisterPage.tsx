import { Link } from "react-router-dom";
import { AuthLayout } from "./AuthLayout";
import { useAuth } from "./AuthContext";
import { CredentialsForm } from "./CredentialsForm";

export function RegisterPage() {
  const { register } = useAuth();

  return (
    <AuthLayout
      title="Create account"
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-indigo-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <CredentialsForm submitLabel="Create account" newPassword onSubmit={register} />
    </AuthLayout>
  );
}