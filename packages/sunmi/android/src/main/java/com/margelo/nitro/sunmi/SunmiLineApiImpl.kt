package com.margelo.nitro.sunmi

import android.graphics.BitmapFactory
import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import com.sunmi.printerx.SdkException
import com.sunmi.printerx.api.LineApi

class SunmiLineApiImpl(private val native: LineApi) : HybridSunmiLineApiSpec() {
  override fun initLine(style: SunmiLineStyle): Promise<Unit> = Promise.async {
    try {
      native.initLine(style.toNativeLineStyle())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun addText(text: String, style: SunmiTextStyle?): Promise<Unit> = Promise.async {
    try {
      native.addText(text, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun printText(text: String, style: SunmiTextStyle?): Promise<Unit> = Promise.async {
    try {
      native.printText(text, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun printTexts(
    text: Array<String>,
    colsWidthRatio: DoubleArray,
    styles: Array<SunmiColumnTextStyle>?,
  ): Promise<Unit> = Promise.async {
    try {
      val nativeStyles = (styles ?: emptyArray()).map { it.toNative() }.toTypedArray()
      native.printTexts(text, colsWidthRatio.map { it.toInt() }.toIntArray(), nativeStyles)
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun printBarCode(code: String, style: SunmiBarcodeStyle?): Promise<Unit> = Promise.async {
    try {
      native.printBarCode(code, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun printQrCode(code: String, style: SunmiQrStyle?): Promise<Unit> = Promise.async {
    try {
      native.printQrCode(code, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun printBitmap(bitmap: ArrayBuffer, style: SunmiBitmapStyle?): Promise<Unit> = Promise.async {
    try {
      val bytes = bitmap.toByteArray()
      val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        ?: throw IllegalArgumentException("SUNMI_INVALID_ARGUMENT: could not decode bitmap bytes.")
      native.printBitmap(decoded, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun printDividingLine(style: SunmiDividingLineStyle, offsetPx: Double): Promise<Unit> = Promise.async {
    try {
      native.printDividingLine(style.kind.toNative(), offsetPx.toInt())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun autoOut(): Promise<Unit> = Promise.async {
    try {
      native.autoOut()
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun enableTransMode(enable: Boolean): Promise<Unit> = Promise.async {
    try {
      native.enableTransMode(enable)
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun printTrans(): Promise<Unit> = submitPrintJob { result ->
    native.printTrans(result)
  }
}
