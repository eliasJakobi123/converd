/** Blinking red indicator for unresolved Knowledge / agent alerts. */
export function KnowledgeAlertBlinkDot() {
  return (
    <span
      className="converd-alert-blink-dot inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-red-600"
      aria-hidden
    />
  );
}
