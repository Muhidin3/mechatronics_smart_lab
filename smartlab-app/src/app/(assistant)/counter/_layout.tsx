import { Stack } from 'expo-router';

export default function CounterStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Dashboard' }} />
      <Stack.Screen name="checkout" options={{ title: 'Checkout · scan ID' }} />
      <Stack.Screen name="cart" options={{ title: 'Checkout · items' }} />
      <Stack.Screen name="small-items" options={{ title: 'Add small items', presentation: 'modal' }} />
      <Stack.Screen name="confirm" options={{ title: 'Confirm checkout' }} />
      <Stack.Screen name="done" options={{ title: 'Done', headerBackVisible: false, gestureEnabled: false }} />
      <Stack.Screen name="return" options={{ title: 'Return items' }} />
      <Stack.Screen name="register" options={{ title: 'Register student' }} />
    </Stack>
  );
}
