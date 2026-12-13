import type { ReactNode } from "react";

export interface AuthLayoutProps {
  title: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ title, children, footer }: AuthLayoutProps) {
  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="mb-6 text-center text-2xl font-bold">{title}</h1>
      <div className="card">{children}</div>
      <p className="mt-4 text-center text-sm text-slate-600">{footer}</p>
    </div>
  );
}