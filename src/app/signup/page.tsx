import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthMarketingLayout } from "@/components/auth-marketing-layout";
import { SignupForm } from "@/components/signup-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign up",
};

export default async function SignupPage() {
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
            Create your account
          </h1>
        </div>
        <div className="hero-rise hero-rise-delay-1">
          <SignupForm />
        </div>
      </div>
    </AuthMarketingLayout>
  );
}
