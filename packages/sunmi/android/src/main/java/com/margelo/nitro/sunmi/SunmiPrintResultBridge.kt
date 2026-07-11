package com.margelo.nitro.sunmi

import com.margelo.nitro.core.Promise
import com.sunmi.printerx.SdkException
import com.sunmi.printerx.api.PrintResult

/**
 * Bridges a Sunmi `PrintResult` callback (`resultCode`/`message`, `resultCode < 0` = failure)
 * into a Nitro `Promise<Unit>`. Used by every native call that submits a print job
 * (`printTrans`, `printCanvas`, `printFile`, `CashDrawerApi.open`) instead of exposing the
 * listener itself to JS — the Promise IS the result channel.
 *
 * [submit] receives the constructed `PrintResult` and is expected to pass it into the matching
 * native `xxxApi()` call; any `SdkException` thrown synchronously by that call itself (as
 * opposed to reported later via the callback) is also routed into the same rejection.
 */
internal fun submitPrintJob(submit: (PrintResult) -> Unit): Promise<Unit> {
  val promise = Promise<Unit>()
  val listener = object : PrintResult() {
    override fun onResult(resultCode: Int, message: String?) {
      if (resultCode >= 0) {
        promise.resolve(Unit)
      } else {
        promise.reject(IllegalStateException(sunmiJobFailedMessage(resultCode, message)))
      }
    }
  }
  try {
    submit(listener)
  } catch (e: SdkException) {
    promise.reject(e.toSunmiError())
  } catch (e: Throwable) {
    promise.reject(e.toSunmiError())
  }
  return promise
}
