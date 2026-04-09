"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { SimpleIcon } from "simple-icons";
import { MarketingRise } from "@/components/marketing-rise";
import {
  marketingHeroRiseHidden,
  marketingHeroRiseTransition,
  marketingHeroRiseVisible,
} from "@/lib/marketing-rise-motion";
import {
  siCursor,
  siFramer,
  siSquarespace,
  siVercel,
  siWebflow,
  siWix,
  siWordpress,
} from "simple-icons";

type SiItem = { kind: "si"; icon: SimpleIcon; href: string };
type ImgItem = {
  kind: "img";
  name: string;
  src: string;
  href: string;
  imgClassName: string;
};

const INTEGRATION_ITEMS: (SiItem | ImgItem)[] = [
  { kind: "si", icon: siWebflow, href: "https://webflow.com" },
  { kind: "si", icon: siWix, href: "https://www.wix.com" },
  { kind: "si", icon: siCursor, href: "https://cursor.com" },
  {
    kind: "img",
    name: "Lovable",
    src: "https://lovable.dev/favicon.svg",
    href: "https://lovable.dev",
    imgClassName: "h-9 w-9 object-contain",
  },
  { kind: "si", icon: siFramer, href: "https://www.framer.com" },
  { kind: "si", icon: siSquarespace, href: "https://www.squarespace.com" },
  { kind: "si", icon: siWordpress, href: "https://wordpress.org" },
  { kind: "si", icon: siVercel, href: "https://vercel.com" },
];

function SimpleIconMark({ icon }: { icon: SimpleIcon }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="h-8 w-8 shrink-0"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path fill={`#${icon.hex}`} d={icon.path} />
    </svg>
  );
}

const logoTileClassName =
  "flex h-[4.25rem] min-w-[7.5rem] shrink-0 items-center justify-center rounded-2xl border border-[var(--accent-minimal)] bg-[color-mix(in_srgb,var(--background)_88%,white)] px-6 shadow-[0_12px_36px_-28px_rgba(15,23,42,0.28)]";

const listVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.08,
    },
  },
};

const logoItemVariants = {
  hidden: marketingHeroRiseHidden,
  visible: {
    ...marketingHeroRiseVisible,
    transition: marketingHeroRiseTransition,
  },
};

function LogoGlyph({ item }: { item: SiItem | ImgItem }) {
  return item.kind === "si" ? (
    <SimpleIconMark icon={item.icon} />
  ) : (
    <img
      src={item.src}
      alt=""
      className={item.imgClassName}
      loading="lazy"
      decoding="async"
    />
  );
}

function LogoLink({ item }: { item: SiItem | ImgItem }) {
  const label = item.kind === "si" ? item.icon.title : item.name;
  return (
    <a
      href={item.href}
      target="_blank"
      rel="noopener noreferrer"
      className={logoTileClassName}
    >
      <span className="sr-only">{label}</span>
      <LogoGlyph item={item} />
    </a>
  );
}

/** Visual-only clone for the marquee loop (no duplicate tab stops). */
function LogoDecorative({ item }: { item: SiItem | ImgItem }) {
  return (
    <div className={`${logoTileClassName} pointer-events-none select-none`} aria-hidden>
      <LogoGlyph item={item} />
    </div>
  );
}

export function LandingToolsCompatSection() {
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="integrations"
      aria-label="Compatible tools and platforms"
      className="bg-white py-16 md:py-20"
    >
      <div className="mx-auto max-w-6xl px-6">
        <MarketingRise viewportAmount={0.2}>
          <header className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] md:text-[1.75rem]">
              Compatible with the tools you already use
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--foreground)]/65 md:text-base">
              One snippet works across no-code builders, classic CMS, and modern
              dev stacks.
            </p>
          </header>

          {reduceMotion ? (
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3 md:gap-4">
              {INTEGRATION_ITEMS.map((item) => (
                <LogoLink
                  key={item.kind === "si" ? item.icon.slug : item.name}
                  item={item}
                />
              ))}
            </div>
          ) : (
            <motion.div
              className="relative mt-10 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]"
              variants={listVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
            >
              <p className="sr-only">
                Partner and platform logos scroll horizontally in a continuous
                loop.
              </p>
              <div className="integrations-marquee-track flex w-max gap-6 md:gap-8">
                <div className="flex gap-6 md:gap-8">
                  {INTEGRATION_ITEMS.map((item) => (
                    <motion.div
                      key={item.kind === "si" ? item.icon.slug : item.name}
                      variants={logoItemVariants}
                    >
                      <LogoLink item={item} />
                    </motion.div>
                  ))}
                </div>
                <div className="flex gap-6 md:gap-8">
                  {INTEGRATION_ITEMS.map((item) => (
                    <LogoDecorative
                      key={`${item.kind === "si" ? item.icon.slug : item.name}-dup`}
                      item={item}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </MarketingRise>
      </div>
    </section>
  );
}
