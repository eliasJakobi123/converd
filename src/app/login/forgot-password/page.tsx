import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthMarketingLayout } from "@/components/auth-marketing-layout";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Forgot password",
};

export default async function ForgotPasswordPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session) {
    redirect("/dashboard/overview");
  }

  return (
    <AuthMarketingLayout>
      <div className="w-full max-w-md">
        <div className="mb-10 text-center">
          <h1 className="hero-rise text-3xl font-semibold leading-tight tracking-tight text-[var(--foreground)] sm:text-4xl">
            Reset password
          </h1>
          <p className="hero-rise hero-rise-delay-1 mt-2 text-sm text-[var(--foreground)]/65">
            Enter your email and we&apos;ll send you a link to choose a new password.
          </p>
        </div>
        <div className="hero-rise hero-rise-delay-2">
          <ForgotPasswordForm />
        </div>
      </div>
    </AuthMarketingLayout>
  );
}
