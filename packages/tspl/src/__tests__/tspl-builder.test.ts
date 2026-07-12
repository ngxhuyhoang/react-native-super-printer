import { TsplBuilder } from '../tspl-builder';

const decoder = new TextDecoder();

describe('TsplBuilder', () => {
  it('build() on an empty builder returns an empty array', () => {
    expect(new TsplBuilder().build()).toEqual(Uint8Array.from([]));
  });

  it('size()', () => {
    expect(decoder.decode(new TsplBuilder().size(40, 30).build())).toBe('SIZE 40 mm,30 mm\r\n');
  });

  it('gap()', () => {
    expect(decoder.decode(new TsplBuilder().gap(2, 0).build())).toBe('GAP 2 mm,0 mm\r\n');
  });

  it('cls()', () => {
    expect(decoder.decode(new TsplBuilder().cls().build())).toBe('CLS\r\n');
  });

  it('text()', () => {
    expect(decoder.decode(new TsplBuilder().text(10, 10, 'Hi').build())).toBe('TEXT 10,10,"1",0,1,1,"Hi"\r\n');
  });

  it('print()', () => {
    expect(decoder.decode(new TsplBuilder().print().build())).toBe('PRINT 1,1\r\n');
  });

  it('chains multiple commands in call order', () => {
    const bytes = new TsplBuilder().size(40, 30).gap(2, 0).cls().text(10, 10, 'Hi').print().build();
    expect(decoder.decode(bytes)).toBe(
      'SIZE 40 mm,30 mm\r\n' + 'GAP 2 mm,0 mm\r\n' + 'CLS\r\n' + 'TEXT 10,10,"1",0,1,1,"Hi"\r\n' + 'PRINT 1,1\r\n',
    );
  });

  it('raw() with a string auto-CRLFs', () => {
    expect(decoder.decode(new TsplBuilder().raw('CUT 1').build())).toBe('CUT 1\r\n');
  });

  it('raw() with a Uint8Array is passed through unchanged, not CRLF-terminated', () => {
    expect(new TsplBuilder().raw(Uint8Array.from([0x01, 0x02])).build()).toEqual(Uint8Array.from([0x01, 0x02]));
  });

  it('bitmap() interleaves correctly with a preceding text() line (binary-safe concatenation)', () => {
    const image = { width: 8, height: 1, data: new Uint8Array(8 * 4).fill(0).map((_, i) => (i % 4 === 3 ? 255 : 0)) };
    const bytes = new TsplBuilder().text(0, 0, 'Label').bitmap(0, 10, image).build();

    const textLine = 'TEXT 0,0,"1",0,1,1,"Label"\r\n';
    const textBytes = new TextEncoder().encode(textLine);
    expect(bytes.slice(0, textBytes.length)).toEqual(textBytes);

    const bitmapHeader = decoder.decode(bytes.slice(textBytes.length, bytes.length - 3));
    expect(bitmapHeader).toBe('BITMAP 0,10,1,1,0,');
    expect(bytes.slice(-2)).toEqual(Uint8Array.from([0x0d, 0x0a]));
  });
});
