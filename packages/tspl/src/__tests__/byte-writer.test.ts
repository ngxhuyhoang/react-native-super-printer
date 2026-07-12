import { ByteWriter } from '../byte-writer';

const decoder = new TextDecoder();

describe('ByteWriter', () => {
  it('toUint8Array() on an empty writer returns an empty array', () => {
    expect(new ByteWriter().toUint8Array()).toEqual(Uint8Array.from([]));
  });

  it('pushBytes() accumulates raw byte values', () => {
    const writer = new ByteWriter().pushBytes(0x01, 0x02).pushBytes(0x03);
    expect(writer.toUint8Array()).toEqual(Uint8Array.from([0x01, 0x02, 0x03]));
  });

  it('pushChunk() accumulates a Uint8Array', () => {
    const writer = new ByteWriter().pushChunk(Uint8Array.from([1, 2])).pushChunk(Uint8Array.from([3]));
    expect(writer.toUint8Array()).toEqual(Uint8Array.from([1, 2, 3]));
  });

  it('pushLine() encodes the command as UTF-8 and appends a trailing CRLF', () => {
    const bytes = new ByteWriter().pushLine('SIZE 40 mm,30 mm').toUint8Array();
    expect(decoder.decode(bytes)).toBe('SIZE 40 mm,30 mm\r\n');
  });

  it('pushLine("") is just a CRLF', () => {
    const bytes = new ByteWriter().pushLine('').toUint8Array();
    expect(bytes).toEqual(Uint8Array.from([0x0d, 0x0a]));
  });

  it('pushLine() roundtrips multi-byte UTF-8 content', () => {
    const bytes = new ByteWriter().pushLine('TEXT 0,0,"1",0,1,1,"Cà phê"').toUint8Array();
    expect(decoder.decode(bytes)).toBe('TEXT 0,0,"1",0,1,1,"Cà phê"\r\n');
  });

  it('pushLine() and pushChunk() interleave correctly (text line + binary blob)', () => {
    const bytes = new ByteWriter()
      .pushLine('CLS')
      .pushChunk(Uint8Array.from([0xff, 0x00]))
      .pushBytes(0x0d, 0x0a)
      .toUint8Array();
    expect(bytes).toEqual(Uint8Array.from([0x43, 0x4c, 0x53, 0x0d, 0x0a, 0xff, 0x00, 0x0d, 0x0a]));
  });
});
