/**
 * Hand-rolled UTF-8 encoder — no `TextEncoder` global dependency, so this package works in any
 * JS environment (plain Node, Hermes, JSC, ...) without relying on a runtime-provided global.
 *
 * Iterates by Unicode CODE POINT (`for...of` over a string), never by UTF-16 code unit
 * (`charCodeAt`/index access) — the latter would split a surrogate pair (any character outside
 * the Basic Multilingual Plane, e.g. most emoji) into two invalid, mis-encoded UTF-8 sequences.
 */
export function encodeUtf8(input: string): Uint8Array {
  const bytes: number[] = [];
  for (const char of input) {
    const codePoint = char.codePointAt(0) as number;
    if (codePoint <= 0x7f) {
      bytes.push(codePoint);
    } else if (codePoint <= 0x7ff) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint <= 0xffff) {
      bytes.push(0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }
  return Uint8Array.from(bytes);
}
