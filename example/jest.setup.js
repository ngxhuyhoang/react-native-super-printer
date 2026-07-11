/**
 * `__tests__/App.test.tsx` renders the real `App` component under Jest (no real native
 * runtime), to smoke-test that every linked `@super-printer/*` package's workspace link +
 * module resolution actually work — not to exercise real native calls (that's what the
 * on-device buttons in the example app itself are for). `@super-printer/sunmi`'s iOS accessor
 * is a `PlatformNotSupportedError` stub that never imports `react-native-nitro-modules`, so it
 * was harmless here — but `@super-printer/system-print` is a real implementation on both
 * platforms, so its accessor imports `react-native-nitro-modules` for real, which eagerly hits
 * `TurboModuleRegistry.getEnforcing('NitroModules')` at import time and throws outside a real
 * app. Mock it globally so any future both-platform native package's smoke-test button doesn't
 * hit this again.
 */
jest.mock('react-native-nitro-modules', () => ({
  NitroModules: {
    createHybridObject: jest.fn(() => ({})),
  },
}));
