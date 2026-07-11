package com.margelo.nitro.systemprint

/**
 * Builds a `"SYSPRINT_<CODE>: message"`-prefixed `Throwable` before it crosses the JSI boundary
 * — Nitro only round-trips a thrown value's `.message` string, never a custom exception
 * subclass, so this prefix is the only channel available for the TS side's `mapNativeError` to
 * classify the failure without guessing from free-text. Same convention as
 * `@super-printer/sunmi`'s `SunmiErrors.kt`.
 */
internal object SystemPrintErrors {
  fun invalidUri(raw: String): Throwable =
    IllegalStateException("SYSPRINT_INVALID_URI: unsupported URI scheme: $raw")

  fun fileNotFound(uri: String, cause: Throwable? = null): Throwable =
    IllegalStateException("SYSPRINT_FILE_NOT_FOUND: could not open $uri", cause)

  fun unreadableContent(uri: String, cause: Throwable? = null): Throwable =
    IllegalStateException("SYSPRINT_UNREADABLE_CONTENT: could not decode $uri", cause)

  fun noActivity(): Throwable =
    IllegalStateException("SYSPRINT_NO_ACTIVITY: no current Activity available to present from")

  fun htmlRenderFailed(detail: String?, cause: Throwable? = null): Throwable =
    IllegalStateException("SYSPRINT_HTML_RENDER_FAILED: ${detail ?: "page load failed"}", cause)

  fun presentFailed(cause: Throwable? = null): Throwable =
    IllegalStateException("SYSPRINT_PRESENT_FAILED: ${cause?.message ?: "PrintManager rejected the job"}", cause)

  fun native(message: String, cause: Throwable? = null): Throwable =
    IllegalStateException("SYSPRINT_NATIVE: $message", cause)
}
