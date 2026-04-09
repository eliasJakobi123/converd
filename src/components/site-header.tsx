"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { HeaderSignInLink } from "@/components/header-sign-in-link";
import { MarketingRise } from "@/components/marketing-rise";

const mobileMenuEase = [0.22, 1, 0.36, 1] as const;
const mobileMenuTransition = { duration: 0.28, ease: mobileMenuEase };
const mobileBackdropTransition = { duration: 0.24, ease: mobileMenuEase };

const mainNav = [
  { href: "/", label: "Home" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
] as const;

function navLinkClass(active: boolean) {
  return [
    "text-sm font-medium transition-colors",
    active
      ? "text-[var(--foreground)]"
      : "text-[var(--foreground)]/65 hover:text-[var(--foreground)]",
  ].join(" ");
}

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  return (
    <header className="fixed inset-x-0 top-4 z-50 px-4 sm:px-6">
      <AnimatePresence>
        {mobileOpen ? (
          <motion.button
            key="site-header-mobile-backdrop"
            type="button"
            className="fixed inset-0 z-0 bg-[var(--foreground)]/15 backdrop-blur-[2px] md:hidden"
            aria-label="Close menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={mobileBackdropTransition}
            onClick={() => setMobileOpen(false)}
          />
        ) : null}
      </AnimatePresence>

      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <MarketingRise
          className="flex h-16 w-full items-center justify-between gap-3 rounded-2xl border border-[var(--accent-minimal)] bg-[var(--background)]/86 px-4 shadow-[0_12px_34px_-18px_rgba(15,23,42,0.45)] backdrop-blur-md sm:gap-4 sm:px-6"
          viewportAmount={0.12}
        >
          <Link
            href="/"
            className="relative inline-flex h-9 shrink-0 items-center justify-center overflow-hidden transition-opacity hover:opacity-80 sm:h-10"
            aria-label="Converd home"
          >
            <Image
              src="/logo.png"
              alt=""
              width={240}
              height={240}
              className="h-[2.45rem] w-auto max-w-none object-contain object-center sm:h-[2.72rem]"
              priority
            />
          </Link>

          <nav
            className="absolute left-1/2 hidden -translate-x-1/2 items-center justify-center gap-8 md:flex"
            aria-label="Main"
          >
            {mainNav.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={navLinkClass(active)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2 md:gap-3">
            <div className="hidden items-center gap-2 md:flex md:gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-minimal)] bg-[var(--accent)]/60 px-4 py-2 text-sm font-medium text-[var(--foreground)] transition-colors duration-200 hover:bg-slate-200/55"
              >
                Sign up
              </Link>
              <HeaderSignInLink />
            </div>

            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--accent-minimal)] bg-[var(--background)] text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/35 md:hidden"
              aria-expanded={mobileOpen}
              aria-controls="site-header-mobile-nav"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileOpen((o) => !o)}
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden />
              ) : (
                <Menu className="h-5 w-5" aria-hidden />
              )}
            </button>
          </div>
        </MarketingRise>

        <AnimatePresence>
          {mobileOpen ? (
            <motion.nav
              key="site-header-mobile-nav"
              id="site-header-mobile-nav"
              className="mt-2 flex flex-col gap-1 rounded-2xl border border-[var(--accent-minimal)] bg-[var(--background)]/95 p-2 shadow-[0_12px_34px_-18px_rgba(15,23,42,0.45)] backdrop-blur-md md:hidden"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={mobileMenuTransition}
            >
              {mainNav.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-xl px-4 py-3 text-base font-medium ${
                      active
                        ? "bg-[var(--accent)]/45 text-[var(--foreground)]"
                        : "text-[var(--foreground)]/80 hover:bg-[var(--accent)]/25"
                    }`}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="mt-1 flex flex-col gap-2 border-t border-[var(--accent-minimal)] pt-3">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--accent-minimal)] bg-[var(--accent)]/60 px-4 py-3 text-sm font-medium text-[var(--foreground)] transition-colors duration-200 hover:bg-slate-200/55"
                  onClick={() => setMobileOpen(false)}
                >
                  Sign up
                </Link>
                <HeaderSignInLink
                  className="w-full py-3"
                  onClick={() => setMobileOpen(false)}
                />
              </div>
            </motion.nav>
          ) : null}
        </AnimatePresence>
      </div>
    </header>
  );
}
