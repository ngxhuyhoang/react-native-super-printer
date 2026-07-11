module.exports = {
  dependencies: {
    '@super-printer/sunmi': {
      platforms: {
        // @super-printer/sunmi ships zero iOS native code (Sunmi's PrinterX SDK is
        // Android-only) and has no podspec — explicitly declaring `ios: null` keeps
        // CocoaPods autolinking from looking for one.
        ios: null,
      },
    },
  },
};
