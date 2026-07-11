module.exports = {
  dependency: {
    platforms: {
      android: {
        cmakeListsPath: 'android/CMakeLists.txt',
      },
      // No iOS native code exists at all for this package — Sunmi's PrinterX
      // SDK is Android-only, and none of this package's *.nitro.ts specs
      // declare an `ios:` platform, so nitrogen emits zero iOS output.
      ios: null,
    },
  },
};
