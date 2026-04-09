import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  LANDING_HERO_VARIANT_COOKIE,
  LANDING_HERO_VARIANT_HEADER,
  type LandingHeroVariant,
} from "@/lib/landing-hero-variant";

function pickVariant(): LandingHeroVariant {
  return Math.random() < 0.5 ? "2" : "3";
}

export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname !== "/") {
    return NextResponse.next();
  }

  const existing = request.cookies.get(LANDING_HERO_VARIANT_COOKIE)?.value;
  const variant: LandingHeroVariant =
    existing === "2" || existing === "3" ? existing : pickVariant();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(LANDING_HERO_VARIANT_HEADER, variant);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  if (existing !== "2" && existing !== "3") {
    response.cookies.set(LANDING_HERO_VARIANT_COOKIE, variant, {
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  matcher: ["/"],
};
