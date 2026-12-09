import { Stack } from 'expo-router';

export default function LoansStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Active loans' }} />
    </Stack>
  );
}
