import { Stack } from 'expo-router';

export default function RequestsStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Borrow requests' }} />
    </Stack>
  );
}
