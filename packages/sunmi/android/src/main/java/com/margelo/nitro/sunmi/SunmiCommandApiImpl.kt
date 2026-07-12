package com.margelo.nitro.sunmi

import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import com.sunmi.printerx.SdkException
import com.sunmi.printerx.api.CommandApi

/**
 * Raw ESC/POS/TSPL/ZPL byte passthrough — backs `SunmiConnection`, the standalone TS-side
 * connect/write/disconnect wrapper. This is the only HybridObject `@super-printer/escpos` and
 * `@super-printer/tspl` need to reach through, indirectly, via that wrapper.
 */
class SunmiCommandApiImpl(private val native: CommandApi) : HybridSunmiCommandApiSpec() {
  override fun sendEscCommand(data: ArrayBuffer): Promise<Unit> = Promise.async {
    try {
      native.sendEscCommand(data.toByteArray())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun sendTsplCommand(data: ArrayBuffer): Promise<Unit> = Promise.async {
    try {
      native.sendTsplCommand(data.toByteArray())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun sendZplCommand(data: ArrayBuffer): Promise<Unit> = Promise.async {
    try {
      native.sendZplCommand(data.toByteArray())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }
}
