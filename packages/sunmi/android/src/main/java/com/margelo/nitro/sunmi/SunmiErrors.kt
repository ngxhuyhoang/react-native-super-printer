package com.margelo.nitro.sunmi

import com.sunmi.printerx.SdkException

/**
 * Normalizes every exception this package can encounter into a message with a
 * machine-parseable "SUNMI_<CODE>: message" prefix before it crosses the JSI boundary — Nitro
 * only round-trips a thrown value's `.message` string, never a custom exception subclass, so
 * this prefix is the only channel available for the TS side's `mapNativeError` to classify the
 * failure without guessing from free-text.
 *
 * The `com.sunmi.printerx.SdkException` message strings below are the REAL literal values
 * baked into `com.sunmi:printerx:1.0.20` (decompiled and confirmed, not guessed):
 *   NOT_FOUND    = "Not found print service"
 *   NOT_INIT     = "Not initialized"
 *   NOT_CONNECT  = "Print service disconnected"
 *   NOT_FUNC     = "Unsupported function"
 *   NOT_READ     = "Unsupported printer info"
 *   NOT_PARAM    = "Unsupported param : "
 *   ERROR_LISTEN = "A listening callback must be specified"
 */
fun Throwable.toSunmiError(): Throwable {
  val raw = message ?: this::class.java.simpleName
  if (this is SdkException) {
    val code = when {
      raw.startsWith(SdkException.NOT_FOUND) -> "SUNMI_NOT_CONNECTED"
      raw.startsWith(SdkException.NOT_INIT) -> "SUNMI_NOT_CONNECTED"
      raw.startsWith(SdkException.NOT_CONNECT) -> "SUNMI_NOT_CONNECTED"
      raw.startsWith(SdkException.NOT_FUNC) -> "SUNMI_UNSUPPORTED"
      raw.startsWith(SdkException.NOT_READ) -> "SUNMI_UNSUPPORTED"
      raw.startsWith(SdkException.NOT_PARAM) -> "SUNMI_UNSUPPORTED"
      raw.startsWith(SdkException.ERROR_LISTEN) -> "SUNMI_INVALID_ARGUMENT"
      else -> "SUNMI_NATIVE"
    }
    return IllegalStateException("$code: $raw", this)
  }
  return IllegalStateException("SUNMI_NATIVE: $raw", this)
}

/** Builds the "SUNMI_JOB_FAILED" message a `PrintResult`/`CashDrawerApi.open` rejection carries,
 *  parsed back out by the TS side's `mapNativeError` into a `resultCode`-bearing error. */
fun sunmiJobFailedMessage(resultCode: Int, message: String?): String {
  return "SUNMI_JOB_FAILED: resultCode=$resultCode message=${message ?: ""}"
}
