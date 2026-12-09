import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { api, errorMessage, isApiError, StudentLookup } from '@/api';
import { feedback } from '@/lib/feedback';
import { ScanResult } from '@/scanner/parse-qr';

export type StudentScanState =
  | { status: 'idle' }
  | { status: 'wrong-code'; message: string }
  | { status: 'not-registered'; fileNumber: string }
  | { status: 'error'; message: string }
  | { status: 'found'; lookup: StudentLookup };

/** Shared by the checkout and return screens: scan an ID card and look the student up. */
export function useStudentScan(onFound?: (lookup: StudentLookup) => void) {
  const [state, setState] = useState<StudentScanState>({ status: 'idle' });

  const lookup = useMutation({
    mutationFn: (fileNumber: string) => api.getStudentByFile(fileNumber),
    onSuccess: (data) => {
      feedback.success();
      setState({ status: 'found', lookup: data });
      onFound?.(data);
    },
    onError: (err, fileNumber) => {
      feedback.error();
      setState(
        isApiError(err, 'STUDENT_NOT_FOUND')
          ? { status: 'not-registered', fileNumber }
          : { status: 'error', message: errorMessage(err) },
      );
    },
  });

  const onScan = (r: ScanResult) => {
    if (lookup.isPending) return;
    if (r.kind === 'student') {
      lookup.mutate(r.fileNumber);
    } else {
      feedback.error();
      setState({
        status: 'wrong-code',
        message: r.kind === 'item' ? 'That is an item label. Scan the student ID card first.' : 'This QR code is not an AAU ID card.',
      });
    }
  };

  return { state, onScan, pending: lookup.isPending, reset: () => setState({ status: 'idle' }) };
}
