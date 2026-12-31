import { crc32 } from "./pix";
// One file for a pack of downloads. The pictures inside are already
// compressed, so the entries are stored as they are.

/** Little-endian fields: [bytes, value] pairs. */
const fields = (...list: [size: 2 | 4, value: number][]): Uint8Array<ArrayBuffer> => {
  const view = new DataView(new ArrayBuffer(list.reduce((n, [size]) => n + size, 0)));
  let at = 0;
  for (const [size, value] of list) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
};

export const zipFiles = (files: readonly { name: string; bytes: Uint8Array }[]): Blob => {
  const body: BlobPart[] = [];
  const index: BlobPart[] = [];
  let offset = 0;
  let indexSize = 0;
  files.forEach(({ name }, n) => {
    const bytes = files[n].bytes as Uint8Array<ArrayBuffer>;
    const label = new TextEncoder().encode(name);
    // Version, flags (names are UTF-8), stored, time, date (1 Jan 1980).
    const shared = [
      [2, 20],
      [2, 0x800],
      [2, 0],
      [2, 0],
      [2, 33],
      [4, crc32(bytes)],
      [4, bytes.length],
      [4, bytes.length],
      [2, label.length],
      [2, 0],
    ] satisfies [2 | 4, number][];
    const head = fields([4, 0x04034b50], ...shared);
    const entry = fields(
      [4, 0x02014b50],
      [2, 20],
      ...shared,
      [2, 0],
      [2, 0],
      [2, 0],
      [4, 0],
      [4, offset],
    );
    body.push(head, label, bytes);
    index.push(entry, label);
    offset += head.length + label.length + bytes.length;
    indexSize += entry.length + label.length;
  });
  const end = fields(
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, indexSize],
    [4, offset],
    [2, 0],
  );
  return new Blob([...body, ...index, end], { type: "application/zip" });
};
