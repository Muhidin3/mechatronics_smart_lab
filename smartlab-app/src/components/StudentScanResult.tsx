import { router } from 'expo-router';

import { LoanCard } from '@/components/LoanCard';
import { Banner, Button, Text } from '@/components/ui';
import { StudentScanState } from '@/features/counter/use-student-scan';

/** Messages shown under the scanner for the non-happy outcomes of an ID scan. */
export function StudentScanResult({ state, blockedAction }: { state: StudentScanState; blockedAction?: boolean }) {
  switch (state.status) {
    case 'wrong-code':
      return <Banner tone="warning" title={state.message} />;
    case 'error':
      return <Banner tone="danger" title={state.message} />;
    case 'not-registered':
      return (
        <Banner tone="warning" title="Student not registered">
          <Text variant="small">ID code: {state.fileNumber}</Text>
          <Button
            title="Register this student"
            onPress={() => router.push({ pathname: '/counter/register', params: { fileNumber: state.fileNumber } })}
          />
        </Banner>
      );
    case 'found':
      if (!blockedAction || state.lookup.canBorrow || !state.lookup.openLoan) return null;
      return (
        <>
          <Banner tone="danger" title={`Blocked: ${state.lookup.student.fullName} has unreturned items`}>
            <Text variant="small">They must return everything before borrowing again.</Text>
            <Button title="Start a return instead" variant="secondary" onPress={() => router.replace('/counter/return')} />
          </Banner>
          <LoanCard loan={state.lookup.openLoan} />
        </>
      );
    default:
      return null;
  }
}
