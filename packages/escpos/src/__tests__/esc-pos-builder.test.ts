import { EscPosBuilder } from '../esc-pos-builder';

describe('EscPosBuilder', () => {
  it('build() on an empty builder returns an empty array', () => {
    expect(new EscPosBuilder().build()).toEqual(Uint8Array.from([]));
  });

  it('init()', () => {
    expect(new EscPosBuilder().init().build()).toEqual(Uint8Array.from([0x1b, 0x40]));
  });

  it.each([
    ['left', 0x00],
    ['center', 0x01],
    ['right', 0x02],
  ] as const)('align(%s)', (align, n) => {
    expect(new EscPosBuilder().align(align).build()).toEqual(Uint8Array.from([0x1b, 0x61, n]));
  });

  it.each([
    [true, 0x01],
    [false, 0x00],
  ])('bold(%s)', (enabled, n) => {
    expect(new EscPosBuilder().bold(enabled).build()).toEqual(Uint8Array.from([0x1b, 0x45, n]));
  });

  it.each([
    ['none', 0x00],
    ['single', 0x01],
    ['double', 0x02],
  ] as const)('underline(%s)', (mode, n) => {
    expect(new EscPosBuilder().underline(mode).build()).toEqual(Uint8Array.from([0x1b, 0x2d, n]));
  });

  it.each([
    [1, 1, 0x00],
    [2, 2, 0x11],
    [3, 1, 0x20],
    [8, 8, 0x77],
  ])('textSize(%d, %d)', (width, height, n) => {
    expect(new EscPosBuilder().textSize(width, height).build()).toEqual(Uint8Array.from([0x1d, 0x21, n]));
  });

  it.each([
    [0, 1],
    [9, 1],
    [1.5, 1],
  ])('textSize(%p, %p) out of range throws RangeError', (width, height) => {
    expect(() => new EscPosBuilder().textSize(width, height)).toThrow(RangeError);
  });

  it('text()', () => {
    expect(new EscPosBuilder().text('Hi').build()).toEqual(Uint8Array.from([0x48, 0x69]));
  });

  it('text() with multi-byte UTF-8', () => {
    expect(new EscPosBuilder().text('ế').build()).toEqual(Uint8Array.from([0xe1, 0xba, 0xbf]));
  });

  it('line() appends a trailing LF', () => {
    expect(new EscPosBuilder().line('Hi').build()).toEqual(Uint8Array.from([0x48, 0x69, 0x0a]));
  });

  it('feed() defaults to 1 line', () => {
    expect(new EscPosBuilder().feed().build()).toEqual(Uint8Array.from([0x1b, 0x64, 0x01]));
  });

  it('feed(0)', () => {
    expect(new EscPosBuilder().feed(0).build()).toEqual(Uint8Array.from([0x1b, 0x64, 0x00]));
  });

  it.each([256, -1])('feed(%d) out of range throws RangeError', lines => {
    expect(() => new EscPosBuilder().feed(lines)).toThrow(RangeError);
  });

  it('cut() defaults to full', () => {
    expect(new EscPosBuilder().cut().build()).toEqual(Uint8Array.from([0x1d, 0x56, 0x00]));
  });

  it('cut("partial")', () => {
    expect(new EscPosBuilder().cut('partial').build()).toEqual(Uint8Array.from([0x1d, 0x56, 0x01]));
  });

  it('openCashDrawer() defaults to pin 0', () => {
    expect(new EscPosBuilder().openCashDrawer().build()).toEqual(Uint8Array.from([0x1b, 0x70, 0x00, 0x19, 0xfa]));
  });

  it('openCashDrawer(1)', () => {
    expect(new EscPosBuilder().openCashDrawer(1).build()).toEqual(Uint8Array.from([0x1b, 0x70, 0x01, 0x19, 0xfa]));
  });

  it('raw() passes bytes through unchanged', () => {
    expect(new EscPosBuilder().raw(Uint8Array.from([0x01, 0x02])).build()).toEqual(Uint8Array.from([0x01, 0x02]));
  });

  it('chains multiple commands in call order', () => {
    const result = new EscPosBuilder().init().align('center').bold(true).text('Hi').cut().build();
    expect(result).toEqual(
      Uint8Array.from([
        0x1b,
        0x40, // init
        0x1b,
        0x61,
        0x01, // align center
        0x1b,
        0x45,
        0x01, // bold on
        0x48,
        0x69, // "Hi"
        0x1d,
        0x56,
        0x00, // cut
      ]),
    );
  });
});
