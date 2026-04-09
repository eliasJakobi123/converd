import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConverdUserDataHydration } from "@/components/converd-user-data-hydration";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Manage your Converd sales agent.",
};

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-[var(--background)]">
      <ConverdUserDataHydration />
      {children}
    </div>
  );
}
