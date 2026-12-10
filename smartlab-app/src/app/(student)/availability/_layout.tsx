import { Stack } from 'expo-router';

export default function AvailabilityStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Availability' }} />
      <Stack.Screen name="[id]" options={{ title: 'Item' }} />
      <Stack.Screen name="review" options={{ title: 'Your request' }} />
    </Stack>
  );
}
