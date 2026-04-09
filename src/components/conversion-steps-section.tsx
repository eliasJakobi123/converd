"use client";

import { motion } from "framer-motion";
import Image from "next/image";

type ConversionStep = {
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
};

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.16,
      delayChildren: 0.06,
    },
  },
};

const cardVariants = {
  hidden: {
    opacity: 0,
    y: 22,
    scale: 0.985,
    filter: "blur(4px)",
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      duration: 0.62,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  },
};

export function ConversionStepsSection({ steps }: { steps: readonly ConversionStep[] }) {
  return (
    <motion.ul
      className="mt-12 grid list-none gap-6 p-0 md:grid-cols-3 md:items-stretch md:gap-8"
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
    >
      {steps.map((step, index) => (
        <motion.li
          key={step.title}
          variants={cardVariants}
          className={`overflow-hidden rounded-2xl border border-[var(--accent-minimal)] bg-[var(--background)] text-[var(--foreground)] shadow-[0_20px_50px_-30px_rgba(15,23,42,0.22)] md:min-h-[420px] ${
            index === 1
              ? "bg-[color-mix(in_srgb,var(--accent)_70%,var(--background)_30%)] md:min-h-[460px] md:scale-[1.03]"
              : "min-h-[360px] md:min-h-[390px] md:scale-[0.96]"
          }`}
        >
          <div className="relative w-full">
            <Image
              src={step.imageSrc}
              alt={step.imageAlt}
              width={1200}
              height={760}
              className={`block w-full object-cover ${index === 1 ? "h-52 md:h-56" : "h-44 md:h-48"}`}
            />
          </div>
          <div className="p-6">
            <h3 className="text-[0.95rem] font-semibold uppercase tracking-[0.08em] text-[var(--foreground)]/82 md:text-[1rem]">
              {step.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]/70">{step.description}</p>
          </div>
        </motion.li>
      ))}
    </motion.ul>
  );
}
