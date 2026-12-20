import { randomUUID } from 'expo-crypto';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

import { api, NoteSchema } from '@/api';

export async function pickPdf() {
  const result = await getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, base64: true });
  if (result.canceled) return;
  const asset = result.assets[0];
  if ((asset.size ?? 0) > 2 * 1024 * 1024) throw new Error('Too large');
  const base64 = Platform.OS === 'web' ? asset.base64?.split(',').pop() : await new File(asset.uri).base64();
  return NoteSchema.parse({ kind: 'pdf', name: asset.name, base64 });
}

export async function openPdf(id: string) {
  const note = await api.getNote(id);
  if (note.kind !== 'pdf') throw new Error('Missing attachment');
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = 'data:application/pdf;base64,' + note.base64;
    link.download = 'concept-note.pdf';
    link.click();
    return;
  }
  const file = new File(Paths.cache, 'concept-' + randomUUID() + '.pdf');
  await file.write(note.base64, { encoding: 'base64' });
  if (await file.canPreview()) {
    await file.preview();
    return;
  }
  await shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
