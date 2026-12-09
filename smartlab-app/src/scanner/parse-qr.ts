/**
 * Turns the raw text of a scanned QR code into something the app understands.
 *
 * Item labels are printed by us as `SL:ITEM:<asset tag>`, e.g. `SL:ITEM:ESP32-0007`.
 *
 * AAU ID cards: the exact text in the card's QR code is NOT known yet.
 * TODO (week 1): scan 10–20 real AAU ID cards, write down the exact text, and replace
 * STUDENT_PATTERNS below so only real ID card codes are accepted.
 * For now we accept the common file number form (e.g. `UGR/1234/15`) and, as a fallback,
 * any short plain code that is not a URL or an item label.
 */

export type ScanResult =
  | { kind: 'student'; fileNumber: string }
  | { kind: 'item'; assetTag: string }
  | { kind: 'unknown'; raw: string };

export const ITEM_PREFIX = 'SL:ITEM:';

const ASSET_TAG = /^[A-Z0-9][A-Z0-9-]{1,31}$/;

const STUDENT_PATTERNS: RegExp[] = [
  // File number such as UGR/1234/15, GSR/0123/16, ETR/1234/12 (possibly embedded in longer text).
  /\b([A-Z]{2,4}\/\d{3,6}\/\d{2})\b/,
];

// Temporary fallback until the real card format is confirmed. Set to false once STUDENT_PATTERNS is final.
const ACCEPT_UNRECOGNISED_AS_STUDENT = true;
const FALLBACK_STUDENT = /^[A-Za-z0-9/\-_.]{4,40}$/;

export function parseQr(raw: string): ScanResult {
  const text = raw.trim();

  if (text.toUpperCase().startsWith(ITEM_PREFIX)) {
    const tag = text.slice(ITEM_PREFIX.length).trim().toUpperCase();
    return ASSET_TAG.test(tag) ? { kind: 'item', assetTag: tag } : { kind: 'unknown', raw: text };
  }

  for (const pattern of STUDENT_PATTERNS) {
    const m = text.toUpperCase().match(pattern);
    if (m) return { kind: 'student', fileNumber: m[1] };
  }

  if (ACCEPT_UNRECOGNISED_AS_STUDENT && FALLBACK_STUDENT.test(text) && !/^https?:/i.test(text)) {
    return { kind: 'student', fileNumber: text };
  }

  return { kind: 'unknown', raw: text };
}

/** For typed-in codes when a label is damaged: accepts a bare asset tag or a full label. */
export function parseManualItem(input: string): string | null {
  const t = input.trim().toUpperCase();
  const tag = t.startsWith(ITEM_PREFIX) ? t.slice(ITEM_PREFIX.length) : t;
  return ASSET_TAG.test(tag) ? tag : null;
}

/** Text to print in an item's QR label. */
export function itemLabelText(assetTag: string): string {
  return ITEM_PREFIX + assetTag.toUpperCase();
}
