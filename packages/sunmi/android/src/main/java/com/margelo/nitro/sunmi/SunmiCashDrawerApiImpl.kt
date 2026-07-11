package com.margelo.nitro.sunmi

import com.margelo.nitro.core.Promise
import com.sunmi.printerx.SdkException
import com.sunmi.printerx.api.CashDrawerApi

class SunmiCashDrawerApiImpl(private val native: CashDrawerApi) : HybridSunmiCashDrawerApiSpec() {
  override fun open(): Promise<Unit> = submitPrintJob { result ->
    native.open(result)
  }

  override fun isOpen(): Promise<Boolean> = Promise.async {
    try {
      native.isOpen()
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }
}
