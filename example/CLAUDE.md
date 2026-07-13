# CLAUDE.md — `example`

This file provides guidance to Claude Code when working with files under `example/`. See the root `CLAUDE.md`
for repo-wide architecture and commands.

Real React Native app (Android + iOS native projects), scaffolded with `@react-native-community/cli init`
(not `create-react-native-library`, which pairs an example with one specific library — this app consumes
*every* `@super-printer/*` package from one place). Bundle id / Android applicationId is `vn.superprinter.app`
(deliberately non-`com.*`, to catch nitrogen's `com.margelo.nitro.*`-prefix autolinking assumptions early —
see nitro issue #1294). Private, unpublished (`"name": "example"`, matches Changesets' ignore list).

- `metro.config.js` uses `react-native-monorepo-config`'s `withMetroConfig({root, dirname, conditions})` —
  `conditions` must list **every** installed package's `<slug>-source` export condition (currently just
  `super-printer-sunmi-source`); add a new one whenever another package is wired in here. Note a package's
  `/hooks` subpath (e.g. `@super-printer/sunmi/hooks`) reuses that package's own `-source` condition — it does
  not need a separate entry.
- `react-native.config.js` exists (added once `@super-printer/sunmi`, the first package with actual native
  Android code, was wired in) — declares `platforms: { ios: null }` for `@super-printer/sunmi` since it ships
  zero iOS native code and has no podspec, keeping CocoaPods autolinking from looking for one. A future
  both-platform package with a real podspec would need **no** entry here — default RN CLI autolinking
  discovers those without help; this file only ever carries platform-exclusion overrides.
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
- `app.tsx` has no `@super-printer/core`-facade smoke test any more (that package, and the `Printer` wrapper
  class it provided, no longer exist), no `SunmiConnection`-based one either — that class was removed from
  `@super-printer/sunmi` entirely (see root `CLAUDE.md`); `SunmiPrinter` is now this package's only API — and
  no `@super-printer/system-print` smoke test either, now that the package itself has been removed from the
  monorepo entirely (see root `CLAUDE.md`'s "Current build status"). `SunmiDefaultPrinterDemo` and
  `SunmiDiscoveryHooksDemo` (both below) are the two smoke tests in this file. Per standing user preference,
  this is verified by real Gradle/Xcode compilation and `yarn typecheck` only — do not boot an
  emulator/simulator or launch the app to actually tap it unless explicitly asked. Extend this pattern as
  further packages land.
- `SunmiDefaultPrinterDemo` covers the one-liner path: `useSunmiPrinter()` for the label, and a button whose
  `onPress` `await`s `SunmiPrinter.getDefaultPrinter()` before printing (in a `try/catch` — that call *rejects*
  on iOS and on timeout, unlike the hook, which surfaces the same condition as `error` state). **Keeping it
  mounted alongside `SunmiDiscoveryHooksDemo` is the entire point, not incidental**: the Sunmi SDK keeps a
  single listener field and silently overwrites it, so two independent discovery consumers used to clobber each
  other (see root `CLAUDE.md`'s Sunmi discovery invariants). They now share one native listener via
  `packages/sunmi/src/internal/discovery-hub.ts` — if that ever regresses, this app is where it shows up: the
  discovery demo's log line freezes the moment the `getDefaultPrinter()` button is pressed. Don't "tidy" one of
  the two demos away.
- `SunmiDiscoveryHooksDemo` is the multi-printer/hot-plug demo and the app's only `discover()` coverage. It
  calls `useSunmiPrinterDiscovery()` with **no button** to start discovery — discovery starts
  on mount and is always-on reactive state. Printing, though, IS gated behind a button ("Print test
  receipt...", disabled until `defaultPrinter` is non-null): calling `printer.transaction(...)` (via
  `SunmiPrinter`'s own line-mode API — `initLine`/`printText`/`feedAndCut`, the only print surface this
  package has left now that its raw ESC/POS/TSPL/ZPL command passthrough has been removed) directly inside the
  discovery callback would re-print every time the callback fires, since Sunmi devices push discovery updates
  in real time — this is the same "don't print inside the discovery callback" pattern the docs site enforces
  (`apps/docs/content/docs/sunmi/usage.mdx`). Since sunmi is Android-only, tapping that button on iOS surfaces
  `defaultPrinter` staying `null` forever (discovery's `error` state carries the
  `SunmiPlatformNotSupportedError` instead) rather than the button ever becoming enabled. Discovery state
  pushes into the shared `log` panel (via a `useEffect` keyed on the hook's state, calling an `appendLog`
  callback passed down from `App`), and the print button's own result appends to that log too, so the panel
  stays the audit trail for everything in this file.
