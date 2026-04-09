import { redirect } from "next/navigation";

export default function LegacyYourAgentPage() {
  redirect("/dashboard/onboarding/your-agent");
}
