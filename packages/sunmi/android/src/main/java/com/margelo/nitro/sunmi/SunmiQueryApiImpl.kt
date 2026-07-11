package com.margelo.nitro.sunmi

import com.margelo.nitro.core.NullType
import com.margelo.nitro.core.Promise
import com.sunmi.printerx.SdkException
import com.sunmi.printerx.api.QueryApi

/** `getStatus()`/`getInfo()` are Promise-returning (never `Sync<T>`) — Sunmi's own docs warn
 *  these calls are slow and recommend running them off the main thread; `Promise.async` already
 *  dispatches off the JS thread by default, which is exactly what that guidance calls for. */
class SunmiQueryApiImpl(private val native: QueryApi) : HybridSunmiQueryApiSpec() {
  override fun getStatus(): Promise<SunmiPrinterStatus> = Promise.async {
    try {
      native.getStatus().toSunmi()
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun getInfo(info: SunmiPrinterInfoKey): Promise<Variant_NullType_String> = Promise.async {
    try {
      native.getInfo(info.toNative()).toVariant()
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun getAccessoryInfo(info: SunmiAccessoryInfoKey): Promise<Variant_NullType_String> = Promise.async {
    try {
      native.getAccessoryInfo(info.toNative()).toVariant()
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }
}

private fun String?.toVariant(): Variant_NullType_String =
  if (this == null) Variant_NullType_String.create(NullType.NULL) else Variant_NullType_String.create(this)
