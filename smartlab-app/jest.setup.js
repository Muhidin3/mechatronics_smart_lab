jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// jest-expo stubs native modules; use Node's real UUID generator so idempotency keys are unique in tests.
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));
