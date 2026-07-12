/**
 * Shared enums and structs referenced by this package's *.nitro.ts specs.
 *
 * Enums are named type aliases, never inline unions in a method signature —
 * nitrogen only treats a string-literal union as a native enum when it
 * resolves to a type-alias symbol.
 *
 * A few ranges whose exact native enum spelling Sunmi's docs didn't give
 * verbatim (`Density`, `FileDuplex`) are modeled conservatively (a plain
 * validated number, or a small guessed union) rather than invented outright —
 * flagged inline. Verify against the real `com.sunmi:printerx` SDK before
 * relying on them.
 */

export type Unsubscribe = () => void;

/** `com.sunmi.printerx.enums.Align`: 'default' behaves as left-aligned but is a distinct value. */
export type SunmiAlign = 'default' | 'left' | 'center' | 'right';
/** Dual-color (black/red) printers only; ignored on single-color hardware. */
export type SunmiRenderColor = 'black' | 'red';
export type SunmiLineRotate = 'rotate0' | 'rotate180';
export type SunmiCanvasRotate = 'rotate0' | 'rotate90' | 'rotate180' | 'rotate270';
/**
 * `com.sunmi.printerx.enums.HumanReadable` — ONE native enum, reused as-is by both
 * `SunmiPrinter.printBarcode` (line mode) and `renderBarcode` (canvas/label mode), but its
 * visual meaning is mode-dependent (confirmed against both SDK docs pages, not guessed):
 * - Line mode: `'posOne'` = above the barcode, `'posTwo'` = below, `'posThree'` = both above and below.
 * - Canvas/label mode: `'posOne'` = bottom-left, `'posTwo'` = bottom-center, `'posThree'` = bottom-right.
 * Named after the native enum (not either mode's specific meaning) precisely because of that
 * split — see `SunmiPrinter.printBarcode`/`renderBarcode`'s own doc comments for the per-mode
 * reminder at the call site.
 */
export type SunmiHumanReadable = 'hide' | 'posOne' | 'posTwo' | 'posThree';
export type SunmiBarcodeSymbology =
  | 'upcA'
  | 'upcE'
  | 'ean13'
  | 'ean8'
  | 'code39'
  | 'itf'
  | 'codabar'
  | 'code93'
  | 'code128'
  // Additional symbologies present in the real SDK (com.sunmi.printerx.enums.Symbology) but
  // not called out in Sunmi's public API docs — included for completeness.
  | 'ean128'
  | 'code128A'
  | 'itfC'
  | 'code39S'
  | 'code39C'
  | 'ean13_2'
  | 'upcA_2'
  | 'upcA_5'
  | 'ean13_5'
  | 'ean8_2'
  | 'ean8_5'
  | 'upcE_2'
  | 'upcE_5';
/** 7% / 15% / 25% / 30% error correction, respectively. */
export type SunmiQrErrorLevel = 'l' | 'm' | 'q' | 'h';
export type SunmiImageAlgorithm = 'binarization' | 'dithering';
export type SunmiDividingLineKind = 'empty' | 'solid' | 'dotted';
export type SunmiAreaShape = 'rectFill' | 'rectWhite' | 'rectReverse' | 'box' | 'circle' | 'oval' | 'path';
export type SunmiFontType = 'default' | 'sunmiFont1' | 'sunmiFont2' | 'sunmiFont3';
/** Financial devices only. */
export type SunmiSpeed = 'low' | 'medium' | 'high';
export type SunmiSettingItem = 'type' | 'density' | 'paper' | 'font' | 'all';
export type SunmiLcdCommand = 'init' | 'wake' | 'sleep' | 'clear';
export type SunmiPrinterInfoKey =
  'id' | 'name' | 'version' | 'distance' | 'cutter' | 'hot' | 'density' | 'type' | 'paper' | 'gray';
export type SunmiAccessoryInfoKey = 'id' | 'name' | 'version';

/** `com.sunmi.printerx.enums.FileDuplex`: SINGLE / DOUBLE_SHORT / DOUBLE_LONG. */
export type SunmiFileDuplex = 'single' | 'doubleShort' | 'doubleLong';

/** `com.sunmi.printerx.enums.Density`: 13 steps from 70% to 130%, in increments of 5. */
export type SunmiDensity =
  'p70' | 'p75' | 'p80' | 'p85' | 'p90' | 'p95' | 'p100' | 'p105' | 'p110' | 'p115' | 'p120' | 'p125' | 'p130';

export type SunmiPrinterStatus =
  | 'ready'
  | 'offline'
  | 'commError'
  | 'unknown'
  | 'errPaperOut'
  | 'errPaperJam'
  | 'errPaperMismatch'
  | 'errPrinterHot'
  | 'errMotorHot'
  | 'errCover'
  | 'errCoverIncomplete'
  | 'errCutter'
  | 'errCartridgeLoss' // laser only
  | 'errCartridgeMismatch' // laser only
  | 'errCartridgeEmpty' // laser only
  | 'errDuplexLoss' // laser only
  | 'errCartonLoss' // laser only
  | 'errCartonMismatch' // laser only
  | 'errCartonEmpty' // laser only
  | 'errDrumLoss' // laser only
  | 'errDrumMismatch' // laser only
  | 'errDrumEmpty' // laser only
  | 'errStep' // laser only
  | 'warnThermalPaper'
  | 'warnStandardPaper' // laser only
  | 'warnSpecialPaper' // laser only
  | 'warnCartridge' // laser only
  | 'warnPickPaper'; // label not removed, sensor-equipped devices only

export interface SunmiBaseStyle {
  width?: number;
  /** px, 0-255, default 30 in line mode. */
  height?: number;
  align?: SunmiAlign;
  renderColor?: SunmiRenderColor;
  /** Left margin (line mode) / absolute X origin (canvas mode, stylus printers only). */
  posX?: number;
}

export interface SunmiLineStyle extends SunmiBaseStyle {
  rotate?: SunmiLineRotate;
}

export interface SunmiCanvasStyle extends SunmiBaseStyle {
  /** Absolute Y origin — stylus printers only. */
  posY?: number;
  reverse?: boolean;
  mirror?: boolean;
  back?: boolean;
  tear?: boolean;
}

export interface SunmiTextStyle {
  /** px, 6-96, default 24. */
  textSize?: number;
  /** 0-7. */
  textWidthRatio?: number;
  /** 0-7. */
  textHeightRatio?: number;
  /** px, 0-100. */
  textSpace?: number;
  bold?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  italics?: boolean;
  /** Line mode only — ignored by CanvasApi per Sunmi docs. */
  invert?: boolean;
  /** Line mode only — ignored by CanvasApi per Sunmi docs. */
  antiColor?: boolean;
  /** Custom font family name; must exist in the consuming app's Android assets/. */
  font?: string;
  /** Canvas mode only: absolute X origin. */
  posX?: number;
  /** Canvas mode only: absolute Y origin. */
  posY?: number;
  /** Canvas mode only: wrap/clip box width, px. */
  width?: number;
  /** Canvas mode only: wrap/clip box height, px. */
  height?: number;
  /** Canvas mode only. */
  rotate?: SunmiCanvasRotate;
  /** Canvas mode only — line mode's `TextStyle.setAlign` is documented "Unavailable". Default 'default'. */
  align?: SunmiAlign;
}

/** Per-column style for `SunmiLineApi.printTexts` — only `align` is honored (service >= 6.5.0). */
export interface SunmiColumnTextStyle {
  align?: SunmiAlign;
}

export interface SunmiBarcodeStyle {
  /** px, 1-16, default 2. */
  dotWidth?: number;
  /** px, 1-255, default 162. */
  barHeight?: number;
  /** See `SunmiHumanReadable`'s own doc comment — its meaning depends on which mode's style this is. */
  readable?: SunmiHumanReadable;
  /** Default 'code128'. */
  symbology?: SunmiBarcodeSymbology;
  align?: SunmiAlign;
  /** Forced scaling (service >= 6.0.0) — may distort/hurt scannability per Sunmi docs. */
  width?: number;
  height?: number;
  /** Canvas mode only. */
  posX?: number;
  /** Canvas mode only. */
  posY?: number;
  /** Canvas mode only. */
  rotate?: SunmiCanvasRotate;
}

export interface SunmiQrStyle {
  /** px, 1-16, default 4. */
  dot?: number;
  /** Default 'l'. */
  errorLevel?: SunmiQrErrorLevel;
  align?: SunmiAlign;
  width?: number;
  height?: number;
  /** Canvas mode only. */
  posX?: number;
  /** Canvas mode only. */
  posY?: number;
  /** Canvas mode only. */
  rotate?: SunmiCanvasRotate;
}

export interface SunmiBitmapStyle {
  algorithm?: SunmiImageAlgorithm;
  /** Required when `algorithm === 'binarization'`; Sunmi's own suggested default is ~200. */
  algorithmValue?: number;
  align?: SunmiAlign;
  width?: number;
  height?: number;
  /** Canvas mode only. */
  posX?: number;
  /** Canvas mode only. */
  posY?: number;
}

export interface SunmiDividingLineStyle {
  kind: SunmiDividingLineKind;
}

export interface SunmiAreaStyle {
  shape: SunmiAreaShape;
  width?: number;
  height?: number;
  posX?: number;
  posY?: number;
  /** PATH shape only: end point of the line segment. */
  endX?: number;
  /** PATH shape only: end point of the line segment. */
  endY?: number;
  /** Stroke width, default 1. */
  thick?: number;
}

export interface SunmiFileStyle {
  /** Default 1. */
  copies?: number;
  duplex?: SunmiFileDuplex;
  /** Default 'rotate0'. */
  rotate?: SunmiCanvasRotate;
  /** PDF multi-copy: print one full copy at a time instead of collating by page. */
  collate?: boolean;
  /** 0 = first page. */
  startPage?: number;
  /** 0 = last page. */
  endPage?: number;
}
