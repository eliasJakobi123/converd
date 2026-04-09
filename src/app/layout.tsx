import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: {
    default: "Converd",
    template: "%s · Converd",
  },
  description:
    "Converd is a sales agent for your website — a conversion-focused chat that learns your brand.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${manrope.variable} min-h-full flex flex-col font-sans`}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
