import { DashboardRouteTransition } from "@/components/dashboard-route-transition";

export default function DashboardOnboardingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <DashboardRouteTransition>{children}</DashboardRouteTransition>;
}
