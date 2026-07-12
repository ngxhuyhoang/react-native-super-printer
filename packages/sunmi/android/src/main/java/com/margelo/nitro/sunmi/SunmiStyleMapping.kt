package com.margelo.nitro.sunmi

import com.sunmi.printerx.style.AreaStyle
import com.sunmi.printerx.style.BarcodeStyle
import com.sunmi.printerx.style.BitmapStyle
import com.sunmi.printerx.style.FileStyle
import com.sunmi.printerx.style.LabelStyle
import com.sunmi.printerx.style.LineStyle
import com.sunmi.printerx.style.QrStyle
import com.sunmi.printerx.style.TextStyle

/**
 * Builds real `com.sunmi.printerx.style.*` objects from this package's Nitro-generated style
 * data classes (`com.margelo.nitro.sunmi.*`, mirroring `src/types.ts`'s structs). Every
 * extension is declared on a NULLABLE receiver (`SunmiXStyle?`) so an absent/omitted style
 * argument from JS maps directly onto Sunmi's own `getStyle()` defaults, without needing to
 * construct a dummy all-null placeholder instance at every call site.
 *
 * Nitro represents all numbers as `Double?`; the real Sunmi style setters take `Int`, hence the
 * `.toInt()` conversions throughout.
 */

fun SunmiLineStyle?.toNativeLineStyle(): LineStyle {
  var style = LineStyle.getStyle()
  if (this == null) return style
  align?.let { style = style.setAlign(it.toNative()) }
  width?.let { style = style.setWidth(it.toInt()) }
  height?.let { style = style.setHeight(it.toInt()) }
  posX?.let { style = style.setPosX(it.toInt()) }
  renderColor?.let { style = style.setRenderColor(it.toNative()) }
  rotate?.let { style = style.setRotate(it.toNative()) }
  return style
}

fun SunmiCanvasStyle?.toNativeLabelStyle(): LabelStyle {
  var style = LabelStyle.getStyle()
  if (this == null) return style
  align?.let { style = style.setAlign(it.toNative()) }
  width?.let { style = style.setWidth(it.toInt()) }
  height?.let { style = style.setHeight(it.toInt()) }
  posX?.let { style = style.setPosX(it.toInt()) }
  posY?.let { style = style.setPosY(it.toInt()) }
  renderColor?.let { style = style.setRenderColor(it.toNative()) }
  reverse?.let { style = style.enableReverse(it) }
  mirror?.let { style = style.enableMirror(it) }
  back?.let { style = style.enableBack(it) }
  tear?.let { style = style.enableTear(it) }
  return style
}

fun SunmiTextStyle?.toNative(): TextStyle {
  var style = TextStyle.getStyle()
  if (this == null) return style
  textSize?.let { style = style.setTextSize(it.toInt()) }
  textWidthRatio?.let { style = style.setTextWidthRatio(it.toInt()) }
  textHeightRatio?.let { style = style.setTextHeightRatio(it.toInt()) }
  textSpace?.let { style = style.setTextSpace(it.toInt()) }
  bold?.let { style = style.enableBold(it) }
  underline?.let { style = style.enableUnderline(it) }
  strikethrough?.let { style = style.enableStrikethrough(it) }
  italics?.let { style = style.enableItalics(it) }
  invert?.let { style = style.enableInvert(it) }
  antiColor?.let { style = style.enableAntiColor(it) }
  font?.let { style = style.setFont(it) }
  posX?.let { style = style.setPosX(it.toInt()) }
  posY?.let { style = style.setPosY(it.toInt()) }
  width?.let { style = style.setWidth(it.toInt()) }
  height?.let { style = style.setHeight(it.toInt()) }
  rotate?.let { style = style.setRotate(it.toNative()) }
  align?.let { style = style.setAlign(it.toNative()) }
  return style
}

/** Only `align` is honored per-column (Sunmi docs: service >= 6.5.0 for even that much). */
fun SunmiColumnTextStyle?.toNative(): TextStyle {
  var style = TextStyle.getStyle()
  if (this == null) return style
  align?.let { style = style.setAlign(it.toNative()) }
  return style
}

fun SunmiBarcodeStyle?.toNative(): BarcodeStyle {
  var style = BarcodeStyle.getStyle()
  if (this == null) return style
  dotWidth?.let { style = style.setDotWidth(it.toInt()) }
  barHeight?.let { style = style.setBarHeight(it.toInt()) }
  readable?.let { style = style.setReadable(it.toNative()) }
  symbology?.let { style = style.setSymbology(it.toNative()) }
  align?.let { style = style.setAlign(it.toNative()) }
  width?.let { style = style.setWidth(it.toInt()) }
  height?.let { style = style.setHeight(it.toInt()) }
  posX?.let { style = style.setPosX(it.toInt()) }
  posY?.let { style = style.setPosY(it.toInt()) }
  rotate?.let { style = style.setRotate(it.toNative()) }
  return style
}

fun SunmiQrStyle?.toNative(): QrStyle {
  var style = QrStyle.getStyle()
  if (this == null) return style
  dot?.let { style = style.setDot(it.toInt()) }
  errorLevel?.let { style = style.setErrorLevel(it.toNative()) }
  width?.let { style = style.setWidth(it.toInt()) }
  height?.let { style = style.setHeight(it.toInt()) }
  posX?.let { style = style.setPosX(it.toInt()) }
  posY?.let { style = style.setPosY(it.toInt()) }
  rotate?.let { style = style.setRotate(it.toNative()) }
  align?.let { style = style.setAlign(it.toNative()) }
  return style
}

fun SunmiBitmapStyle?.toNative(): BitmapStyle {
  var style = BitmapStyle.getStyle()
  if (this == null) return style
  algorithm?.let { style = style.setAlgorithm(it.toNative()) }
  algorithmValue?.let { style = style.setValue(it.toInt()) }
  width?.let { style = style.setWidth(it.toInt()) }
  height?.let { style = style.setHeight(it.toInt()) }
  posX?.let { style = style.setPosX(it.toInt()) }
  posY?.let { style = style.setPosY(it.toInt()) }
  align?.let { style = style.setAlign(it.toNative()) }
  return style
}

fun SunmiAreaStyle.toNative(): AreaStyle {
  var style = AreaStyle.getStyle().setStyle(shape.toNative())
  width?.let { style = style.setWidth(it.toInt()) }
  height?.let { style = style.setHeight(it.toInt()) }
  posX?.let { style = style.setPosX(it.toInt()) }
  posY?.let { style = style.setPosY(it.toInt()) }
  endX?.let { style = style.setEndX(it.toInt()) }
  endY?.let { style = style.setEndY(it.toInt()) }
  thick?.let { style = style.setThick(it.toInt()) }
  return style
}

fun SunmiFileStyle?.toNative(): FileStyle {
  var style = FileStyle.getStyle()
  if (this == null) return style
  copies?.let { style = style.setFileCopies(it.toInt()) }
  duplex?.let { style = style.setFileDuplex(it.toNative()) }
  rotate?.let { style = style.setFileRotate(it.toNative()) }
  collate?.let { style = style.setFileCollate(it) }
  startPage?.let { style = style.setFileStart(it.toInt()) }
  endPage?.let { style = style.setFileEnd(it.toInt()) }
  return style
}
