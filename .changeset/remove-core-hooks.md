---
"@super-printer/sunmi": major
"@super-printer/system-print": major
---

`@super-printer/core` and `@super-printer/hooks` have been removed from this monorepo entirely.
`@super-printer/sunmi` and `@super-printer/system-print` no longer peer-depend on
`@super-printer/core` and no longer re-export its `PrinterError`/`ConnectionError`/`WriteError`/
`TimeoutError`/`PlatformNotSupportedError` classes or its `PrinterConnection` interface. Each package now
has its own local error class hierarchy instead:

- `@super-printer/sunmi` exports `SunmiError` (new base class), `SunmiConnectionError`,
  `SunmiPlatformNotSupportedError`, `SunmiCapabilityError`, `SunmiPrintJobError`, `SunmiNativeError`.
- `@super-printer/system-print`'s `SystemPrintError` is now the base class (previously it was the
  catch-all for unclassified native failures) — the catch-all is now named `SystemPrintNativeError`. Code
  doing `catch (e) { e instanceof SystemPrintError }` expecting only the old catch-all behavior will now
  also match `SystemPrintResourceError`/`SystemPrintPresentationError`, since `SystemPrintError` is a
  strict superset now.

**`@super-printer/sunmi`'s `SunmiConnection` class has been removed entirely** — `SunmiPrinter` is now this
package's only API surface. `SunmiConnection`'s three raw command senders
(`sendEscCommand`/`sendTsplCommand`/`sendZplCommand`, for pairing with `@super-printer/escpos`/`tspl` bytes)
are now instance methods directly on `SunmiPrinter` (get an instance from `SunmiPrinter.discover(...)` or the
`useSunmiPrinterDiscovery` hook) — they take an `ArrayBuffer`, same as before, but there is no serialized write
queue built in any more: if your app can issue overlapping print calls, serialize them yourself. There is no
`connect`/`disconnect`/`isConnected`/`onDisconnect` lifecycle to replace — `SunmiPrinter` was always
discovery-based, not socket-shaped, so there's nothing to migrate those calls to; drop them. `SunmiWriteError`
has also been removed (it had no remaining producer once `SunmiConnection` was gone) — a dead binder connection
now surfaces as `SunmiConnectionError` from any `SunmiPrinter` instance method call, same as it always did for
every other native failure mode.

Separately, `@super-printer/tcp` has also been removed from this monorepo entirely — a deliberate
product-narrowing decision, not related to the core/hooks cleanup above. There is currently no
general-purpose raw-bytes transport left in this library: `@super-printer/sunmi`'s `SunmiPrinter` only talks
to Sunmi's own hardware, and `@super-printer/system-print` is job-based (`printPdf`/`printImage`/
`printHtml`), not a byte stream. `ble`/`bluetooth-classic` remain planned, not yet implemented.

The `@super-printer/hooks` package (`usePrinter`) has been removed with no replacement. Consumers using it
should manage connect/disconnect lifecycle themselves via the connection class directly.

Two more `@super-printer/sunmi` fixes found by auditing every method against Sunmi's official PrinterX SDK
docs page by page:

- **`renderText`'s `SunmiTextStyle` was missing `align`.** Canvas/label mode's `TextStyle.setAlign` is a real,
  documented option (default `Align.DEFAULT`) — it was absent from both the TS type and the native Kotlin
  mapping, so it was silently a no-op even if you'd managed to pass it. Both are now wired end-to-end (Android
  `TextStyle.setAlign` confirmed to exist by decompiling the real `com.sunmi:printerx:1.0.20` AAR, not guessed).
- **`SunmiHumanReadable`'s members are renamed from `'hide' | 'top' | 'bottom' | 'both'` to
  `'hide' | 'posOne' | 'posTwo' | 'posThree'`.** This is one native enum (`HumanReadable`: `HIDE`/`POS_ONE`/
  `POS_TWO`/`POS_THREE`) shared identically by `printBarcode` (line mode) and `renderBarcode` (canvas/label
  mode) — but its real-world visual meaning is mode-dependent: `'top'`/`'bottom'`/`'both'` was an accurate
  alias for line mode (confirmed against the LineApi docs page: "Top" / "Bottom" / "Top and Bottom"), but wrong
  for canvas mode, where the same three values mean bottom-left / bottom-center / bottom-right (confirmed
  against the CanvasApi docs page, which explicitly warns the two differ). Renamed to the enum's actual native
  names to stop implying an incorrect position for whichever mode wasn't originally modeled, with the per-mode
  meaning now documented on `printBarcode`/`renderBarcode` themselves.

Also fixed as part of verifying the above: `turbo.json`'s `specs` task only listed `src/**/*.nitro.ts` as
inputs, not the shared `src/types.ts` struct/enum definitions those spec files import — so editing a shared
type without also touching a `.nitro.ts` file was invisible to Turborepo's cache, and a subsequent `turbo run
build`/`typecheck` could silently restore stale generated native code over a real fix. `inputs` is now
`src/**/*.ts` for every package with a `specs` task.
