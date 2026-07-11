# CLAUDE.md — `example`

This file provides guidance to Claude Code when working with files under `example/`. See the root `CLAUDE.md`
for repo-wide architecture and commands.

Real React Native app (Android + iOS native projects), scaffolded with `@react-native-community/cli init`
(not `create-react-native-library`, which pairs an example with one specific library — this app consumes
*every* `@super-printer/*` package from one place). Bundle id / Android applicationId is `vn.superprinter.app`
(deliberately non-`com.*`, to catch nitrogen's `com.margelo.nitro.*`-prefix autolinking assumptions early —
see nitro issue #1294). Private, unpublished (`"name": "example"`, matches Changesets' ignore list).

- `metro.config.js` uses `react-native-monorepo-config`'s `withMetroConfig({root, dirname, conditions})` —
  `conditions` must list **every** installed package's `<slug>-source` export condition (currently
  `super-printer-core-source`, `super-printer-escpos-source`, `super-printer-hooks-source`,
  `super-printer-sunmi-source`, `super-printer-system-print-source`, `super-printer-tcp-source`, and
  `super-printer-tspl-source`); add the new one whenever a package is wired in here. Note a package's `/hooks`
  subpath (e.g. `@super-printer/sunmi/hooks`) reuses that package's own `-source` condition — it does not need
  a separate entry.
- `react-native.config.js` exists (added once `@super-printer/sunmi`, the first package with actual native
  Android code, was wired in) — declares `platforms: { ios: null }` for `@super-printer/sunmi` since it ships
  zero iOS native code and has no podspec, keeping CocoaPods autolinking from looking for one.
  `@super-printer/system-print` and `@super-printer/tcp` need **no** entry here — both ship real native code on
  both platforms with a real podspec, so default RN CLI autolinking discovers them without help; this file
  only ever carries platform-exclusion overrides.
- **Yarn's full hoisting (`nmHoistingLimits` unset, see root `CLAUDE.md`) leaves `example/` with no local
  `node_modules` at all** — everything lives at the repo root. The RN CLI's Android templates hardcode
  `example/node_modules`-relative paths that assume a non-hoisted layout and silently break under this repo's
  hoisting: `android/settings.gradle`'s `includeBuild(...)` needed `../../node_modules/...` instead of the
  template's `../node_modules/...` (one extra `../`, since it's relative to `android/`, not `android/app/`),
  and `android/app/build.gradle`'s `react { }` block needed explicit `reactNativeDir`/`codegenDir`/`cliFile`
  overrides pointed at `../../../node_modules/...` (the react-native-gradle-plugin's own default resolves
  relative to `example/`, i.e. `../../` from `app/`, which doesn't exist here either). Both are fixed in place
  now; if a future `react-native upgrade` or template regen reintroduces the stock relative paths, Android
  builds fail immediately with a "No such file or directory" pointing at the missing `example/node_modules/...`
  path — the fix is always "add one more `../` to reach the real (repo-root) `node_modules`," the same lesson
  as the react-duplicate-instance issue below, just for Gradle's own path resolution instead of Node's.
- **Hoisting-based package managers can silently create two different `react` instances** (confirmed the hard
  way, originally under pnpm — the lesson is about hoisting algorithms in general, not pnpm specifically, and
  carries over unchanged to Yarn's `node-modules` linker): `example` originally pinned `"react": "19.2.3"`
  exactly (the RN CLI template default) while `apps/docs` wants `"react": "^19.2.7"` — since these didn't
  overlap enough for the linker to hoist one shared copy, `example` got its own nested `react@19.2.3`, and
  `react-test-renderer` (hoisted to root) got a *different* nested `react@19.2.3` copy — two physically
  distinct module instances, same version number. Result: `useState` returned `null` inside Jest ("Cannot read
  properties of null (reading 'useState')"), because Node's module cache keys on resolved file path, not
  content — two hardlinked-but-differently-pathed copies of identical code are still two separate module
  instances to React's singleton dispatcher. Fix (currently in place — verify it hasn't regressed whenever
  either `react` range changes): `example`'s `react`/`react-test-renderer` are widened to `^19.2.3`, which
  overlaps `apps/docs`'s `^19.2.7` (both accept ≥19.2.7, <20.0.0), so a single copy hoists for both — under
  pnpm `hoisted` and equally under Yarn's `node-modules` linker with its default hoisting. If a "hook called
  outside a component" / null-hook error shows up in a package's tests after adding a dependency, suspect this
  before anything else — check `ls <pkg>/node_modules/react` and root `node_modules/*/node_modules/react` for
  duplicates; this check is identical regardless of which linker produced the tree.
- `App.tsx` smoke-tests `@super-printer/core`'s `Printer` facade against an in-memory fake `PrinterConnection`,
  plus a second button (rendered on both platforms, not gated) exercising `@super-printer/sunmi`'s
  `SunmiConnection` against the real native module (`connect`/`isConnected`/`disconnect`) — since sunmi is
  Android-only, this surfaces the expected `PlatformNotSupportedError` on iOS instead of being hidden. A third
  button exercises `@super-printer/system-print`'s `SystemPrinter.printHtml()` — both platforms are genuinely
  supported here, so there's no expected-error path, just confirming the native print sheet/dialog appears. A
  fourth button exercises `@super-printer/tcp`'s `TcpPrinterConnection` against a real socket (host picked by
  `Platform.OS`: `10.0.2.2` for the Android emulator, `127.0.0.1` for the iOS Simulator — both reach the host
  machine), writing two payloads over the same connection: one built by `@super-printer/escpos`'s
  `EscPosBuilder`, one by `@super-printer/tspl`'s `TsplBuilder` — both pure-TS protocol packages have no native
  surface of their own to prove on-device, so they ride this button rather than getting one each. Run
  `example/scripts/fake-printer-server.js` on the host first to have something on the other end. Per standing
  user preference, this button is verified by real Gradle/Xcode compilation and `yarn typecheck` only — do not
  boot an emulator/simulator or launch the app to actually tap it unless explicitly asked. Extend this pattern
  as further packages land.
- Below the four smoke-test buttons, two components demonstrate `@super-printer/hooks`/`@super-printer/*/hooks`
  — the first hook usage in this app beyond `useState`, and the first case where a `<Button onPress>` handler
  isn't enough: React hooks must be called at component top level, so these are separate child components
  (`UsePrinterHooksDemo`, `SunmiDiscoveryHooksDemo`), not more inline handlers on `App` itself.
  `UsePrinterHooksDemo` memoizes one `TcpPrinterConnection` and drives it via `usePrinter()`'s `status`/
  `connect`/`disconnect`, with Connect/Write/Disconnect buttons enabled/disabled by that status.
  `SunmiDiscoveryHooksDemo` calls `useSunmiPrinterDiscovery()` with **no button at all** — discovery starts on
  mount and is always-on reactive state, unlike every button-driven demo above it, which is itself the point
  being demonstrated. Both still push into the same shared `log` panel (via a `useEffect` keyed on their
  hook's state, calling an `appendLog` callback passed down from `App`) so it stays the audit trail for every
  demo in this file, even though the hooks' own live state is now also rendered inline.
