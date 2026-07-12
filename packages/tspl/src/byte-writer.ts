import { encodeUtf8 } from './internal/encode-utf8';

const CR = 0x0d;
const LF = 0x0a;

/** Accumulates byte chunks and concatenates them once, in `toUint8Array()` — avoids repeated
 *  reallocation/copying from growing a single array on every `TsplBuilder` method call. */
export class ByteWriter {
  private readonly chunks: Uint8Array[] = [];
  private totalLength = 0;

  pushBytes(...bytes: number[]): this {
    return this.pushChunk(Uint8Array.from(bytes));
  }

  pushChunk(chunk: Uint8Array): this {
    this.chunks.push(chunk);
    this.totalLength += chunk.length;
    return this;
  }

  /**
   * Encodes `command` as UTF-8 and appends a trailing CRLF (`\r\n`) — TSPL's dominant content
   * model is one CRLF-terminated ASCII command line per instruction (unlike ESC/POS's binary
   * opcodes, which never needed this). Callers are expected to have already validated `command`
   * contains no embedded CR/LF (see `internal/assert.ts`'s `assertTsplString` in `tspl-commands.ts`).
   */
  pushLine(command: string): this {
    return this.pushChunk(encodeUtf8(command)).pushBytes(CR, LF);
  }

  toUint8Array(): Uint8Array {
    const result = new Uint8Array(this.totalLength);
    let offset = 0;
    for (const chunk of this.chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    return result;
  }
}
