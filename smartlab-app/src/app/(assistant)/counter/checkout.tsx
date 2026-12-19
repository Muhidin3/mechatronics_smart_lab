import { router } from 'expo-router';

import { StudentScanResult } from '@/components/StudentScanResult';
import { Screen } from '@/components/ui';
import { useCart } from '@/features/checkout/cart-store';
import { useStudentScan } from '@/features/counter/use-student-scan';
import { ScannerView } from '@/scanner/ScannerView';

export default function CheckoutScanStudent() {
  const start = useCart((s) => s.start);
  const { state, onScan, pending } = useStudentScan((lookup) => {
    if (lookup.canBorrow) {
      start(lookup.student, lookup.pendingRequest);
      router.replace('/counter/cart');
    }
  });

  return (
    <Screen scroll>
      <ScannerView
        screen="checkout-student"
        hint="Scan the student's AAU ID card"
        onScan={onScan}
        paused={pending}
        manualPlaceholder="e.g. UGR/1234/15"
      />
      <StudentScanResult state={state} blockedAction />
    </Screen>
  );
}
