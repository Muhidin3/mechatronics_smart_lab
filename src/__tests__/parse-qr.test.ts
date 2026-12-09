import { createScanDebouncer } from '@/scanner/debounce';
import { itemLabelText, parseManualItem, parseQr } from '@/scanner/parse-qr';

describe('parseQr', () => {
  it('reads item labels', () => {
    expect(parseQr('SL:ITEM:ESP32-0007')).toEqual({ kind: 'item', assetTag: 'ESP32-0007' });
    expect(parseQr('  sl:item:ard-0001 ')).toEqual({ kind: 'item', assetTag: 'ARD-0001' });
  });

  it('rejects malformed item labels', () => {
    expect(parseQr('SL:ITEM:').kind).toBe('unknown');
    expect(parseQr('SL:ITEM:has spaces').kind).toBe('unknown');
  });

  it('reads AAU file numbers, also inside longer text', () => {
    expect(parseQr('UGR/1234/15')).toEqual({ kind: 'student', fileNumber: 'UGR/1234/15' });
    expect(parseQr('AAU|ugr/1234/15|Abebe')).toEqual({ kind: 'student', fileNumber: 'UGR/1234/15' });
  });

  it('does not treat URLs as student codes', () => {
    expect(parseQr('https://example.com/x').kind).toBe('unknown');
  });

  it('round-trips label text', () => {
    expect(parseQr(itemLabelText('mm-0002'))).toEqual({ kind: 'item', assetTag: 'MM-0002' });
  });
});

describe('parseManualItem', () => {
  it('accepts a bare tag or a full label', () => {
    expect(parseManualItem('esp32-0001')).toBe('ESP32-0001');
    expect(parseManualItem('SL:ITEM:ESP32-0001')).toBe('ESP32-0001');
    expect(parseManualItem('?')).toBeNull();
  });
});

describe('createScanDebouncer', () => {
  it('lets a code through once per window', () => {
    let t = 0;
    const accept = createScanDebouncer(1500, () => t);
    expect(accept('A')).toBe(true);
    t = 500;
    expect(accept('A')).toBe(false);
    expect(accept('B')).toBe(true);
    t = 1000; // still being seen: window restarts
    expect(accept('A')).toBe(false);
    t = 2600;
    expect(accept('A')).toBe(true);
  });
});
