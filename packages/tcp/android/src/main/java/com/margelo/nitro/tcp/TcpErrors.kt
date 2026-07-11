package com.margelo.nitro.tcp

/**
 * Builds a `"TCP_<CODE>: message"`-prefixed `Throwable` before it crosses the JSI boundary —
 * Nitro only round-trips a thrown value's `.message` string, never a custom exception subclass,
 * so this prefix is the only channel available for the TS side's `mapNativeError` to classify the
 * failure without guessing from free-text. Same convention as `@super-printer/sunmi`'s
 * `SunmiErrors.kt` and `@super-printer/system-print`'s `SystemPrintErrors.kt`.
 */
internal object TcpErrors {
  fun connectionRefused(host: String, port: Int, cause: Throwable? = null): Throwable =
    IllegalStateException("TCP_CONNECTION_REFUSED: connection to $host:$port was refused", cause)

  fun hostUnreachable(host: String, port: Int, cause: Throwable? = null): Throwable =
    IllegalStateException("TCP_HOST_UNREACHABLE: $host:$port is unreachable", cause)

  fun timeout(host: String, port: Int, timeoutMs: Int): Throwable =
    IllegalStateException("TCP_TIMEOUT: connect to $host:$port did not complete within ${timeoutMs}ms")

  fun notConnected(): Throwable = IllegalStateException("TCP_NOT_CONNECTED: socket is not connected")

  fun writeFailed(cause: Throwable? = null): Throwable =
    IllegalStateException("TCP_WRITE_FAILED: ${cause?.message ?: "write failed"}", cause)

  fun native(message: String, cause: Throwable? = null): Throwable =
    IllegalStateException("TCP_NATIVE: $message", cause)
}
