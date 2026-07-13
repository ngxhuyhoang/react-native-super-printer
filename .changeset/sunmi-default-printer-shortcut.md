---
"@super-printer/sunmi": minor
---

Add `SunmiPrinter.getDefaultPrinter()`, `SunmiPrinter.shutdown()`, and the `useSunmiPrinter()` hook.

Getting the built-in printer is now one line — `const printer = await SunmiPrinter.getDefaultPrinter()` — with
no callbacks and no window where printing fails because the printer "isn't ready yet": it resolves only once
the device's print service has actually reported a printer. `discover()` and `useSunmiPrinterDiscovery()` are
unchanged and remain the API for the full printer list and for live add/remove updates.

Three behaviours worth knowing, because you can't guess them from the signature:

- `getDefaultPrinter()` keeps the connection to the print service open for the life of the process. Releasing
  it maps to `PrinterSdk.destroy()`, which would kill the very printer it just handed you. `shutdown()` is the
  escape hatch — it drops the connection, rejects any pending `getDefaultPrinter()`, and lets the next call
  reconnect from scratch. It's mainly there to recover a wedged print service, which this SDK otherwise gives
  you no way to detect or reset.
- It deliberately does **not** fall back to the first printer in the list when the device reports no default —
  it rejects with `SunmiConnectionError` instead. The built-in printer appears in that list under a different
  id and route (`SI_<serial>` rather than `Sunmi_<serial>`), so `printers[0]` would be a genuinely different
  printer, not a stand-in. Use `discover()` if you want to choose from the list.
- A timeout (default 5000ms, configurable via `getDefaultPrinter({ timeoutMs })`) rejects the promise but
  leaves the search running, so retrying is free and resolves as soon as the printer turns up.
- Call it at print time rather than stashing the printer in a long-lived variable. The device's print service
  can restart, and when it does the SDK hands out a fresh printer while the old one goes dead —
  `getDefaultPrinter()` (and `useSunmiPrinter()`) always give you the live one.

Internally, `discover()` now shares a single native discovery listener instead of registering its own. This
fixes two latent bugs: the Sunmi SDK stores its listener in a single field and silently overwrites it, so two
concurrent `discover()` callers (or two components using `useSunmiPrinterDiscovery()`) permanently and silently
killed each other's callbacks; and a double `unsubscribe()` could tear down another caller's live session.

Also fixed: `openSystemSettings`, `setDensity`, `setFontType`, `setSpeed`, `setAlert`, and `setBootAlert` threw
*synchronously* on iOS despite returning a `Promise`, so `.catch()` never saw it. They now reject, like
everything else in the package.
