import { DashboardMainShell } from "@/components/dashboard-main-shell";

export default function DashboardMainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <DashboardMainShell>{children}</DashboardMainShell>;
}
