// A tiny pixel canvas: one 32-bit number per pixel, so the same art is painted
// in the browser and on the command line.
export const hex = (s: string): number => {
  const n = parseInt(s.slice(1), 16);
  return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};
export const hash = (x: number, y: number, s = 0): number => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export type Pixels = Pick<Pix, "w" | "h" | "d">;
export class Pix {
  d: Uint32Array<ArrayBuffer>;
  constructor(
    public w: number,
    public h: number,
  ) {
    this.d = new Uint32Array(w * h);
  }
  p(x: number, y: number, c: number) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
  }
  at(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0;
  }
  r(x: number, y: number, w: number, h: number, c: number) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.p(i, j, c);
  }
  /** Rows of characters; a dot leaves the pixel alone. */
  art(x: number, y: number, rows: string[], key: Record<string, number>, flip = false) {
    rows.forEach((row, j) =>
      [...row].forEach(
        (ch, i) =>
          key[ch] !== undefined && this.p(x + (flip ? row.length - 1 - i : i), y + j, key[ch]),
      ),
    );
  }
  /** Filled ellipse. */
  o(cx: number, cy: number, rx: number, ry: number, c: number) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.p(x, y, c);
  }
  put(src: Pix, dx: number, dy: number, sx = 0, sy = 0, w = src.w, h = src.h) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = src.at(sx + x, sy + y);
        if (c) this.p(dx + x, dy + y, c);
      }
  }
  /** Dark line around everything painted so far. */
  outline(c: number) {
    const s = this.d.slice(),
      on = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < this.w && y < this.h && s[y * this.w + x] !== 0;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)))
          this.p(x, y, c);
  }
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
export const png = async (p: Pixels): Promise<Uint8Array> => {
  const px = new Uint8Array(p.d.buffer),
    raw = new Uint8Array(p.h * (p.w * 4 + 1));
  for (let y = 0; y < p.h; y++)
    raw.set(px.subarray(y * p.w * 4, (y + 1) * p.w * 4), y * (p.w * 4 + 1) + 1);
  const z = new Uint8Array(
    await new Response(
      new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate")),
    ).arrayBuffer(),
  );
  const part = (type: string, body: Uint8Array) => {
    const out = new Uint8Array(12 + body.length),
      v = new DataView(out.buffer);
    v.setUint32(0, body.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(body, 8);
    v.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
    return out;
  };
  const head = new Uint8Array(13),
    v = new DataView(head.buffer);
  v.setUint32(0, p.w);
  v.setUint32(4, p.h);
  head.set([8, 6, 0, 0, 0], 8);
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    part("IHDR", head),
    part("IDAT", z),
    part("IEND", new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, q) => n + q.length, 0));
  let at = 0;
  for (const q of parts) {
    out.set(q, at);
    at += q.length;
  }
  return out;
};
