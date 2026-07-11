# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`react-native-super-printer` is a React Native printing library (Android + iOS) supporting multiple printer
connection types (Bluetooth Classic, Bluetooth LE, TCP/WiFi, OS system print) and multiple print languages
(ESC/POS for thermal/POS receipts, TSPL for labels, system print for regular/office documents).

It is a **Yarn v4 (Berry) workspace monorepo of many small packages** under the `@super-printer/*` scope, modeled on
`@react-navigation/*` and `@react-native-firebase/*`: one mandatory pure-TS core, separate pure-TS protocol
builders, and one native package per transport — so an app that only prints over WiFi never compiles Bluetooth
native code or carries its runtime permissions. Native modules use **Nitro Modules**
(`react-native-nitro-modules` + `nitrogen`), not classic TurboModules.

**Current build status**: `packages/core`, `packages/escpos`, `packages/tspl`, `packages/tcp`,
`packages/sunmi`, `packages/system-print` (see below), the internal `packages/config` tooling package, the
`apps/docs` documentation site (Fumadocs), and the shared `example` RN app exist. Everything else described
below (`ble`, `bluetooth-classic`) is the target architecture, not yet implemented — check `packages/`,
`apps/`, `example/`, and the root `package.json`'s `workspaces` array before assuming a package exists.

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
`packages/core` and `packages/sunmi` build via `bob build`, wired as **both** `prepare` (kept for npm-ecosystem
compatibility) **and** an explicit `build` script, so Turborepo's `build` task — and therefore `yarn build` —
actually invokes it. Always run `yarn install && yarn build` on a fresh clone. (`yarn test`/`yarn typecheck` also
self-heal a stale/missing `lib/` for `example`'s own test/typecheck runs, since `example` regular-depends on
`@super-printer/core`/`@super-printer/sunmi` and turbo's `test`/`typecheck` tasks declare `dependsOn: ["^build"]`
— but don't rely on that for `core`'s/`sunmi`'s *own* `test`/`typecheck`, which don't depend on their own build.)

Scope any command to one package with `yarn workspace <name>`:

```sh
yarn workspace @super-printer/core run test
yarn workspace @super-printer/core run lint
yarn workspace @super-printer/core run jest src/__tests__/Printer.test.ts   # single test file
yarn workspace @super-printer/core run jest -t "serializes concurrent"      # single test by name
```

(Yarn's `run` resolves either a matching `package.json` script or, failing that, a binary exposed by that
workspace's own dependencies — `jest` here — so this is the direct equivalent of pnpm's `--filter ... exec`
without a separate `exec` keyword.)

For a native package (once they exist), `yarn workspace @super-printer/tcp run specs` regenerates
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
| `@super-printer/core` | no | no | both | `PrinterConnection` interface, `Printer` facade (connect/disconnect/write queue only), shared error hierarchy. **Mandatory** for every package with a connection/native surface — see the `escpos`/`tspl` exception below. |
| `@super-printer/hooks` | no | no | both | React hook (`usePrinter`) over `core`'s transport-agnostic `PrinterConnection` — connect/disconnect lifecycle and status as React state. Peer-deps only `core` + `react`/`react-native` — the first package in the repo peer-depping React for actual hook usage rather than Nitro-linking boilerplate. Sunmi/system-print ship their own hooks (`useSunmiPrinterDiscovery`, `useSunmiStatus`, `useSystemPrint`) directly in their own package under a `/hooks` subpath instead of a central hooks package — see the dependency-rules note below. |
| `@super-printer/escpos` | no | no | both | Pure-TS ESC/POS command builder → `Uint8Array` (thermal + POS receipts: text formatting, cut, cash drawer, 9 barcode symbologies, QR code, raster image via Floyd–Steinberg dithering). **Zero dependency on `core`** — no `peerDependencies` at all, not even `core` — it has no connection/I/O concept, only `options → Uint8Array`; validation failures throw plain `RangeError` (same precedent as `sunmi`'s client-side argument validation), not a `PrinterError` subclass. |
| `@super-printer/tspl` | no | no | both | Pure-TS TSPL command builder → `Uint8Array` (label/"tem" printing: size/gap/black-mark setup, text formatting, 9 barcode symbologies, QR code, raster bitmap via the same Floyd–Steinberg dithering as `escpos`). **Zero dependency on `core`**, same reasoning as `escpos`. TSPL commands are ASCII text lines terminated by CRLF, not binary opcodes — `ByteWriter` gained a `pushLine()` primitive `escpos`'s never needed. **Gotcha**: TSPL's `BITMAP` bit polarity is the OPPOSITE of ESC/POS's raster command (`0`=black vs `1`=black) — confirmed against independent real-world TSPL implementations, not the (unparseable) official manual PDF; handled internally via an auto-flip (`invert: true` to skip it), flagged loudly in `TsplBitmap.ts` and the docs. |
| `@super-printer/tcp` | yes | yes | both | Raw TCP socket transport (default port 9100 — the de facto standard for raw ESC/POS-over-network thermal/POS printers). Zero *runtime* permissions (Android's `INTERNET` is install-time only, declared in the package's own manifest). `TcpPrinterConnection` is deliberately **not** built on a cached module-level singleton like `sunmi`'s/`system-print`'s — `native/createTcpConnection.*` is a factory, since a TCP connection is a stateful per-instance resource (two simultaneous connections to two different printers is a legitimate use case). iOS: `Network.framework`'s `NWConnection`, which reports connection-refused/host-unreachable as `.waiting(NWError)`, not `.failed` — a real gotcha, see `ios/TcpConnectionImpl.swift`'s doc comment. |
| `@super-printer/ble` | yes | yes | both | Bluetooth LE transport (CoreBluetooth / BluetoothGatt). |
| `@super-printer/bluetooth-classic` | yes | yes | **Android only** | Bluetooth Classic SPP/RFCOMM. iOS has no SPP API for non-MFi accessories — the iOS side is a stub that throws `PlatformNotSupportedError`, never native code. |
| `@super-printer/system-print` | yes | yes | both | AirPrint (`UIPrintInteractionController`) / Android `PrintManager`. Job-based (`printPdf`/`printImage`/`printHtml`), not a byte stream — does **not** implement `PrinterConnection`. |
| `@super-printer/sunmi` | yes | yes | **Android only** | Full wrapper of Sunmi's Android "PrinterX" SDK (`com.sunmi:printerx`) — Sunmi manufactures Android-only POS hardware, so there's no iOS side to stub beyond the standard `PlatformNotSupportedError` pattern. Two surfaces: `SunmiConnection` implements `PrinterConnection` (backed by `commandApi().sendEscCommand/sendTsplCommand/sendZplCommand`) so `escpos`/`tspl` can target it like any other transport; `SunmiPrinter`/`SunmiPrinterDiscovery` expose the full Sunmi-exclusive surface (line/canvas/label printing, file printing, status, cash drawer, LCD customer display) that doesn't fit `PrinterConnection`'s raw-bytes contract. Uses "HybridObject composition" — one root `SunmiPrinterHandle` per bound printer whose 7 sub-API properties (`lineApi`, `canvasApi`, ...) are themselves HybridObjects, only the root is autolinked. |
| `@super-printer/config` | no | no | — | Private, unpublished. Shared `tsconfig.base.json`, shared `eslint.config.js`, and the `check-nitro-uniqueness` script. |

Dependency rules, and why:

- Every package with a connection/native surface places `@super-printer/core` under `peerDependencies` (never
  `dependencies`), so exactly one `core` instance is deduped across the app — same reasoning as
  `@react-navigation/*` peer-depending `@react-navigation/native`. **Exception: `@super-printer/escpos` and
  `@super-printer/tspl`** have no `peerDependencies` on `core` at all — a pure command-byte builder has no
  connection/I/O concept, so forcing that dependency just so `instanceof PrinterError` would work is an
  unjustified coupling; both throw plain `RangeError` for argument validation instead. `tspl` duplicates (does
  not import from) `escpos`'s `ImageEncoder.ts`/`ByteWriter.ts`/`internal/assert.ts` for the same reason —
  each protocol package stays a fully independent, zero-dependency leaf.
- **`core` never imports a protocol or transport package.** This is load-bearing, not stylistic: it's what
  makes "install `core` + `escpos` + `tcp` and ship zero Bluetooth code" actually true. Concretely, this means
  `core`'s `Printer` class has **no** `printText`/`printBarcode`/`cutPaper`-style methods — those are
  ESC/POS/TSPL-specific and belong in the protocol packages (as a wrapper class built on top of `core.Printer`
  and that package's own byte builder), not in core.
- `@super-printer/system-print` does not implement `PrinterConnection` and is not built on `core.Printer` — it
  has its own job-submission facade because it has no connect/write/raw-bytes concept at all.
- **React hooks are distributed, not centralized in `@super-printer/hooks`.** `hooks` holds only `usePrinter`,
  the one hook generic enough to depend on nothing but `core`. Sunmi- and system-print-exclusive hooks
  (`useSunmiPrinterDiscovery`, `useSunmiStatus`, `useSystemPrint`) live directly inside `@super-printer/sunmi`
  and `@super-printer/system-print` themselves, under a `./hooks` export subpath (e.g.
  `@super-printer/sunmi/hooks`) rather than folded into each package's main entry point — both packages
  already peer-dep `react`/`react-native` for Nitro Modules autolinking, so this costs zero new dependency
  edges, and keeping hooks behind a separate subpath means importing the main package never pulls React into
  a consumer's module graph. `@super-printer/hooks` deliberately does **not** peer-dep `sunmi`/`system-print`
  to re-export their hooks centrally — that would reintroduce exactly the forced-coupling problem this
  multi-package split exists to avoid.

### The Nitro cross-package constraint (verify before adding a second native package)

Nitro's `HybridObjectRegistry` is a single global static map (confirmed by reading the installed
`react-native-nitro-modules` source, not assumed from docs): registering two HybridObjects under the same name,
or two `nitro.json` files with the same `cxxNamespace` / `ios.iosModuleName` / `android.androidNamespace` /
`android.androidCxxLibName`, throws once both are linked into the same app. Consequences:

- `PrinterConnection` **must** stay a plain TypeScript interface in `core`, never a HybridObject — otherwise
  every transport would natively depend on whichever package defined it.
- Each native package defines its own uniquely-named HybridObject and a thin same-package TS adapter that
  implements `core`'s `PrinterConnection` by converting `ArrayBuffer <-> Uint8Array`.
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
  composed `SunmiPrinterHandle` (one bound printer) whose 7 sub-API properties are themselves HybridObjects.

### Nitro package conventions (harvested from `create-react-native-library --type nitro-module`, not guessed)

- `*.nitro.ts` spec files live directly under `src/` (e.g. `src/Tcp.nitro.ts`), **not** under `src/specs/`.
- Each package declares its own uniquely-named Metro/TS source export condition in `package.json` `exports`
  (pattern: `<slug>-source`, e.g. `super-printer-tcp-source`) and in `tsconfig.json`'s `customConditions` — this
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
- Pure-TS packages (`core`, `escpos`, `tspl`) use only the `module` + `typescript` `react-native-builder-bob`
  targets (skip `commonjs`) and `ts-jest` for tests — this keeps them testable with `jest` alone, no RN/native
  toolchain required. Adding a `commonjs` bob target splits the `.d.ts` output into
  `lib/typescript/{module,commonjs}/...` instead of the flat `lib/typescript/src/...` a simple `types` field
  expects, so don't add it without also fixing the `types`/`exports` paths.
- Changesets config (`.changeset/config.json`) ignores the unpublished packages (`@super-printer/config`,
  `example`, `@super-printer/docs`) and versions everything else independently (not lockstep).
- **`changeset publish` doesn't work correctly under Yarn** — `@changesets/cli` only special-cases `npm`/`pnpm`
  as the underlying publish tool; under any other package manager it shells out to plain `npm publish`, which
  does not rewrite `workspace:*` ranges to real semver before publishing (open upstream:
  changesets/changesets#432, #1454). Still use `yarn changeset` (add) and `yarn changeset version` (bump
  versions/changelogs) exactly as before — extra args after a `yarn <script>` invocation pass straight through
  to the underlying `changeset` binary, unchanged from pnpm. **Never run `changeset publish`.** The root
  `release` script instead runs `yarn workspaces foreach -A --no-private -pt npm publish --access public
  --tolerate-republish` after `turbo run build` — this uses Yarn's own `npm publish` implementation (correctly
  rewrites `workspace:*`) and naturally publishes only `@super-printer/core` and `@super-printer/sunmi`,
  because `@super-printer/config`, `example`, and `@super-printer/docs` are all separately marked
  `"private": true` in their own `package.json` (the exact same set named in `.changeset/config.json`'s
  `ignore` list) — `--no-private` filters on that flag. `--tolerate-republish` makes re-running the command
  against an already-published version a safe no-op instead of a hard failure.
