"use client";

import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import Script from "next/script";

const REDIRECT_MS = 5200;

export function AgentReadyCelebration() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const t = window.setTimeout(() => {
      router.replace("/dashboard/onboarding/your-agent");
    }, REDIRECT_MS);
    return () => window.clearTimeout(t);
  }, [router]);

  const spring = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 280, damping: 18, delay: 0.12 };

  return (
    <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[var(--background)] px-6">
      <Script
        src="https://unpkg.com/@lottiefiles/dotlottie-wc@0.9.10/dist/dotlottie-wc.js"
        type="module"
        strategy="afterInteractive"
      />
      <motion.div
        className="flex max-w-md flex-col items-center text-center"
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.4 }}
      >
        <motion.div
          className="mb-6 h-40 w-40 sm:mb-8 sm:h-48 sm:w-48"
          initial={reduceMotion ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={spring}
        >
          <dotlottie-wc
            src="https://lottie.host/ca16253a-e21f-4dc2-b0d2-2455c4101ac0/ow8B2v4s2A.lottie"
            style={{ width: "100%", height: "100%" }}
            autoplay
          />
        </motion.div>
        <div className="flex h-[5.5rem] flex-col items-center justify-start overflow-hidden">
          <motion.h1
            className="text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduceMotion ? 0 : 0.32, duration: reduceMotion ? 0 : 0.35 }}
          >
            Your agent is ready
          </motion.h1>
          <motion.p
            className="mt-2 text-sm text-[var(--foreground)]/60"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduceMotion ? 0 : 0.45, duration: reduceMotion ? 0 : 0.3 }}
          >
            Taking you to your embed code…
          </motion.p>
        </div>
      </motion.div>
    </div>
  );
}
