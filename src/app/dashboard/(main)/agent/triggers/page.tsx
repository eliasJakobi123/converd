import type { Metadata } from "next";
import { TriggersClient } from "./triggers-client";

export const metadata: Metadata = {
  title: "Triggers",
  description:
    "When your agent opens the chat — time, scroll, page rules, exit intent, and limits.",
};

export default function TriggersPage() {
  return <TriggersClient />;
}
