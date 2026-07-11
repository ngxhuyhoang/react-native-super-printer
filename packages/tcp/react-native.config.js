module.exports = {
  dependency: {
    platforms: {
      android: {
        cmakeListsPath: 'android/CMakeLists.txt',
      },
      // Unlike @super-printer/sunmi, this package ships real iOS native code (a hand-written
      // podspec + Swift HybridObject) — no `ios: null` exclusion here. Default CocoaPods
      // autolinking discovers the podspec at the package root on its own.
    },
  },
};
