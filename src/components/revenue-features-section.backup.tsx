"use client";

import Image from "next/image";

type RevenueStep = {
  step: string;
  subtitle: string;
  title: string;
  description: string;
  buttonText: string;
  imageSrc: string;
  imageAlt: string;
};

const REVENUE_STEPS: RevenueStep[] = [
  {
    step: "01 / 03",
    subtitle: "Analytics & Insights",
    title: "Analytics and Insights from your agent",
    description:
      "Track conversations, discover buyer intent, and spot conversion opportunities with clear agent performance insights.",
    buttonText: "Build Agent",
    imageSrc: "/1.png",
    imageAlt: "Analytics dashboard showing agent performance trends",
  },
  {
    step: "02 / 03",
    subtitle: "Branding & Tone",
    title: "Branding and Tone Customize",
    description:
      "Adapt voice, style, and behavior to match your brand so every response feels consistent and on-message.",
    buttonText: "Build Agent",
    imageSrc: "/3.png",
    imageAlt: "Premium branding and tone customization visual",
  },
  {
    step: "03 / 03",
    subtitle: "SaaS Knowledge",
    title: "Knowledge from your SaaS",
    description:
      "Use your product pages, docs, pricing, and help content so the agent answers with accurate SaaS-specific context.",
    buttonText: "Build Agent",
    imageSrc: "/2.png",
    imageAlt: "SaaS knowledge sources flowing into an AI knowledge hub",
  },
];

export function RevenueFeaturesSectionBackup() {
  return (
    <section className="relative isolate mt-2 font-sans md:mt-6">
      <div className="relative mt-8 w-full">
        <div
          className="relative z-10 hidden w-full lg:block"
          style={{ height: `calc(${REVENUE_STEPS.length * 100}vh + 8rem)` }}
        >
          {REVENUE_STEPS.map((card, index) => (
            <div
              key={card.title}
              className="sticky top-0 flex h-screen w-full items-center justify-center px-6 py-8"
              style={{ zIndex: index + 1 }}
            >
              <div className="flex h-[460px] w-full max-w-[1120px] overflow-hidden rounded-2xl border border-[var(--accent-minimal)] bg-[var(--background)] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.15)]">
                <div className="flex flex-[1.16] flex-col justify-center p-10 xl:p-14">
                  <div className="mb-4 flex items-center gap-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--foreground)]/45 md:text-xs">
                    <span>{card.step}</span>
                    <div className="h-px w-8 bg-[var(--foreground)]/16" />
                    <span>{card.subtitle}</span>
                  </div>
                  <h3 className="text-2xl font-semibold leading-[1.2] text-[var(--foreground)] md:text-3xl lg:text-[2.15rem]">
                    {card.title}
                  </h3>
                  <p className="mt-4 max-w-[42ch] text-[0.98rem] leading-relaxed text-[var(--foreground)]/72">
                    {card.description}
                  </p>
                  <button
                    type="button"
                    className="mt-8 w-max rounded-lg bg-black px-8 py-3.5 text-base font-medium text-white transition-all duration-200 hover:scale-105 hover:bg-zinc-800 active:scale-95"
                  >
                    {card.buttonText}
                  </button>
                </div>

                <div className="relative hidden flex-1 md:block">
                  <Image
                    src={card.imageSrc}
                    alt={card.imageAlt}
                    fill
                    sizes="(min-width: 1024px) 44vw, 0vw"
                    className="object-cover object-center"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <ul className="relative z-10 mt-10 list-none space-y-5 p-0 lg:hidden">
          {REVENUE_STEPS.map((card) => (
            <li
              key={card.title}
              className="overflow-hidden rounded-2xl border border-[var(--accent-minimal)] bg-[var(--background)] shadow-[0_20px_50px_-30px_rgba(15,23,42,0.35)]"
            >
              <div className="relative h-52 w-full">
                <Image
                  src={card.imageSrc}
                  alt={card.imageAlt}
                  fill
                  sizes="100vw"
                  className="object-cover object-center"
                />
              </div>
              <div className="p-6">
                <div className="mb-3 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--foreground)]/45">
                  <span>{card.step}</span>
                  <div className="h-px w-7 bg-[var(--foreground)]/16" />
                  <span>{card.subtitle}</span>
                </div>
                <h3 className="text-[1.05rem] font-semibold text-[var(--foreground)]">{card.title}</h3>
                <p className="mt-2 text-[0.93rem] leading-relaxed text-[var(--foreground)]/70">
                  {card.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
