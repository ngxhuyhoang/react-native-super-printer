import { encodeUtf8 } from '../internal/encode-utf8';

describe('encodeUtf8', () => {
  it('encodes ASCII as single bytes', () => {
    expect(encodeUtf8('Hi')).toEqual(Uint8Array.from([0x48, 0x69]));
  });

  it('encodes a 2-byte code point', () => {
    expect(encodeUtf8('á')).toEqual(Uint8Array.from([0xc3, 0xa1]));
  });

  it('encodes a 3-byte code point', () => {
    expect(encodeUtf8('ế')).toEqual(Uint8Array.from([0xe1, 0xba, 0xbf]));
  });

  it('encodes a 4-byte code point (astral plane, surrogate pair)', () => {
    expect(encodeUtf8('😀')).toEqual(Uint8Array.from([0xf0, 0x9f, 0x98, 0x80]));
  });

  it('handles an empty string', () => {
    expect(encodeUtf8('')).toEqual(Uint8Array.from([]));
  });
});
