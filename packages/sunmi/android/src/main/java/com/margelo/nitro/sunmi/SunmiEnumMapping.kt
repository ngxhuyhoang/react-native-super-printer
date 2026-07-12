package com.margelo.nitro.sunmi

import com.sunmi.printerx.enums.AccessoryInfo
import com.sunmi.printerx.enums.Align
import com.sunmi.printerx.enums.Command
import com.sunmi.printerx.enums.Density
import com.sunmi.printerx.enums.DividingLine
import com.sunmi.printerx.enums.ErrorLevel
import com.sunmi.printerx.enums.FileDuplex
import com.sunmi.printerx.enums.FontType
import com.sunmi.printerx.enums.HumanReadable
import com.sunmi.printerx.enums.ImageAlgorithm
import com.sunmi.printerx.enums.PrinterInfo
import com.sunmi.printerx.enums.RenderColor
import com.sunmi.printerx.enums.Rotate
import com.sunmi.printerx.enums.SettingItem
import com.sunmi.printerx.enums.Shape
import com.sunmi.printerx.enums.Speed
import com.sunmi.printerx.enums.Status
import com.sunmi.printerx.enums.Symbology

/**
 * Explicit mappings between this package's Nitro-generated enums (`com.margelo.nitro.sunmi.*`,
 * mirroring the TS unions in `src/types.ts`) and the real `com.sunmi.printerx.enums.*` enums —
 * every member name/value below was confirmed by decompiling the real
 * `com.sunmi:printerx:1.0.20` AAR, not guessed from documentation prose.
 */

fun SunmiAlign.toNative(): Align = when (this) {
  SunmiAlign.DEFAULT -> Align.DEFAULT
  SunmiAlign.LEFT -> Align.LEFT
  SunmiAlign.CENTER -> Align.CENTER
  SunmiAlign.RIGHT -> Align.RIGHT
}

fun SunmiRenderColor.toNative(): RenderColor = when (this) {
  SunmiRenderColor.BLACK -> RenderColor.BLACK
  SunmiRenderColor.RED -> RenderColor.RED
}

fun SunmiLineRotate.toNative(): Rotate = when (this) {
  SunmiLineRotate.ROTATE0 -> Rotate.ROTATE_0
  SunmiLineRotate.ROTATE180 -> Rotate.ROTATE_180
}

fun SunmiCanvasRotate.toNative(): Rotate = when (this) {
  SunmiCanvasRotate.ROTATE0 -> Rotate.ROTATE_0
  SunmiCanvasRotate.ROTATE90 -> Rotate.ROTATE_90
  SunmiCanvasRotate.ROTATE180 -> Rotate.ROTATE_180
  SunmiCanvasRotate.ROTATE270 -> Rotate.ROTATE_270
}

fun SunmiHumanReadable.toNative(): HumanReadable = when (this) {
  SunmiHumanReadable.HIDE -> HumanReadable.HIDE
  SunmiHumanReadable.POSONE -> HumanReadable.POS_ONE
  SunmiHumanReadable.POSTWO -> HumanReadable.POS_TWO
  SunmiHumanReadable.POSTHREE -> HumanReadable.POS_THREE
}

fun SunmiBarcodeSymbology.toNative(): Symbology = when (this) {
  SunmiBarcodeSymbology.UPCA -> Symbology.UPCA
  SunmiBarcodeSymbology.UPCE -> Symbology.UPCE
  SunmiBarcodeSymbology.EAN13 -> Symbology.EAN13
  SunmiBarcodeSymbology.EAN8 -> Symbology.EAN8
  SunmiBarcodeSymbology.CODE39 -> Symbology.CODE39
  SunmiBarcodeSymbology.ITF -> Symbology.ITF
  SunmiBarcodeSymbology.CODABAR -> Symbology.CODABAR
  SunmiBarcodeSymbology.CODE93 -> Symbology.CODE93
  SunmiBarcodeSymbology.CODE128 -> Symbology.CODE128
  SunmiBarcodeSymbology.EAN128 -> Symbology.EAN128
  SunmiBarcodeSymbology.CODE128A -> Symbology.CODE128A
  SunmiBarcodeSymbology.ITFC -> Symbology.ITF_C
  SunmiBarcodeSymbology.CODE39S -> Symbology.CODE39_S
  SunmiBarcodeSymbology.CODE39C -> Symbology.CODE39_C
  SunmiBarcodeSymbology.EAN13_2 -> Symbology.EAN13_2
  SunmiBarcodeSymbology.UPCA_2 -> Symbology.UPCA_2
  SunmiBarcodeSymbology.UPCA_5 -> Symbology.UPCA_5
  SunmiBarcodeSymbology.EAN13_5 -> Symbology.EAN13_5
  SunmiBarcodeSymbology.EAN8_2 -> Symbology.EAN8_2
  SunmiBarcodeSymbology.EAN8_5 -> Symbology.EAN8_5
  SunmiBarcodeSymbology.UPCE_2 -> Symbology.UPCE_2
  SunmiBarcodeSymbology.UPCE_5 -> Symbology.UPCE_5
}

fun SunmiQrErrorLevel.toNative(): ErrorLevel = when (this) {
  SunmiQrErrorLevel.L -> ErrorLevel.L
  SunmiQrErrorLevel.M -> ErrorLevel.M
  SunmiQrErrorLevel.Q -> ErrorLevel.Q
  SunmiQrErrorLevel.H -> ErrorLevel.H
}

fun SunmiImageAlgorithm.toNative(): ImageAlgorithm = when (this) {
  SunmiImageAlgorithm.BINARIZATION -> ImageAlgorithm.BINARIZATION
  SunmiImageAlgorithm.DITHERING -> ImageAlgorithm.DITHERING
}

fun SunmiDividingLineKind.toNative(): DividingLine = when (this) {
  SunmiDividingLineKind.EMPTY -> DividingLine.EMPTY
  SunmiDividingLineKind.SOLID -> DividingLine.SOLID
  SunmiDividingLineKind.DOTTED -> DividingLine.DOTTED
}

fun SunmiAreaShape.toNative(): Shape = when (this) {
  SunmiAreaShape.RECTFILL -> Shape.RECT_FILL
  SunmiAreaShape.RECTWHITE -> Shape.RECT_WHITE
  SunmiAreaShape.RECTREVERSE -> Shape.RECT_REVERSE
  SunmiAreaShape.BOX -> Shape.BOX
  SunmiAreaShape.CIRCLE -> Shape.CIRCLE
  SunmiAreaShape.OVAL -> Shape.OVAL
  SunmiAreaShape.PATH -> Shape.PATH
}

fun SunmiFontType.toNative(): FontType = when (this) {
  SunmiFontType.DEFAULT -> FontType.Default
  SunmiFontType.SUNMIFONT1 -> FontType.SunmiFont1
  SunmiFontType.SUNMIFONT2 -> FontType.SunmiFont2
  SunmiFontType.SUNMIFONT3 -> FontType.SunmiFont3
}

fun SunmiSpeed.toNative(): Speed = when (this) {
  SunmiSpeed.LOW -> Speed.LOW
  SunmiSpeed.MEDIUM -> Speed.MEDIUM
  SunmiSpeed.HIGH -> Speed.HIGH
}

fun SunmiSettingItem.toNative(): SettingItem = when (this) {
  SunmiSettingItem.TYPE -> SettingItem.TYPE
  SunmiSettingItem.DENSITY -> SettingItem.DENSITY
  SunmiSettingItem.PAPER -> SettingItem.PAPER
  SunmiSettingItem.FONT -> SettingItem.FONT
  SunmiSettingItem.ALL -> SettingItem.ALL
}

fun SunmiLcdCommand.toNative(): Command = when (this) {
  SunmiLcdCommand.INIT -> Command.INIT
  SunmiLcdCommand.WAKE -> Command.WAKE
  SunmiLcdCommand.SLEEP -> Command.SLEEP
  SunmiLcdCommand.CLEAR -> Command.CLEAR
}

fun SunmiPrinterInfoKey.toNative(): PrinterInfo = when (this) {
  SunmiPrinterInfoKey.ID -> PrinterInfo.ID
  SunmiPrinterInfoKey.NAME -> PrinterInfo.NAME
  SunmiPrinterInfoKey.VERSION -> PrinterInfo.VERSION
  SunmiPrinterInfoKey.DISTANCE -> PrinterInfo.DISTANCE
  SunmiPrinterInfoKey.CUTTER -> PrinterInfo.CUTTER
  SunmiPrinterInfoKey.HOT -> PrinterInfo.HOT
  SunmiPrinterInfoKey.DENSITY -> PrinterInfo.DENSITY
  SunmiPrinterInfoKey.TYPE -> PrinterInfo.TYPE
  SunmiPrinterInfoKey.PAPER -> PrinterInfo.PAPER
  SunmiPrinterInfoKey.GRAY -> PrinterInfo.GRAY
}

fun SunmiAccessoryInfoKey.toNative(): AccessoryInfo = when (this) {
  SunmiAccessoryInfoKey.ID -> AccessoryInfo.ID
  SunmiAccessoryInfoKey.NAME -> AccessoryInfo.NAME
  SunmiAccessoryInfoKey.VERSION -> AccessoryInfo.VERSION
}

fun SunmiFileDuplex.toNative(): FileDuplex = when (this) {
  SunmiFileDuplex.SINGLE -> FileDuplex.SINGLE
  SunmiFileDuplex.DOUBLESHORT -> FileDuplex.DOUBLE_SHORT
  SunmiFileDuplex.DOUBLELONG -> FileDuplex.DOUBLE_LONG
}

fun SunmiDensity.toNative(): Density = when (this) {
  SunmiDensity.P70 -> Density.P70
  SunmiDensity.P75 -> Density.P75
  SunmiDensity.P80 -> Density.P80
  SunmiDensity.P85 -> Density.P85
  SunmiDensity.P90 -> Density.P90
  SunmiDensity.P95 -> Density.P95
  SunmiDensity.P100 -> Density.P100
  SunmiDensity.P105 -> Density.P105
  SunmiDensity.P110 -> Density.P110
  SunmiDensity.P115 -> Density.P115
  SunmiDensity.P120 -> Density.P120
  SunmiDensity.P125 -> Density.P125
  SunmiDensity.P130 -> Density.P130
}

/** Reverse mapping: native `Status` -> the Nitro-generated `SunmiPrinterStatus`. */
fun Status.toSunmi(): SunmiPrinterStatus = when (this) {
  Status.READY -> SunmiPrinterStatus.READY
  Status.OFFLINE -> SunmiPrinterStatus.OFFLINE
  Status.COMM -> SunmiPrinterStatus.COMMERROR
  Status.UNKNOWN -> SunmiPrinterStatus.UNKNOWN
  Status.ERR_PAPER_OUT -> SunmiPrinterStatus.ERRPAPEROUT
  Status.ERR_PAPER_JAM -> SunmiPrinterStatus.ERRPAPERJAM
  Status.ERR_PAPER_MISMATCH -> SunmiPrinterStatus.ERRPAPERMISMATCH
  Status.ERR_PRINTER_HOT -> SunmiPrinterStatus.ERRPRINTERHOT
  Status.ERR_MOTOR_HOT -> SunmiPrinterStatus.ERRMOTORHOT
  Status.ERR_COVER -> SunmiPrinterStatus.ERRCOVER
  Status.ERR_COVER_INCOMPLETE -> SunmiPrinterStatus.ERRCOVERINCOMPLETE
  Status.ERR_CUTTER -> SunmiPrinterStatus.ERRCUTTER
  Status.ERR_CARTRIDGE_LOSS -> SunmiPrinterStatus.ERRCARTRIDGELOSS
  Status.ERR_CARTRIDGE_MISMATCH -> SunmiPrinterStatus.ERRCARTRIDGEMISMATCH
  Status.ERR_CARTRIDGE_EMPTY -> SunmiPrinterStatus.ERRCARTRIDGEEMPTY
  Status.ERR_DUPLEX_LOSS -> SunmiPrinterStatus.ERRDUPLEXLOSS
  Status.ERR_CARTON_LOSS -> SunmiPrinterStatus.ERRCARTONLOSS
  Status.ERR_CARTON_MISMATCH -> SunmiPrinterStatus.ERRCARTONMISMATCH
  Status.ERR_CARTON_EMPTY -> SunmiPrinterStatus.ERRCARTONEMPTY
  Status.ERR_DRUM_LOSS -> SunmiPrinterStatus.ERRDRUMLOSS
  Status.ERR_DRUM_MISMATCH -> SunmiPrinterStatus.ERRDRUMMISMATCH
  Status.ERR_DRUM_EMPTY -> SunmiPrinterStatus.ERRDRUMEMPTY
  Status.ERR_STEP -> SunmiPrinterStatus.ERRSTEP
  Status.WARN_THERMAL_PAPER -> SunmiPrinterStatus.WARNTHERMALPAPER
  Status.WARN_STANDARD_PAPER -> SunmiPrinterStatus.WARNSTANDARDPAPER
  Status.WARN_SPECIAL_PAPER -> SunmiPrinterStatus.WARNSPECIALPAPER
  Status.WARN_CARTRIDGE -> SunmiPrinterStatus.WARNCARTRIDGE
  Status.WARN_PICK_PAPER -> SunmiPrinterStatus.WARNPICKPAPER
}
