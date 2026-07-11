/** Accumulates byte chunks and concatenates them once, in `toUint8Array()` — avoids repeated
 *  reallocation/copying from growing a single array on every `EscPosBuilder` method call. */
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
