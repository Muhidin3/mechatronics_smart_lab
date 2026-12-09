/**
 * The camera reports the same QR code many times per second while it is in view.
 * This filter lets a code through once, then ignores it until `windowMs` has passed
 * without seeing it again.
 */
export function createScanDebouncer(windowMs = 1500, now: () => number = Date.now) {
  const lastSeen = new Map<string, number>();
  return (code: string): boolean => {
    const t = now();
    const prev = lastSeen.get(code);
    lastSeen.set(code, t);
    return prev === undefined || t - prev > windowMs;
  };
}
