package com.margelo.nitro.sunmi

import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise
import com.sunmi.printerx.PrinterSdk
import com.sunmi.printerx.SdkException

/**
 * The single autolinked entry point (`nitro.json`'s only `autolinking` entry) — has a zero-arg
 * constructor, as nitrogen's autolinking requires. Every other HybridObject in this package
 * (`SunmiPrinterHandleImpl` and its 7 sub-API wrappers) is constructed by wrapping an
 * already-bound native object, never via `NitroModules.createHybridObject`.
 */
class SunmiPrinterModuleImpl : HybridSunmiPrinterModuleSpec() {
  override fun startDiscovery(
    onDefaultPrinter: (printer: HybridSunmiPrinterHandleSpec) -> Unit,
    onPrinters: (printers: Array<HybridSunmiPrinterHandleSpec>) -> Unit,
  ) {
    val context = NitroModules.applicationContext
      ?: throw IllegalStateException("SUNMI_NOT_CONNECTED: no ReactApplicationContext available.")
    try {
      PrinterSdk.getInstance().getPrinter(context, object : PrinterSdk.PrinterListen {
        override fun onDefPrinter(printer: PrinterSdk.Printer) {
          onDefaultPrinter(SunmiPrinterHandleImpl(printer))
        }

        override fun onPrinters(printers: MutableList<PrinterSdk.Printer>) {
          onPrinters(printers.map { SunmiPrinterHandleImpl(it) }.toTypedArray())
        }
      })
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun stopDiscovery() {
    PrinterSdk.getInstance().destroy()
  }

  override fun setLogging(enabled: Boolean, tag: String) {
    PrinterSdk.getInstance().log(enabled, tag)
  }

  override fun startSettings(item: SunmiSettingItem): Promise<Boolean> = Promise.async {
    val activity = NitroModules.applicationContext?.currentActivity
      ?: return@async false
    PrinterSdk.getInstance().startSettings(activity, item.toNative())
  }

  override fun setDensity(density: SunmiDensity): Promise<Unit> = Promise.async {
    val context = NitroModules.applicationContext
      ?: throw IllegalStateException("SUNMI_NOT_CONNECTED: no ReactApplicationContext available.")
    try {
      PrinterSdk.getInstance().setSunmiPrinterDensity(context, density.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun setFontType(fontType: SunmiFontType): Promise<Unit> = Promise.async {
    val context = NitroModules.applicationContext
      ?: throw IllegalStateException("SUNMI_NOT_CONNECTED: no ReactApplicationContext available.")
    try {
      PrinterSdk.getInstance().setSunmiPrinterFontType(context, fontType.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun setSpeed(speed: SunmiSpeed): Promise<Unit> = Promise.async {
    val context = NitroModules.applicationContext
      ?: throw IllegalStateException("SUNMI_NOT_CONNECTED: no ReactApplicationContext available.")
    try {
      PrinterSdk.getInstance().setSunmiPrinterSpeed(context, speed.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun setAlert(enabled: Boolean): Promise<Unit> = Promise.async {
    val context = NitroModules.applicationContext
      ?: throw IllegalStateException("SUNMI_NOT_CONNECTED: no ReactApplicationContext available.")
    try {
      PrinterSdk.getInstance().setSunmiPrinterAlert(context, enabled)
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun setBootAlert(enabled: Boolean): Promise<Unit> = Promise.async {
    val context = NitroModules.applicationContext
      ?: throw IllegalStateException("SUNMI_NOT_CONNECTED: no ReactApplicationContext available.")
    try {
      PrinterSdk.getInstance().setSunmiPrinterBootAlert(context, enabled)
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }
}
