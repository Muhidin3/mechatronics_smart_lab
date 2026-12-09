import { Stack } from 'expo-router';

export default function ItemsStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Items' }} />
      <Stack.Screen name="[id]" options={{ title: 'Item' }} />
    </Stack>
  );
}
