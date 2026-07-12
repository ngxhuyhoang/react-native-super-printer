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
  `SunmiPlatformNotSupportedError`, `SunmiCapabilityError`, `SunmiPrintJobError`, `SunmiWriteError`,
  `SunmiNativeError`.
- `@super-printer/system-print`'s `SystemPrintError` is now the base class (previously it was the
  catch-all for unclassified native failures) — the catch-all is now named `SystemPrintNativeError`. Code
  doing `catch (e) { e instanceof SystemPrintError }` expecting only the old catch-all behavior will now
  also match `SystemPrintResourceError`/`SystemPrintPresentationError`, since `SystemPrintError` is a
  strict superset now.

`@super-printer/sunmi`'s `SunmiConnection` no longer `implements PrinterConnection` (that interface no
longer exists) but keeps the exact same public method names (`connect`/`disconnect`/`isConnected`/`write`/
`onDisconnect`/`onData`) — call sites that only used those methods directly (not via the deleted `Printer`
wrapper class) need no changes beyond swapping error class imports if they were doing
`instanceof`-based error handling.

Separately, `@super-printer/tcp` has also been removed from this monorepo entirely — a deliberate
product-narrowing decision, not related to the core/hooks cleanup above. There is currently no
general-purpose raw-bytes transport left in this library: `@super-printer/sunmi`'s `SunmiConnection` only
talks to Sunmi's own hardware, and `@super-printer/system-print` is job-based (`printPdf`/`printImage`/
`printHtml`), not a byte stream. `ble`/`bluetooth-classic` remain planned, not yet implemented.

The `@super-printer/hooks` package (`usePrinter`) has been removed with no replacement. Consumers using it
should manage connect/disconnect lifecycle themselves via the connection class directly.

Also bundled into this release: `@super-printer/sunmi`'s `SunmiConnection.connect()` now correctly
coalesces concurrent calls (previously a latent bug — two overlapping `connect()` calls could cause the
first caller to spuriously time out even though the printer connected successfully).
