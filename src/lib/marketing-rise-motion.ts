/** Matches `hero-rise` in `globals.css` (marketing hero headline). */
export const marketingHeroRiseEase = [0.16, 1, 0.3, 1] as const;

export const marketingHeroRiseTransition = {
  duration: 0.85,
  ease: marketingHeroRiseEase,
} as const;

/** Slightly slower rise used on marketing sections (pricing, FAQ, CTA, etc.). */
export const marketingHeroRiseSlowTransition = {
  ...marketingHeroRiseTransition,
  duration: 1.12,
} as const;

export const marketingHeroRiseHidden = {
  opacity: 0,
  y: 18,
  filter: "blur(6px)",
} as const;

export const marketingHeroRiseVisible = {
  opacity: 1,
  y: 0,
  filter: "blur(0px)",
} as const;
