import Image from "next/image";
import Link from "next/link";

export function AuthMarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-full w-full max-w-none flex-1 flex-col overflow-hidden bg-white">
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(180deg,#7dd3fc_0%,#ffffff_54%,#ffffff_86%,#ffffff_100%)] marketing-hero-gradient-fade-in"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 z-[1] opacity-[0.28] [background-image:radial-gradient(color-mix(in_srgb,var(--foreground)_9%,transparent)_1px,transparent_1px)] [background-size:20px_20px]"
        aria-hidden
      />

      <Link
        href="/"
        className="relative z-[2] inline-flex w-fit shrink-0 p-5 transition-opacity hover:opacity-85 sm:p-6 sm:pt-6 md:p-7"
        aria-label="Converd home"
      >
        <Image
          src="/logo.png"
          alt=""
          width={240}
          height={240}
          className="hero-rise h-10 w-auto object-contain object-left sm:h-11"
          priority
        />
      </Link>

      <div className="relative z-[2] flex min-h-0 flex-1 flex-col items-center justify-center px-6 pb-16 pt-2 sm:px-8">
        {children}
      </div>
    </div>
  );
}
