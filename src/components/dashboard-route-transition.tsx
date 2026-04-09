"use client";

import { motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const easeOut = [0.22, 1, 0.36, 1] as const;

/**
 * Subtle enter animation when the dashboard route (pathname) changes.
 */
export function DashboardRouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      key={pathname}
      className="min-h-full w-full min-w-0"
      initial={
        reduceMotion
          ? { opacity: 1, y: 0 }
          : { opacity: 0, y: 8 }
      }
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0 : 0.3,
        ease: easeOut,
      }}
    >
      {children}
    </motion.div>
  );
}
