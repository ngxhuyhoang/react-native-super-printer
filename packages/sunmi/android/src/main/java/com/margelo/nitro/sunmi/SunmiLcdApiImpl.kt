package com.margelo.nitro.sunmi

import android.graphics.BitmapFactory
import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import com.sunmi.printerx.SdkException
import com.sunmi.printerx.api.LcdApi

/** Only present on specific hardware (T1 MINI, T2 MINI, D3 MINI) — the real SDK throws
 *  `SdkException(NOT_FUNC)` ("Unsupported function") on other hardware, which `toSunmiError()`
 *  maps to `SUNMI_UNSUPPORTED` -> `SunmiCapabilityError` on the TS side. */
class SunmiLcdApiImpl(private val native: LcdApi) : HybridSunmiLcdApiSpec() {
  override fun config(command: SunmiLcdCommand): Promise<Unit> = Promise.async {
    try {
      native.config(command.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun showText(text: String, size: Double?, fill: Boolean?): Promise<Unit> = Promise.async {
    try {
      native.showText(text, (size ?: 32.0).toInt(), fill ?: false)
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun showTexts(text: Array<String>, align: DoubleArray): Promise<Unit> = Promise.async {
    try {
      native.showTexts(text, align.map { it.toInt() }.toIntArray())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun showBitmap(bitmap: ArrayBuffer): Promise<Unit> = Promise.async {
    try {
      val bytes = bitmap.toByteArray()
      val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        ?: throw IllegalArgumentException("SUNMI_INVALID_ARGUMENT: could not decode bitmap bytes.")
      native.showBitmap(decoded)
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun showDigital(digital: String): Promise<Unit> = Promise.async {
    try {
      native.showDigital(digital)
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }
}
