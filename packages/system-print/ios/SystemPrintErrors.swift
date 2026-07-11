import NitroModules

/// Builds a `"SYSPRINT_<CODE>: message"`-prefixed `RuntimeError` before it crosses the JSI
/// boundary — Nitro only round-trips a thrown value's description string, never a custom
/// exception subclass, so this prefix is the only channel available for the TS side's
/// `mapNativeError` to classify the failure without guessing from free-text. Same convention as
/// the Android side's `SystemPrintErrors.kt`.
enum SystemPrintErrors {
  static func invalidUri(_ raw: String) -> RuntimeError {
    RuntimeError("SYSPRINT_INVALID_URI: unsupported URI scheme: \(raw)")
  }

  static func fileNotFound(_ path: String) -> RuntimeError {
    RuntimeError("SYSPRINT_FILE_NOT_FOUND: could not open \(path)")
  }

  static func unreadableContent(_ name: String) -> RuntimeError {
    RuntimeError("SYSPRINT_UNREADABLE_CONTENT: could not decode \(name)")
  }

  static func noViewController() -> RuntimeError {
    RuntimeError("SYSPRINT_NO_VIEW_CONTROLLER: no active window scene available to present from")
  }

  static func presentFailed(_ detail: String) -> RuntimeError {
    RuntimeError("SYSPRINT_PRESENT_FAILED: \(detail)")
  }

  static func invalidArgument(_ detail: String) -> RuntimeError {
    RuntimeError("SYSPRINT_INVALID_ARGUMENT: \(detail)")
  }
}
