import { DashboardRouteTransition } from "@/components/dashboard-route-transition";

export default function DashboardYourAgentLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <DashboardRouteTransition>{children}</DashboardRouteTransition>;
}
