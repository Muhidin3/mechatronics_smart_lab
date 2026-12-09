import { api } from '@/api';
import type { ScanEvent, ScanScreen } from '@/api/types';

/**
 * Records every scan so the pilot can measure the >= 90% scan success target
 * (architecture doc, section 12). Events are batched and sent in the background; if sending
 * fails they are kept (up to MAX_BUFFER) and retried later. Logging never blocks or breaks
 * the counter.
 */
const FLUSH_AT = 20;
const MAX_BUFFER = 500;

let buffer: ScanEvent[] = [];
let flushing: Promise<void> | null = null;

export function logScan(
  screen: ScanScreen,
  source: ScanEvent['source'],
  kind: ScanEvent['kind'],
  at = new Date(),
) {
  buffer.push({ at: at.toISOString(), screen, source, kind });
  if (buffer.length > MAX_BUFFER) buffer = buffer.slice(-MAX_BUFFER);
  if (buffer.length >= FLUSH_AT) void flushScanLog();
}

export function flushScanLog(): Promise<void> {
  if (flushing) return flushing;
  if (buffer.length === 0) return Promise.resolve();
  const batch = buffer;
  buffer = [];
  flushing = api
    .logScanEvents(batch)
    .catch(() => {
      // Put them back (oldest first) for the next try.
      buffer = [...batch, ...buffer].slice(-MAX_BUFFER);
    })
    .finally(() => {
      flushing = null;
    });
  return flushing;
}

/** For tests. */
export function pendingScanCount() {
  return buffer.length;
}
