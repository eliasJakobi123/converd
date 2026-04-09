"use client";

const PRESETS = [
  "#fffffc",
  "#0a0a0a",
  "#1e3a5f",
] as const;

type AccentColorPickerProps = {
  value: string;
  onChange: (hex: string) => void;
};

export function AccentColorPicker({ value, onChange }: AccentColorPickerProps) {
  const normalizedValue = value.toLowerCase();

  return (
    <div className="flex min-w-0 w-full max-w-md flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {PRESETS.map((hex) => {
          const active = hex.toLowerCase() === normalizedValue;
          return (
            <button
              key={hex}
              type="button"
              title={hex}
              onClick={() => onChange(hex)}
              className={`h-7 w-7 shrink-0 rounded-[8px] border transition-[transform,box-shadow] hover:scale-110 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--foreground)]/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] ${
                active
                  ? "border-[var(--button)] ring-2 ring-[var(--button)] ring-offset-2 ring-offset-[var(--background)]"
                  : "border-[var(--accent-minimal)] ring-1 ring-[var(--foreground)]/[0.06]"
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
        <label
          title="Custom color"
          className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border border-dashed border-[var(--foreground)]/20 bg-[var(--background)] transition-colors hover:border-[var(--foreground)]/40"
        >
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 16 16"
            fill="currentColor"
            className="h-3.5 w-3.5 text-[var(--foreground)]/72"
          >
            <path d="M14.325 1.675a2.304 2.304 0 0 0-3.258 0L3.32 9.422a1.5 1.5 0 0 0-.385.655l-.902 3.157a.5.5 0 0 0 .613.613l3.157-.902a1.5 1.5 0 0 0 .655-.385l7.747-7.747a2.304 2.304 0 0 0 0-3.258ZM5.75 11.5l-2-2L10.94 2.31l2 2L5.75 11.5Z" />
          </svg>
        </label>
      </div>
    </div>
  );
}
