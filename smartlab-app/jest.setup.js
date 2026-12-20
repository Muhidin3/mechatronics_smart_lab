jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// jest-expo stubs native modules; use Node's real UUID generator so idempotency keys are unique in tests.
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));

// Keep the real screen tree while skipping the native animation runtime in Jest.
function mockAnimations() {
  const entry = { duration: () => ({ reduceMotion: () => undefined }) };
  return {
    __esModule: true,
    default: { View: require('react-native').View },
    FadeInDown: entry,
    FadeInRight: entry,
    ReduceMotion: { System: 'system' },
  };
}
jest.mock('react-native-reanimated', () => mockAnimations());
jest.mock('react-native-reanimated/mock', () => mockAnimations());
