package com.margelo.nitro.sunmi

import com.sunmi.printerx.PrinterSdk
import com.sunmi.printerx.SdkException

/**
 * One bound native `PrinterSdk.Printer` instance, produced only by
 * `SunmiPrinterModuleImpl.startDiscovery`'s callbacks — NOT in `nitro.json`'s autolinking map,
 * never constructed via `NitroModules.createHybridObject`. Each sub-API getter below wraps the
 * corresponding native `xxxApi()` call, lazily, the first time it's read from JS — this is
 * "HybridObject composition": nitrogen generates each of these as a strongly-typed property
 * reference (`abstract val lineApi: HybridSunmiLineApiSpec`, confirmed by inspecting the
 * generated spec), not the type-erased `AnyHybridObject` fallback.
 */
class SunmiPrinterHandleImpl(private val native: PrinterSdk.Printer) : HybridSunmiPrinterHandleSpec() {
  override val id: String
    get() = native.toString()

  override val lineApi: HybridSunmiLineApiSpec by lazy {
    try {
      SunmiLineApiImpl(native.lineApi())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override val canvasApi: HybridSunmiCanvasApiSpec by lazy {
    try {
      SunmiCanvasApiImpl(native.canvasApi())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override val fileApi: HybridSunmiFileApiSpec by lazy {
    try {
      SunmiFileApiImpl(native.fileApi())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override val queryApi: HybridSunmiQueryApiSpec by lazy {
    try {
      SunmiQueryApiImpl(native.queryApi())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override val commandApi: HybridSunmiCommandApiSpec by lazy {
    try {
      SunmiCommandApiImpl(native.commandApi())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override val cashDrawerApi: HybridSunmiCashDrawerApiSpec by lazy {
    try {
      SunmiCashDrawerApiImpl(native.cashDrawerApi())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override val lcdApi: HybridSunmiLcdApiSpec by lazy {
    try {
      SunmiLcdApiImpl(native.lcdApi())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }
}
