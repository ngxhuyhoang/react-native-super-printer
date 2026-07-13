# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`react-native-super-printer` is a React Native printing library (Android + iOS) for Sunmi's own Android POS
hardware (thermal receipts and canvas/label printing, via its native PrinterX SDK) — and, planned, Bluetooth
Classic / Bluetooth LE for other printer brands.

It is a **Yarn v4 (Berry) workspace monorepo of many small packages** under the `@super-printer/*` scope, in
the same scoped-multi-package style as `@react-navigation/*` and `@react-native-firebase/*`: one native package
per transport, each a fully independent leaf with no shared runtime package between them — so an app only ever
compiles native code and carries runtime permissions for the transport(s) it actually installs. Native modules
use **Nitro Modules** (`react-native-nitro-modules` + `nitrogen`), not classic TurboModules.

**Current build status**: `packages/sunmi`, the `apps/docs` documentation site (Fumadocs), and the shared
`example` RN app exist. Everything else described below (`ble`, `bluetooth-classic`) is the target
architecture, not yet implemented — check `packages/`, `apps/`, `example/`, and the root `package.json`'s
`workspaces` array before assuming a package exists. Several packages have existed at various points and were
removed entirely once nothing in this repo consumed them any more: `@super-printer/escpos`/`@super-printer/tspl`
(pure-TS ESC/POS/TSPL byte builders, removed once `SunmiPrinter`'s raw command passthrough that paired with
them was also removed — there is currently no general-purpose byte-protocol builder in this library at all);
`@super-printer/system-print` (the OS-system-print wrapper — AirPrint / Android `PrintManager`, job-based
`printPdf`/`printImage`/`printHtml` — a deliberate scope-narrowing decision back to Sunmi-only hardware
printing, not a bug fix or rename; there is currently no OS-system-print package in this library, and no
drop-in replacement for its `SystemPrinter`/`useSystemPrint` API); and the internal `packages/config` tooling
package (shared `tsconfig.base.json`, shared `eslint.config.js`, the `check-nitro-uniqueness` script — never
published, so its removal has no public API impact). `packages/config`'s contents now live directly at the
repo root instead: root `tsconfig.base.json`, root `eslint.config.base.js`, and root
`scripts/check-nitro-uniqueness.js` — see "Tooling specifics" below.

## Commands

This repo uses **Yarn v4 (Berry) workspaces** (declared in root `package.json`'s `workspaces` array;
linker/scripts config lives in `.yarnrc.yml`) orchestrated by **Turborepo** (`turbo.json`). Always use `yarn`,
never `npm`/`pnpm` — the linker mode below depends on it. `yarn`'s exact version is pinned two ways: root
`package.json`'s `packageManager` field, and a vendored, committed release binary at
`.yarn/releases/yarn-4.17.1.cjs` referenced by `.yarnrc.yml`'s `yarnPath` — so a plain `corepack enable` (or
even a compatible global Yarn ≥1.22 install, which auto-delegates to `yarnPath` once it exists) is enough for a
fresh clone to pick up the right binary without a network fetch.

```sh
yarn install                 # install everything (does NOT build packages — see note below)
yarn build                   # turbo run build   — bob build (+ nitrogen codegen) across all packages
yarn test                    # turbo run test    — jest across all packages
yarn lint                    # turbo run lint    — eslint across all packages
yarn typecheck               # turbo run typecheck — tsc --noEmit across all packages
yarn specs                   # turbo run specs   — nitrogen codegen only, for native packages
yarn check:nitro             # cross-package lint: HybridObject names / nitro.json identifiers must be globally unique
yarn changeset                # record a changeset for the packages you touched
```

**Unlike pnpm/npm, Yarn Berry does not run a workspace's `prepare` lifecycle script automatically** (only
`preinstall`/`install`/`postinstall` — see [yarnpkg/berry#2967](https://github.com/yarnpkg/berry/issues/2967)).
`packages/sunmi` builds via `bob build`, wired as **both** `prepare` (kept for npm-ecosystem compatibility)
**and** an explicit `build` script, so Turborepo's `build` task — and therefore `yarn build` — actually invokes
it. Always run `yarn install && yarn build` on a fresh clone. (`yarn test`/`yarn typecheck` also self-heal a
stale/missing `lib/` for `example`'s own test/typecheck runs, since `example` regular-depends on
`@super-printer/sunmi` and turbo's `test`/`typecheck` tasks declare `dependsOn: ["^build"]` — but don't rely on
that for `sunmi`'s *own* `test`/`typecheck`, which doesn't depend on its own build.)

Scope any command to one package with `yarn workspace <name>`:

```sh
yarn workspace @super-printer/sunmi run test
yarn workspace @super-printer/sunmi run lint
yarn workspace @super-printer/sunmi run jest src/__tests__/sunmi-printer.test.ts   # single test file
yarn workspace @super-printer/sunmi run jest -t "printColumns"                     # single test by name
```

(Yarn's `run` resolves either a matching `package.json` script or, failing that, a binary exposed by that
workspace's own dependencies — `jest` here — so this is the direct equivalent of pnpm's `--filter ... exec`
without a separate `exec` keyword.)

For a native package (once they exist), `yarn workspace @super-printer/sunmi run specs` regenerates
`nitrogen/generated/` from that package's `*.nitro.ts` files — run this after editing any Nitro spec, before
building iOS/Android.

Docs site (`apps/docs`) commands: see `apps/docs/CLAUDE.md`.

Yarn 4 blocks **all** third-party postinstall/build scripts by default (`enableScripts: false` in
`.yarnrc.yml`); workspace-local scripts (this repo's own `packages/*` `postinstall`/`build`/`prepare`) are
exempt and always run regardless. A third-party dependency's native postinstall (`esbuild`, `sharp`) needs an
explicit allow-list entry instead — this repo pre-approves both via root `package.json`'s `dependenciesMeta`
(`{"esbuild": {"built": true}, "sharp": {"built": true}}`, the direct equivalent of pnpm's `allowBuilds` — this
field is read from the root `package.json` only, never a workspace member's). There's no interactive
`pnpm approve-builds`-style command in Yarn: to allow a new dependency's build script, hand-edit
`dependenciesMeta` and re-run `yarn install`.

## Architecture

### Package roles and dependency rules

| Package | Native? | Nitro? | Platforms | Role |
|---|---|---|---|---|
| `@super-printer/ble` | yes | yes | both | Bluetooth LE transport (CoreBluetooth / BluetoothGatt). |
| `@super-printer/bluetooth-classic` | yes | yes | **Android only** | Bluetooth Classic SPP/RFCOMM. iOS has no SPP API for non-MFi accessories — the iOS side is a stub that throws `PlatformNotSupportedError`, never native code. |
| `@super-printer/sunmi` | yes | yes | **Android only** | Full wrapper of Sunmi's Android "PrinterX" SDK (`com.sunmi:printerx`) — Sunmi manufactures Android-only POS hardware, so there's no iOS side to stub beyond the standard `PlatformNotSupportedError` pattern. One surface, `SunmiPrinter`: its static side (`getDefaultPrinter()` for the built-in printer, `discover(...)` for all of them, `shutdown()`, plus device-wide settings) finds printers and hands back instances; its instance side is the bound printer, exposing the full Sunmi-exclusive surface (line/canvas/label printing, file printing, status, cash drawer, LCD customer display) — there is no separate connect/write/disconnect connection class; `SunmiPrinter` is discovery-based, not socket-shaped, and there was one (`SunmiConnection`) until it was removed as a redundant second API surface over the same hardware. It also used to expose a raw ESC/POS/TSPL/ZPL command passthrough (`sendEscCommand`/`sendTsplCommand`/`sendZplCommand`) for pairing with `@super-printer/escpos`/`tspl` bytes — removed along with those two packages once nothing in this repo consumed them any more (see "Current build status" above). Uses "HybridObject composition" — one root `SunmiPrinterHandle` per bound printer whose 6 sub-API properties (`lineApi`, `canvasApi`, ...) are themselves HybridObjects, only the root is autolinked. |

**Two Sunmi discovery invariants, both learned by decompiling `com.sunmi:printerx:1.0.20` — don't "simplify"
either one away:**

- **`module.startDiscovery` must be called at most once per process, and is fanned out to JS subscribers by
  `packages/sunmi/src/internal/discovery-hub.ts`.** `PrinterSdk` stores its listener in a *single* field
  (`private PrinterSdk$PrinterListen printerListen`) and `getPrinter(ctx, listen)` silently overwrites it
  (`getfield` → `if_acmpeq` → `putfield`). `SunmiPrinterModuleImpl.startDiscovery` hands the SDK a fresh
  anonymous `PrinterListen` every call, so a *second* `startDiscovery` permanently and invisibly kills the
  first caller's callbacks — no error anywhere. The hub (which replaced a refcount that only deferred
  teardown, and therefore did **not** fix this) is what lets `discover()`, `getDefaultPrinter()`, and both
  hooks coexist.
- **Every push of a printer must produce a FRESH `SunmiPrinter`; never cache wrappers by `printerId` to keep
  React identity stable across pushes.** It looks like a free win (the SDK re-pushes a brand-new native
  `Printer` for the same `printerId` on every re-bind, which churns `[printer]` effects) and it is a live-handle
  bug: `PrinterSdk$Printer.lineApi()` — and every sibling — constructs its impl with the service binder that is
  current *at that moment* (`new InLineImpl(sdk.innerImpl)`) and caches it on that `Printer` forever, so once
  the print service reconnects, an older `Printer` still holds the old, dead binder. A re-push *is* the signal
  that the old handle died; handing back a cached wrapper would keep the app printing into a dead binder while
  the live handle the SDK just gave us gets discarded. The hub's `lastDefault`/`lastPrinters` cells therefore
  always hold the newest wrappers, and `getDefaultPrinter()`'s fast path reads them.
- **`getDefaultPrinter()` holds a permanent keepalive on that hub, and a *timeout must never tear it down*.**
  `stopDiscovery()` maps to `PrinterSdk.destroy()`, which kills every handle the app is still holding — so
  releasing the session would invalidate the printer `getDefaultPrinter()` just handed the caller, and
  destroying an in-flight bind on timeout would make the retry strictly *less* likely to succeed. Only
  `SunmiPrinter.shutdown()` releases it.

Two related SDK facts that the docs and JSDoc state explicitly, because the obvious assumption is wrong.
(1) `onDefPrinter` is a **readiness** signal, not a change-of-default signal: the default printer's *identity*
never changes (its id is `"Sunmi_" + ro.sunmi.serial`, a boot-immutable system property, and `SettingItem` is
only `{ALL, TYPE, DENSITY, PAPER, FONT}` — there is no "choose default printer" screen). But identity is not
liveness — a re-push still means the old *handle* died (see the wrapper-cache invariant above), so the advice
is "call `getDefaultPrinter()` at print time, it's free after the first call", not "stash it in a module
global". (2) The built-in printer's entry in the `onPrinters` *list* carries a different id and route
(`"SI_" + serial`), so `printers[0]` is a **different printer**, not a substitute for the default — which is
why `getDefaultPrinter()` rejects instead of falling back to it.

Dependency rules, and why:

- **There is no shared runtime package — every package is a fully independent leaf.** `@super-printer/sunmi`
  defines its own local API shape and its own local error taxonomy (`SunmiError` base with
  `SunmiConnectionError`/`SunmiPlatformNotSupportedError`/`SunmiCapabilityError`/`SunmiPrintJobError`/
  `SunmiNativeError`) rather than peer-depping a shared base to get there — a "duplication over coupling" model
  applied repo-wide, intended to hold as `ble`/`bluetooth-classic` land too, not just documenting a
  coincidence of there currently being only one native package.
- **React hooks live directly inside the packages that need them, under a `/hooks` subpath — there is no
  central hooks package.** `@super-printer/sunmi/hooks` (`useSunmiPrinter`, `useSunmiPrinterDiscovery`,
  `useSunmiStatus`) ships its own hooks rather than a shared package re-exporting them, because it already
  peer-deps `react`/`react-native` for Nitro Modules autolinking, so this costs zero new dependency edges — and
  keeping hooks behind a separate subpath means importing a package's main entry point never pulls React into a
  consumer's module graph. All three hooks are built on `discover()`, never on `getDefaultPrinter()`:
  rendering a component must not pin the permanent keepalive described above, and a timeout has no business
  expiring inside a render tree.

### The Nitro cross-package constraint (verify before adding a second native package)

Nitro's `HybridObjectRegistry` is a single global static map (confirmed by reading the installed
`react-native-nitro-modules` source, not assumed from docs): registering two HybridObjects under the same name,
or two `nitro.json` files with the same `cxxNamespace` / `ios.iosModuleName` / `android.androidNamespace` /
`android.androidCxxLibName`, throws once both are linked into the same app. Consequences:

- There is no shared `PrinterConnection` interface, so there's nothing to worry about turning into a
  HybridObject by mistake — each native package just defines its own uniquely-named HybridObject and a thin
  same-package TS adapter around it. A `connect`/`disconnect`/`isConnected`/`write`/`onDisconnect`/`onData`
  method-name convention (converting `ArrayBuffer <-> Uint8Array` internally) is the expected shape for a
  future package wrapping a real byte-stream socket (`ble`, `bluetooth-classic`) — enforced by nothing but
  convention itself, since there's no shared type for it to satisfy, by design. The only currently-shipped
  native package doesn't follow it: `sunmi`'s `SunmiPrinter` is discovery-based (`SunmiPrinter.discover(...)`,
  no socket to connect/disconnect) — that shape reflects what its underlying SDK actually offers rather than
  conforming to a convention that doesn't fit.
- Run `yarn check:nitro` after adding or renaming any `nitro.json` or `*.nitro.ts` spec — it scans every
  package for exactly these collisions.
- **HybridObject composition is supported and the preferred shape for a package with several related native
  objects** (confirmed by actually running `nitrogen` against experimental specs while building
  `@super-printer/sunmi`, not assumed): a HybridObject method/property typed as another `HybridObject`-extending
  interface generates a strongly-typed reference in Kotlin/C++, not the type-erased `AnyHybridObject` fallback.
  Only the object(s) actually constructed via `NitroModules.createHybridObject(name)` need a `nitro.json`
  `autolinking` entry — composed sub-objects (constructed in native code by wrapping an already-bound object)
  must **not** be autolinked; registering them anyway is both unnecessary and the wrong shape. `@super-printer/sunmi`
  is the reference example: one autolinked `SunmiPrinterModule` (discovery/session/global settings) plus a
  composed `SunmiPrinterHandle` (one bound printer) whose 6 sub-API properties are themselves HybridObjects.

### Nitro package conventions (harvested from `create-react-native-library --type nitro-module`, not guessed)

- `*.nitro.ts` spec files live directly under `src/` (e.g. `src/sunmi-printer-module.nitro.ts`), **not** under
  `src/specs/`. The scaffold tool's default file-naming casing (PascalCase, matching the HybridObject interface
  name) was intentionally overridden repo-wide to kebab-case (`sunmi-printer-module.nitro.ts`, not
  `SunmiPrinterModule.nitro.ts`) — nitrogen only cares about the `src/**/*.nitro.ts` glob and each file's
  exported interface name, never the filename itself (confirmed by renaming one and re-running `specs`), so
  this is purely a repo-wide TS/TSX file-naming convention with no effect on codegen. The exported
  class/interface/type identifiers inside each file keep their original PascalCase names (`class SunmiPrinter`,
  `interface SunmiPrinterModule`, ...) — only the file on disk is kebab-case. This does **not** extend to
  hand-written native code (`android/**/*.kt`, `ios/**/*.swift`), which keeps PascalCase filenames matching
  their class names, per Kotlin/Swift's own strong convention.
- Each package declares its own uniquely-named Metro/TS source export condition in `package.json` `exports`
  (pattern: `<slug>-source`, e.g. `super-printer-sunmi-source`) and in `tsconfig.json`'s `customConditions` — this
  is what lets Metro resolve a sibling workspace package's `src/` directly in dev without a rebuild. The shared
  `example` app's `metro.config.js` must list **every** installed package's condition via
  `react-native-monorepo-config`'s `withMetroConfig({ conditions: [...] })`.
- `nitro.json` shape: `cxxNamespace` (string array), `ios.iosModuleName`, `android.androidNamespace` (string
  array), `android.androidCxxLibName`, and an `autolinking` map keyed by the HybridObject interface name.
- The podspec, `android/build.gradle`, and `android/CMakeLists.txt` each load a generated autolinking file from
  `nitrogen/generated/{ios,android}/<name>+autolinking.{rb,gradle,cmake}` — these are produced by `nitrogen`
  (via each package's `specs` script) and are committed to the repo, not gitignored.

### Example app (`example`)

See `example/CLAUDE.md`.

### Platform constraint

iOS has no Bluetooth Classic SPP/RFCOMM API for non-MFi-certified accessories — only CoreBluetooth (BLE) or MFi
accessories work. Most cheap Bluetooth thermal/POS/label printers are Classic SPP, which works on Android but
not iOS unless the printer also has a BLE mode. This is why `bluetooth-classic` is a separate, Android-only
package rather than folded into `ble`.

### Docs site (`apps/docs`)

See `apps/docs/CLAUDE.md`.

### Tooling specifics

- **Yarn 4 config lives in root `.yarnrc.yml`, not `.npmrc`** (keys: `nodeLinker`, `enableScripts`, `yarnPath`).
  Only registry/auth settings belong in `.npmrc` (none needed here). This repo sets `nodeLinker: node-modules`
  because RN autolinking (Metro, CocoaPods, Gradle) needs a flat, real (non-PnP) `node_modules` — Yarn's other
  two linkers (`pnp`, `pnpm`) don't produce that. Hoisting limits (`nmHoistingLimits`) are deliberately left
  unset (defaults to `none`: hoist as aggressively as possible to root), matching this repo's former pnpm
  `nodeLinker: hoisted` behavior; **do not** change it to `workspaces` (a common separate RN-monorepo
  recommendation) without re-running the full verification suite (Metro bundle, both native platforms'
  autolinking, both Jest suites) first — it changes where third-party deps physically land on disk. Yarn's
  peer-dependency handling needs no `autoInstallPeers`/`strictPeerDependencies`-equivalent setting: it never
  auto-installs missing peers (just warns), and never hard-errors on an unmet peer by default either — pnpm's
  `strictPeerDependencies: false` is Yarn's baseline behavior, not a setting to replicate. After changing any
  linker-related setting, do a clean reinstall (`rm -rf node_modules packages/*/node_modules apps/*/node_modules
  example/node_modules && yarn install`) — switching modes doesn't retroactively relink an existing
  `node_modules`, exactly as under pnpm.
- **TypeScript is pinned to `>=5.4.0 <6.1.0`** at the workspace root. TypeScript 7 (the native/Go port) breaks
  `typescript-eslint`, which peer-depends `typescript <6.1.0`. Neither `nitrogen` nor
  `react-native-nitro-modules` peer-depend on TypeScript themselves (nitrogen bundles its own via `ts-morph`),
  so this pin is purely for our own tooling and is safe to keep independent of Nitro's own requirements.
- **There is no dedicated `@super-printer/config` tooling package any more — its contents live directly at the
  repo root.** Root `tsconfig.base.json` (previously `packages/config/tsconfig.base.json`) is what every
  package's own `tsconfig.json` extends (`packages/sunmi/tsconfig.json`: `"extends": "../../tsconfig.base.json"`).
  Root `eslint.config.base.js` (previously `packages/config/eslint.config.js`) is what every package's own
  `eslint.config.js` requires (`packages/sunmi/eslint.config.js`: `module.exports =
  require('../../eslint.config.base.js')`). Root `scripts/check-nitro-uniqueness.js` (previously
  `packages/config/scripts/check-nitro-uniqueness.js`, exposed there as a `bin`) is what `yarn check:nitro`
  now runs directly via `node scripts/check-nitro-uniqueness.js` instead of a resolved binary name. The
  package was never published (`ignore`d by Changesets, like `example`/`@super-printer/docs`), so removing it
  has no public API impact — it existed purely so more than one native package could share these three files
  without duplicating them, and there's currently only one (`sunmi`); reintroduce a shared package here if a
  second native package (`ble`/`bluetooth-classic`) actually lands and needs the same sharing.
- Changesets config (`.changeset/config.json`) ignores the unpublished packages (`example`,
  `@super-printer/docs`) and versions everything else independently (not lockstep).
- **`changeset publish` doesn't work correctly under Yarn** — `@changesets/cli` only special-cases `npm`/`pnpm`
  as the underlying publish tool; under any other package manager it shells out to plain `npm publish`, which
  does not rewrite `workspace:*` ranges to real semver before publishing (open upstream:
  changesets/changesets#432, #1454). Still use `yarn changeset` (add) and `yarn changeset version` (bump
  versions/changelogs) exactly as before — extra args after a `yarn <script>` invocation pass straight through
  to the underlying `changeset` binary, unchanged from pnpm. **Never run `changeset publish`.** The root
  `release` script instead runs `yarn workspaces foreach -A --no-private -pt npm publish --access public
  --tolerate-republish` after `turbo run build` — this uses Yarn's own `npm publish` implementation (correctly
  rewrites `workspace:*`) and naturally publishes every non-private package (currently just
  `@super-printer/sunmi`), because `example` and `@super-printer/docs` are both separately marked
  `"private": true` in their own `package.json` (the exact same set named in `.changeset/config.json`'s
  `ignore` list) — `--no-private` filters on that flag. `--tolerate-republish` makes re-running the command
  against an already-published version a safe no-op instead of a hard failure.
