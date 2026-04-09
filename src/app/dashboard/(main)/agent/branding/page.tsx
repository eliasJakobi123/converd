import type { Metadata } from "next";
import { BrandingClient } from "./branding-client";

export const metadata: Metadata = {
  title: "Widget branding",
  description: "Configure widget logo, display name, theme, and accent color.",
};

export default function BrandingPage() {
  return <BrandingClient />;
}
