package com.margelo.nitro.sunmi

import android.graphics.BitmapFactory
import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import com.sunmi.printerx.SdkException
import com.sunmi.printerx.api.CanvasApi

class SunmiCanvasApiImpl(private val native: CanvasApi) : HybridSunmiCanvasApiSpec() {
  override fun initCanvas(style: SunmiCanvasStyle): Promise<Unit> = Promise.async {
    try {
      native.initCanvas(style.toNativeLabelStyle())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun renderText(text: String, style: SunmiTextStyle): Promise<Unit> = Promise.async {
    try {
      native.renderText(text, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun renderBarCode(code: String, style: SunmiBarcodeStyle?): Promise<Unit> = Promise.async {
    try {
      native.renderBarCode(code, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun renderQrCode(text: String, style: SunmiQrStyle?): Promise<Unit> = Promise.async {
    try {
      native.renderQrCode(text, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun renderBitmap(bitmap: ArrayBuffer, style: SunmiBitmapStyle?): Promise<Unit> = Promise.async {
    try {
      val bytes = bitmap.toByteArray()
      val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        ?: throw IllegalArgumentException("SUNMI_INVALID_ARGUMENT: could not decode bitmap bytes.")
      native.renderBitmap(decoded, style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun renderArea(style: SunmiAreaStyle): Promise<Unit> = Promise.async {
    try {
      native.renderArea(style.toNative())
    } catch (e: SdkException) {
      throw e.toSunmiError()
    }
  }

  override fun printCanvas(copies: Double): Promise<Unit> = submitPrintJob { result ->
    native.printCanvas(copies.toInt(), result)
  }
}
