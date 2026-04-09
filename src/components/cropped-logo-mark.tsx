"use client";

import Image from "next/image";
import type { CSSProperties } from "react";

/** Full mark visible; frame only sets layout size. */
export function CroppedLogoMark({
  className,
  animationClassName,
  animationStyle,
  alt = "",
}: {
  className: string;
  animationClassName?: string;
  animationStyle?: CSSProperties;
  alt?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden ${animationClassName ?? ""} ${className}`}
      style={animationStyle}
    >
      <Image
        src="/logo.png"
        alt={alt}
        fill
        className="object-contain object-center"
        sizes="320px"
        priority
      />
    </div>
  );
}
