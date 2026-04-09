import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthMarketingLayout } from "@/components/auth-marketing-layout";
import { LoginForm } from "@/components/login-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in",
};

export default async function LoginPage() {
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
            Welcome back
          </h1>
        </div>

        <div className="hero-rise hero-rise-delay-1">
          <LoginForm />
        </div>

        <p className="hero-rise hero-rise-delay-2 mt-8 text-center text-sm text-[var(--foreground)]/60">
          No account yet?{" "}
          <Link href="/signup" className="font-medium text-[var(--foreground)]">
            Sign up
          </Link>
        </p>
      </div>
    </AuthMarketingLayout>
  );
}
