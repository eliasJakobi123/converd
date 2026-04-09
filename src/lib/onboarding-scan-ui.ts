/** Max duration of the visual “scanning” checklist animation (onboarding + add company). */
export const SCAN_PHASE_MAX_MS = 10_000;

/** Max time to wait for `/api/site-scrape` after the checklist (matches route `maxDuration`). */
export const SITE_CRAWL_MAX_WAIT_MS = 300_000;

const MIN_STEP_MS = 280;

/**
 * Per-step delays in ms that sum to `totalMs`, with random variation per step.
 * Weights use a wide range so some checklist rows feel quick and others linger (more natural than even splits).
 */
export function computeScanStepDelays(stepCount: number, totalMs: number): number[] {
  if (stepCount <= 0) return [];
  const raw = Array.from({ length: stepCount }, () => {
    const w = 0.22 + Math.random() * 1.68;
    const jitter = 0.88 + Math.random() * 0.24;
    return w * jitter;
  });
  const s = raw.reduce((a, b) => a + b, 0);
  const scaled = raw.map((r) => Math.max(MIN_STEP_MS, Math.round((r / s) * totalMs)));
  let diff = totalMs - scaled.reduce((a, b) => a + b, 0);
  const out = [...scaled];
  const last = out.length - 1;
  out[last] = Math.max(MIN_STEP_MS, out[last] + diff);
  return out;
}
