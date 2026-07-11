# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`react-native-super-printer` is a React Native printing library (Android + iOS) supporting multiple printer
connection types (Bluetooth Classic, Bluetooth LE, TCP/WiFi, OS system print) and multiple print languages
(ESC/POS for thermal/POS receipts, TSPL for labels, system print for regular/office documents).

It is a **pnpm workspace monorepo of many small packages** under the `@super-printer/*` scope, modeled on
`@react-navigation/*` and `@react-native-firebase/*`: one mandatory pure-TS core, separate pure-TS protocol
builders, and one native package per transport — so an app that only prints over WiFi never compiles Bluetooth
native code or carries its runtime permissions. Native modules use **Nitro Modules**
(`react-native-nitro-modules` + `nitrogen`), not classic TurboModules.

**Current build status**: `packages/core`, `packages/sunmi` (see below), the internal `packages/config` tooling
package, the `apps/docs` documentation site (Fumadocs), and the shared `example` RN app exist. Everything else
described below (`escpos`, `tspl`, `tcp`, `ble`, `bluetooth-classic`, `system-print`) is the target
architecture, not yet implemented — check `packages/`, `apps/`, `example/`, and `pnpm-workspace.yaml` before
assuming a package exists.

## Commands

This repo uses **pnpm workspaces** (`pnpm-workspace.yaml`) orchestrated by **Turborepo** (`turbo.json`). Always
use `pnpm`, never `npm`/`yarn` — the linker mode below depends on it.

```sh
pnpm install                 # install everything; also builds packages via their `prepare` script
pnpm build                   # turbo run build   — bob build (+ nitrogen codegen) across all packages
pnpm test                    # turbo run test    — jest across all packages
pnpm lint                    # turbo run lint    — eslint across all packages
pnpm typecheck               # turbo run typecheck — tsc --noEmit across all packages
pnpm specs                   # turbo run specs   — nitrogen codegen only, for native packages
pnpm check:nitro             # cross-package lint: HybridObject names / nitro.json identifiers must be globally unique
pnpm changeset                # record a changeset for the packages you touched
```

Scope any command to one package with `--filter`:

```sh
pnpm --filter @super-printer/core run test
pnpm --filter @super-printer/core run lint
pnpm --filter @super-printer/core exec jest src/__tests__/Printer.test.ts   # single test file
pnpm --filter @super-printer/core exec jest -t "serializes concurrent"      # single test by name
```

For a native package (once they exist), `pnpm --filter @super-printer/tcp run specs` regenerates
`nitrogen/generated/` from that package's `*.nitro.ts` files — run this after editing any Nitro spec, before
building iOS/Android.

Docs site (`apps/docs`, Next.js + Fumadocs): `pnpm --filter @super-printer/docs run dev` (defaults to port
3000 — pass `-p <port>` via `pnpm exec next dev -p <port>` from inside `apps/docs` if that's taken),
`pnpm --filter @super-printer/docs run build`, `pnpm --filter @super-printer/docs run typecheck` (runs the
`fumadocs-mdx` codegen + `next typegen` first, not a plain `tsc`).

First `pnpm install` in a fresh clone may pause on `esbuild`/`sharp` native postinstall scripts — pnpm 11 blocks
unapproved build scripts by default. Run `pnpm approve-builds --all` once; the approval is recorded in
`pnpm-workspace.yaml`'s `allowBuilds` so it isn't needed again.

## Architecture

### Package roles and dependency rules

| Package | Native? | Nitro? | Platforms | Role |
|---|---|---|---|---|
| `@super-printer/core` | no | no | both | `PrinterConnection` interface, `Printer` facade (connect/disconnect/write queue only), shared error hierarchy. **Mandatory** — every other package peer-depends it. |
| `@super-printer/escpos` | no | no | both | Pure-TS ESC/POS command builder → `Uint8Array` (thermal + POS receipts: text, barcode, QR, raster image, cut, cash drawer). |
| `@super-printer/tspl` | no | no | both | Pure-TS TSPL command builder → `Uint8Array` (label/"tem" printing). |
| `@super-printer/tcp` | yes | yes | both | TCP socket transport (port 9100). Zero runtime permissions. |
| `@super-printer/ble` | yes | yes | both | Bluetooth LE transport (CoreBluetooth / BluetoothGatt). |
| `@super-printer/bluetooth-classic` | yes | yes | **Android only** | Bluetooth Classic SPP/RFCOMM. iOS has no SPP API for non-MFi accessories — the iOS side is a stub that throws `PlatformNotSupportedError`, never native code. |
| `@super-printer/system-print` | yes | yes | both | AirPrint (`UIPrintInteractionController`) / Android `PrintManager`. Job-based (`printPdf`/`printImage`/`printHtml`), not a byte stream — does **not** implement `PrinterConnection`. |
| `@super-printer/sunmi` | yes | yes | **Android only** | Full wrapper of Sunmi's Android "PrinterX" SDK (`com.sunmi:printerx`) — Sunmi manufactures Android-only POS hardware, so there's no iOS side to stub beyond the standard `PlatformNotSupportedError` pattern. Two surfaces: `SunmiConnection` implements `PrinterConnection` (backed by `commandApi().sendEscCommand/sendTsplCommand/sendZplCommand`) so `escpos`/`tspl` can target it like any other transport; `SunmiPrinter`/`SunmiPrinterDiscovery` expose the full Sunmi-exclusive surface (line/canvas/label printing, file printing, status, cash drawer, LCD customer display) that doesn't fit `PrinterConnection`'s raw-bytes contract. Uses "HybridObject composition" — one root `SunmiPrinterHandle` per bound printer whose 7 sub-API properties (`lineApi`, `canvasApi`, ...) are themselves HybridObjects, only the root is autolinked. |
| `@super-printer/config` | no | no | — | Private, unpublished. Shared `tsconfig.base.json`, shared `eslint.config.js`, and the `check-nitro-uniqueness` script. |

Dependency rules, and why:

- Every package places `@super-printer/core` under `peerDependencies` (never `dependencies`), so exactly one
  `core` instance is deduped across the app — same reasoning as `@react-navigation/*` peer-depending
  `@react-navigation/native`.
- **`core` never imports a protocol or transport package.** This is load-bearing, not stylistic: it's what
  makes "install `core` + `escpos` + `tcp` and ship zero Bluetooth code" actually true. Concretely, this means
  `core`'s `Printer` class has **no** `printText`/`printBarcode`/`cutPaper`-style methods — those are
  ESC/POS/TSPL-specific and belong in the protocol packages (as a wrapper class built on top of `core.Printer`
  and that package's own byte builder), not in core.
- `@super-printer/system-print` does not implement `PrinterConnection` and is not built on `core.Printer` — it
  has its own job-submission facade because it has no connect/write/raw-bytes concept at all.

### The Nitro cross-package constraint (verify before adding a second native package)

Nitro's `HybridObjectRegistry` is a single global static map (confirmed by reading the installed
`react-native-nitro-modules` source, not assumed from docs): registering two HybridObjects under the same name,
or two `nitro.json` files with the same `cxxNamespace` / `ios.iosModuleName` / `android.androidNamespace` /
`android.androidCxxLibName`, throws once both are linked into the same app. Consequences:

- `PrinterConnection` **must** stay a plain TypeScript interface in `core`, never a HybridObject — otherwise
  every transport would natively depend on whichever package defined it.
- Each native package defines its own uniquely-named HybridObject and a thin same-package TS adapter that
  implements `core`'s `PrinterConnection` by converting `ArrayBuffer <-> Uint8Array`.
- Run `pnpm check:nitro` after adding or renaming any `nitro.json` or `*.nitro.ts` spec — it scans every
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

Real React Native app (Android + iOS native projects), scaffolded with `@react-native-community/cli init`
(not `create-react-native-library`, which pairs an example with one specific library — this app consumes
*every* `@super-printer/*` package from one place). Bundle id / Android applicationId is `vn.superprinter.app`
(deliberately non-`com.*`, to catch nitrogen's `com.margelo.nitro.*`-prefix autolinking assumptions early —
see nitro issue #1294). Private, unpublished (`"name": "example"`, matches Changesets' ignore list).

- `metro.config.js` uses `react-native-monorepo-config`'s `withMetroConfig({root, dirname, conditions})` —
  `conditions` must list **every** installed package's `<slug>-source` export condition (currently
  `super-printer-core-source` and `super-printer-sunmi-source`); add the new one whenever a package is wired in
  here.
- `react-native.config.js` exists (added once `@super-printer/sunmi`, the first package with actual native
  Android code, was wired in) — declares `platforms: { ios: null }` for `@super-printer/sunmi` since it ships
  zero iOS native code and has no podspec, keeping CocoaPods autolinking from looking for one.
- **pnpm hoisting can silently create two different `react` instances** (confirmed the hard way): `example`
  originally pinned `"react": "19.2.3"` exactly (the RN CLI template default) while `apps/docs` wants
  `"react": "^19.2.7"` — since these don't overlap enough for pnpm to hoist one shared copy, `example` got its
  own nested `react@19.2.3`, and `react-test-renderer` (hoisted to root) got a *different* nested `react@19.2.3`
  copy — two physically distinct module instances, same version number. Result: `useState` returned `null`
  inside Jest ("Cannot read properties of null (reading 'useState')"), because Node's module cache keys on
  resolved file path, not content — two hardlinked-but-differently-pathed copies of identical code are still
  two separate module instances to React's singleton dispatcher. Fix: widen `example`'s `react` and
  `react-test-renderer` to `^19.2.3` (react-native@0.86.0 itself only peer-depends `^19.2.3`, the exact pin was
  just the CLI template's default) so they share the one hoisted copy. If a "hook called outside a component" /
  null-hook error shows up in a package's tests after adding a dependency, suspect this before anything else —
  check `ls <pkg>/node_modules/react` and root `node_modules/*/node_modules/react` for duplicates.
- `App.tsx` smoke-tests `@super-printer/core`'s `Printer` facade against an in-memory fake `PrinterConnection`,
  plus a second, Android-gated button exercising `@super-printer/sunmi`'s `SunmiConnection` against the real
  native module (`connect`/`isConnected`/`disconnect`) — on iOS this surfaces the expected
  `PlatformNotSupportedError` instead of being hidden. Extend this pattern as further transport packages land.

### Platform constraint

iOS has no Bluetooth Classic SPP/RFCOMM API for non-MFi-certified accessories — only CoreBluetooth (BLE) or MFi
accessories work. Most cheap Bluetooth thermal/POS/label printers are Classic SPP, which works on Android but
not iOS unless the printer also has a BLE mode. This is why `bluetooth-classic` is a separate, Android-only
package rather than folded into `ble`.

### Docs site (`apps/docs`)

Scaffolded with `create-fumadocs-app` (Next.js App Router + `fumadocs-mdx` + `fumadocs-ui`, the last currently
resolved via an `npm:` alias to `@fumadocs/base-ui` — don't "fix" that alias, it's intentional upstream).
Private, unpublished, not part of the `@super-printer/*` library dependency graph.

- Content lives in `apps/docs/content/docs/**/*.mdx`. Navigation/grouping is controlled by a `meta.json` per
  folder (`{"title": "...", "pages": ["---Separator---", "index", ...]}`) — omit it and Fumadocs falls back to
  filesystem/frontmatter ordering, which is rarely what you want.
- **One top-level content folder per `@super-printer/*` package** (e.g. `content/docs/core/`), each with its own
  `meta.json` using `---Guide---` / `---API Reference---` separators. Add a new folder + a `content/docs/meta.json`
  entry when a new package ships real functionality — don't pre-create folders for packages that don't exist yet.
- Fumadocs has **no built-in generator that turns a package's exported TS types into reference pages** (that
  association with TypeDoc is a common misconception) — only `fumadocs-typescript`'s `AutoTypeTable` component,
  which renders a single type as a table *inside* a page you still hand-write. API reference pages here are
  hand-authored MDX, not generated.
- `pnpm build`/`pnpm typecheck` at the root already cover `apps/docs` (it's a normal workspace member with
  `build`/`typecheck` scripts); `turbo.json` has a `@super-printer/docs#build` override for `.next/**` output
  since the global `build` task's default `outputs: ["lib/**"]` doesn't apply to it.

**i18n (English default + Vietnamese)**: every route lives under `app/[lang]/...`
(`fumadocs-core/i18n`'s `defineI18n` in `lib/i18n.ts`, `languages: ['en', 'vi']`). Translated MDX pages are
`<name>.mdx` (English, no suffix) + `<name>.vi.mdx` (Vietnamese) in the *same* folder — `meta.json` is **not**
locale-suffixed, sidebar group titles stay in the default language. UI chrome (search, pagination, "edit on
GitHub", ...) is translated via `lib/translations/vi.ts`, wired in `lib/layout.shared.tsx` as
`i18n.translations().extend(uiTranslations()).add({ vi })` — do **not** pass the raw `i18n`/`translations`
objects as props into a layout component (`BaseLayoutProps.i18n`, etc.): they carry a `translations`
*function*, and passing a function into a Client Component prop crashes the build with "Functions cannot be
passed directly to Client Components." Only `i18nProvider(translations, lang)`'s *resolved* output is safe to
pass across that boundary.

`proxy.ts` combines the i18n middleware (`createI18nMiddleware`) with the pre-existing markdown
content-negotiation rewrite (`.md` suffix / `Accept: text/markdown` → the `/llms.mdx/docs/[lang]/...` content
route). Its `matcher` **must** exclude `/og`, `/llms.mdx`, `/llms.txt`, `/llms-full.txt` (alongside `/api`,
`/_next`) — those routes have their own `[lang]` dynamic segment (or are locale-agnostic) and get corrupted if
the generic i18n middleware also runs on them (it misreads `og`/`llms.mdx` as an unrecognized locale and
redirects/rewrites incorrectly — this was a real bug caught by curling every route after adding i18n, not by
typecheck or build, since Next only prerenders the *default* static params).

### Tooling specifics

- **pnpm 11 config lives in `pnpm-workspace.yaml`, not `.npmrc`** (camelCase keys: `nodeLinker`,
  `autoInstallPeers`, `strictPeerDependencies`). Only registry/auth settings belong in `.npmrc`. This repo sets
  `nodeLinker: hoisted` because RN autolinking (Metro, CocoaPods, Gradle) needs a flat `node_modules`, and
  pnpm's default isolated/symlinked layout breaks it. After changing linker-related settings, do a clean
  reinstall (`rm -rf node_modules packages/*/node_modules && pnpm install`) — switching modes doesn't
  retroactively relink an existing `node_modules`.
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
