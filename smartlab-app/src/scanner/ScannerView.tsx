import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ScanScreen } from '@/api/types';
import { Button, Text, TextField } from '@/components/ui';
import { logScan } from '@/lib/scan-log';
import { radius, space, useColors } from '@/theme';

import { createScanDebouncer } from './debounce';
import { parseQr, ScanResult } from './parse-qr';

type Props = {
  /** Called once per new code (repeats of the same code within 1.5 s are ignored). */
  onScan: (result: ScanResult) => void;
  /** Pause scanning, e.g. while a request is running. */
  paused?: boolean;
  /** Short instruction shown over the camera. */
  hint: string;
  height?: number;
  /** Placeholder for the manual entry field. */
  manualPlaceholder: string;
  /** Turns typed text into a scan result. Defaults to the QR parser. */
  parseManual?: (text: string) => ScanResult;
  /** Where the scan happened, for the scan success log. */
  screen: ScanScreen;
};

export function ScannerView({ onScan, paused, hint, height = 260, manualPlaceholder, parseManual, screen }: Props) {
  const c = useColors();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualText, setManualText] = useState('');
  const focused = useIsFocused();
  const frameSize = Math.min(180, height - 64);
  const accept = useMemo(() => createScanDebouncer(1500), []);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const submitManual = () => {
    const text = manualText.trim();
    if (!text || pausedRef.current) return;
    const result = parseManual ? parseManual(text) : parseQr(text);
    logScan(screen, 'manual', result.kind);
    onScan(result);
    setManualText('');
  };

  const manual = manualOpen ? (
    <View style={{ gap: space.sm }}>
      <TextField
        label="Type the code"
        placeholder={manualPlaceholder}
        value={manualText}
        onChangeText={setManualText}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={submitManual}
      />
      <Button title="Use this code" onPress={submitManual} disabled={!manualText.trim() || paused} />
    </View>
  ) : (
    <Button title="Type code instead" variant="ghost" onPress={() => setManualOpen(true)} />
  );

  if (!permission) return <View style={{ height }} />;

  if (!permission.granted) {
    return (
      <View style={{ gap: space.md }}>
        <View style={[styles.box, { height, backgroundColor: c.surfaceAlt, padding: space.lg }]}>
          <Ionicons name="scan" color={c.textMuted} size={40} />
          <Text variant="heading" style={{ textAlign: 'center' }}>
            Camera access is needed to scan QR codes
          </Text>
          {permission.canAskAgain ? (
            <Button title="Allow camera" onPress={requestPermission} />
          ) : (
            <Text variant="muted" style={{ textAlign: 'center' }}>
              Enable the camera for SmartLab in the phone settings, or type codes below.
            </Text>
          )}
        </View>
        {manual}
      </View>
    );
  }

  return (
    <View style={{ gap: space.sm }}>
      <View style={[styles.box, { height }]}>
        {focused ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={(r) => {
              if (pausedRef.current) return;
              if (!accept(r.data)) return;
              const result = parseQr(r.data);
              logScan(screen, 'camera', result.kind);
              onScan(result);
            }}
          />
        ) : null}
        <View pointerEvents="none" style={{ width: frameSize, height: frameSize, marginBottom: 36 }}>
          <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: radius.lg }]} />
          <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: radius.lg }]} />
          <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: radius.lg }]} />
          <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: radius.lg }]} />
        </View>
        <View style={styles.hint}>
          <Text style={{ color: '#fff', fontWeight: '500' }}>{paused ? 'Checking…' : hint}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={torch ? 'Turn torch off' : 'Turn torch on'}
          onPress={() => setTorch((t) => !t)}
          style={[styles.torch, { backgroundColor: torch ? '#fff' : 'rgba(0,0,0,0.72)' }]}>
          <Text style={{ color: torch ? '#000' : '#fff', fontWeight: '500' }}>{torch ? 'Torch on' : 'Torch'}</Text>
        </Pressable>
      </View>
      {manual}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
  },
  corner: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderColor: '#fff',
  },
  hint: {
    position: 'absolute',
    bottom: space.md,
    backgroundColor: 'rgba(0,0,0,0.72)',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.sm,
  },
  torch: {
    position: 'absolute',
    minHeight: 48,
    justifyContent: 'center',
    top: space.md,
    right: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
  },
});
