export const LANDING_HERO_VARIANT_HEADER = "x-converd-hero-variant";
export const LANDING_HERO_VARIANT_COOKIE = "converd-hero-variant";

export type LandingHeroVariant = "2" | "3";

export function parseLandingHeroVariant(
  value: string | null | undefined,
): LandingHeroVariant {
  return value === "3" ? "3" : "2";
}
