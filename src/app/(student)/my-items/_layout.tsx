import { Stack } from 'expo-router';

export default function MyItemsStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'My items' }} />
    </Stack>
  );
}
