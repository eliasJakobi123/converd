"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";

type StickyScrollHeadlineProps = {
  text: string;
  className?: string;
};

export function StickyScrollHeadline({ text, className }: StickyScrollHeadlineProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const chars = Array.from(text);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  if (reduce) {
    return (
      <section className={className}>
        <div className="mx-auto flex min-h-[40vh] max-w-6xl items-center justify-center px-6">
          <header className="mx-auto w-full max-w-4xl text-center">
            <h2 className="text-pretty break-words whitespace-pre-line px-2 text-[1.5rem] font-semibold tracking-tight leading-[1.2] text-[var(--foreground)] sm:text-[1.75rem] md:px-0 md:text-[2.35rem] lg:text-[2.15rem]">
              {text}
            </h2>
          </header>
        </div>
      </section>
    );
  }

  return (
    <section ref={sectionRef} className={className}>
      <div className="mx-auto h-[260vh] max-w-6xl px-6">
        <div className="sticky top-0 flex h-screen items-center justify-center">
          <header className="mx-auto w-full max-w-4xl text-center">
            <h2
              className="text-pretty break-words whitespace-pre-line px-2 text-[1.5rem] font-semibold tracking-tight leading-[1.2] text-[var(--foreground)] sm:text-[1.75rem] md:px-0 md:text-[2.35rem] lg:text-[2.15rem]"
              aria-label={text}
            >
              {chars.map((char, index) => (
                <RevealChar
                  key={`${char}-${index}`}
                  char={char}
                  index={index}
                  total={chars.length}
                  progress={scrollYProgress}
                />
              ))}
            </h2>
          </header>
        </div>
      </div>
    </section>
  );
}

function RevealChar({
  char,
  index,
  total,
  progress,
}: {
  char: string;
  index: number;
  total: number;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
}) {
  if (char === "\n") {
    return <br />;
  }

  const start = (index / total) * 0.2;
  const end = Math.min(start + 0.08, 1);
  const opacity = useTransform(progress, [start, end], [0, 1]);
  const y = useTransform(progress, [start, end], [14, 0]);
  const blur = useTransform(progress, [start, end], [4, 0]);

  return (
    <motion.span
      style={{ opacity, y, filter: useTransform(blur, (value) => `blur(${value}px)`) }}
      className="inline-block"
    >
      {char === " " ? "\u00A0" : char}
    </motion.span>
  );
}
