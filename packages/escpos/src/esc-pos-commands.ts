import { assertInteger } from './internal/assert';
import type { Alignment, CutMode, UnderlineMode } from './types';

const ESC = 0x1b;
const GS = 0x1d;

/** `ESC @` — reset the printer to its power-on defaults. */
export function initCommand(): number[] {
  return [ESC, 0x40];
}

/** `ESC a n` — justification. */
export function alignCommand(align: Alignment): number[] {
  const n = align === 'left' ? 0x00 : align === 'center' ? 0x01 : 0x02;
  return [ESC, 0x61, n];
}

/** `ESC E n` — bold on/off. */
export function boldCommand(enabled: boolean): number[] {
  return [ESC, 0x45, enabled ? 0x01 : 0x00];
}

/** `ESC - n` — underline off/1-dot/2-dot. */
export function underlineCommand(mode: UnderlineMode): number[] {
  const n = mode === 'none' ? 0x00 : mode === 'single' ? 0x01 : 0x02;
  return [ESC, 0x2d, n];
}

/** `GS ! n` — character size, width/height multipliers packed into the high/low nibble. */
export function textSizeCommand(width: number, height: number): number[] {
  assertInteger(width, 1, 8, 'textSize: width');
  assertInteger(height, 1, 8, 'textSize: height');
  const n = (((width - 1) & 0x0f) << 4) | ((height - 1) & 0x0f);
  return [GS, 0x21, n];
}

/** `ESC d n` — feed n lines. */
export function feedCommand(lines: number): number[] {
  assertInteger(lines, 0, 255, 'feed: lines');
  return [ESC, 0x64, lines];
}

/** `GS V m` — full or partial paper cut. */
export function cutCommand(mode: CutMode): number[] {
  return [GS, 0x56, mode === 'full' ? 0x00 : 0x01];
}

/** `ESC p m t1 t2` — kick the cash drawer connected to pin 2 (`m=0`) or pin 5 (`m=1`). `t1`/`t2`
 *  (on/off pulse duration, ~2ms units) are fixed at 25/250 — the near-universal default seen
 *  across POS SDKs — rather than exposed as options nobody asked for. */
export function openCashDrawerCommand(pin: 0 | 1): number[] {
  return [ESC, 0x70, pin, 0x19, 0xfa];
}
