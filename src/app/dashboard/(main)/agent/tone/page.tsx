import type { Metadata } from "next";
import { ToneClient } from "./tone-client";

export const metadata: Metadata = {
  title: "Tone & behavior",
  description:
    "Agent voice, CTA timing, after-chat goals, and language & format for your Converd agent.",
};

export default function TonePage() {
  return <ToneClient />;
}
