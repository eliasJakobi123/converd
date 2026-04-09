import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthMarketingLayout } from "@/components/auth-marketing-layout";
import { UpdatePasswordForm } from "@/components/update-password-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "New password",
};

export default async function UpdatePasswordPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login/forgot-password");
  }

  return (
    <AuthMarketingLayout>
      <div className="w-full max-w-md">
        <div className="mb-10 text-center">
          <h1 className="hero-rise text-3xl font-semibold leading-tight tracking-tight text-[var(--foreground)] sm:text-4xl">
            Set a new password
          </h1>
          <p className="hero-rise hero-rise-delay-1 mt-2 text-sm text-[var(--foreground)]/65">
            Choose a strong password for your account.
          </p>
        </div>
        <div className="hero-rise hero-rise-delay-2">
          <UpdatePasswordForm />
        </div>
      </div>
    </AuthMarketingLayout>
  );
}
