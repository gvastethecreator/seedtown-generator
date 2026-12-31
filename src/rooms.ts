import { objectSize, resolveAsset, type InteriorDocument } from "./engine";
import { T, emptyPlace, type Cell, type Place } from "./place";
import { C } from "./palette";
import { hash, Pix } from "./pix";
import type { Tiles } from "./tiles";

const B = C.brown,
  S = C.stone;
const FLOORS: Record<string, "wood" | "stone" | "earth"> = {
  kitchen: "stone",
  cellar: "earth",
  storage: "earth",
  chapel: "stone",
  vestry: "stone",
  crypt: "stone",
  armory: "stone",
  smithy: "stone",
  forge: "stone",
  ward: "stone",
  granary: "earth",
};
const WALL: Record<string, number[]> = {
  house: C.plaster,
  inn: [C.gold[0], C.gold[1], C.gold[3], C.gold[4]],
  library: [C.plum[0], C.plum[1], C.plum[3], C.plum[4]],
  clinic: [C.moss[1], C.moss[2], C.moss[4], C.plaster[3]],
  chapel: [S[1], S[2], S[4], S[5]],
  barracks: [S[0], S[1], S[3], S[4]],
  warehouse: [B[1], B[2], B[4], B[5]],
  workshop: [B[1], B[2], B[4], B[5]],
};
export const paintRoom = (
  t: Tiles,
  doc: InteriorDocument,
  id: string,
  title: string,
  role: string,
  seed: number,
): Place => {
  const p = emptyPlace(id, title, doc.w, doc.h),
    at = (x: number, y: number) =>
      x < 0 || y < 0 || x >= doc.w || y >= doc.h ? 0 : doc.tiles[y * doc.w + x];
  const down = id.endsWith("-cellar"),
    paper = down ? WALL.barracks : (WALL[role] ?? C.plaster),
    key = down ? "cellar" : role;
  for (let y = 0; y < doc.h; y++)
    for (let x = 0; x < doc.w; x++) {
      const v = at(x, y),
        i = y * doc.w + x,
        h = Math.floor(hash(x, y, seed) * 4);
      if (!v) continue;
      if (v === 2) {
        const face = at(x, y + 1) !== 2 && at(x, y + 1) !== 0;
        if (face)
          p.ground[i] = t.get(`wall-${key}`, true, (q) => {
            q.r(0, 0, T, 3, C.ink);
            q.r(0, 2, T, 1, B[1]);
            q.r(0, 3, T, 13, paper[2]);
            q.r(0, 3, T, 2, paper[1]);
            q.r(3, 5, 1, 6, paper[3]);
            q.r(11, 5, 1, 6, paper[3]);
            q.r(0, 11, T, 5, down ? S[0] : B[2]);
            q.r(0, 11, T, 1, B[3]);
            q.r(0, 15, T, 1, B[0]);
            for (let k = 0; k < T; k += 4) q.r(k, 12, 1, 3, B[1]);
          });
        else {
          const m = [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ].reduce(
            (n, [a, b], k) => n | (at(x + a, y + b) !== 2 && at(x + a, y + b) !== 0 ? 1 << k : 0),
            0,
          );
          p.ground[i] = t.get(`walltop-${m}`, true, (q) => {
            q.r(0, 0, T, T, C.ink);
            if (m & 1) q.r(0, 0, T, 2, B[1]);
            if (m & 2) q.r(14, 0, 2, T, B[1]);
            if (m & 4) q.r(0, 14, T, 2, B[1]);
            if (m & 8) q.r(0, 0, 2, T, B[1]);
          });
        }
        continue;
      }
      const room = doc.rooms.find((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h),
        kind = down
          ? "earth"
          : (FLOORS[room?.role ?? ""] ??
            (role === "chapel" || role === "barracks" || role === "clinic"
              ? "stone"
              : role === "warehouse"
                ? "earth"
                : "wood"));
      const shade = at(x, y - 1) === 2;
      p.ground[i] = t.get(
        `floor-${kind}-${kind === "wood" ? x % 2 : 0}-${h}${shade ? "-shade" : ""}`,
        false,
        (q) => {
          if (kind === "wood") {
            q.r(0, 0, T, T, B[3]);
            for (let k = 0; k < 4; k++) {
              q.r(0, k * 4 + 3, T, 1, B[2]);
              q.r((k * 7 + h * 5 + (x % 2) * 4) % 15, k * 4, 1, 3, B[2]);
              q.r((k * 5 + h * 3) % 10, k * 4 + 1, 5, 1, hash(k, h) > 0.5 ? B[4] : B[3]);
            }
          } else if (kind === "stone") {
            q.r(0, 0, T, T, S[2]);
            for (const [a, b, w, e] of [
              [0, 0, 9, 7],
              [10, 0, 6, 7],
              [0, 8, 5, 8],
              [6, 8, 10, 8],
            ]) {
              q.r(a, b, w, e, hash(a, b, h) > 0.6 ? S[3] : S[2]);
              q.r(a, b, w, 1, S[3]);
              q.r(a, b + e - 1, w, 1, S[1]);
              q.r(a + w - 1, b, 1, e, S[1]);
            }
          } else {
            q.r(0, 0, T, T, B[2]);
            for (let k = 0; k < 6; k++)
              q.r(
                Math.floor(hash(k, h, 1) * 13),
                Math.floor(hash(k, h, 2) * 15),
                3,
                1,
                k % 2 ? B[1] : B[3],
              );
          }
          if (shade)
            for (let a = 0; a < T; a++)
              for (let b = 0; b < 4; b++)
                if (b < 2 || (a + b) % 2) q.p(a, b, kind === "stone" ? S[0] : B[0]);
        },
      );
      if (v === 3)
        p.detail[i] = t.get(at(x, y + 1) === 0 ? "mat" : "sill", false, (q) => {
          if (at(x, y + 1) === 0) {
            q.r(1, 1, 14, 13, C.red[1]);
            q.r(2, 2, 12, 11, C.red[2]);
            q.r(2, 4, 12, 1, C.gold[3]);
            q.r(2, 10, 12, 1, C.gold[3]);
            q.r(0, 14, T, 2, C.lamp[2]);
          } else {
            q.r(0, 0, 2, T, B[1]);
            q.r(14, 0, 2, T, B[1]);
          }
        });
    }
  for (const it of doc.instances) {
    const [w, h] = objectSize(it),
      def = resolveAsset(it.asset),
      flat = /^(rug|runner)/.test(it.asset),
      wall = def?.support === "wall";
    const cut = t.stamp(
      `${it.asset}-${w}x${h}-${it.rotation}`,
      w,
      h,
      () => !flat && !wall && (def?.solid ?? true),
      (q) => paintThing(q, it.asset, w * T, h * T, it.rotation),
    );
    const layer = flat || wall ? p.detail : p.base;
    cut.forEach((n, k) => {
      const x = it.x + (k % w),
        y = it.y + Math.floor(k / w);
      if (n && x < doc.w && y < doc.h && !(layer === p.detail && at(x, y) >= 3))
        layer[y * doc.w + x] = n;
    });
    if (
      ["torch", "candle", "fireplace", "stove", "forge", "brazier", "altar", "campfire"].includes(
        it.asset,
      )
    )
      p.lights.push({
        x: it.x + (w - 1) / 2,
        y: it.y + (h - 1) / 2,
        r: it.asset === "candle" ? 2.6 : 5,
      });
    if (it.asset === "window") p.lights.push({ x: it.x + (w - 1) / 2, y: it.y + 1, r: 2.6 });
  }
  return p;
};

// The whole flight shares one arrow, including the landing on the way back.
export function paintStairs(t: Tiles, p: Place, cells: Cell[], rising: boolean) {
  const xs = cells.map((c) => c.x),
    ys = cells.map((c) => c.y),
    x = Math.min(...xs),
    y = Math.min(...ys),
    w = Math.max(...xs) - x + 1,
    h = Math.max(...ys) - y + 1;
  const cut = t.stamp(
    `stairs-${rising ? "up" : "down"}-${w}x${h}`,
    w,
    h,
    () => false,
    (q) => {
      const ramp = rising ? B : C.slate;
      q.r(0, 0, q.w, q.h, C.ink);
      for (let j = 0; j < q.h; j += 4) {
        const step = Math.floor((4 * j) / q.h);
        const tone = rising ? 4 - step : 3 - step;
        q.r(2, j + 1, q.w - 4, 3, ramp[tone]);
        q.r(2, j + 1, q.w - 4, 1, ramp[tone + 1]);
      }
      for (const edge of [0, q.w - 2]) {
        q.r(edge, 1, 2, q.h - 2, ramp[1]);
        q.r(edge, rising ? 1 : q.h - 3, 2, 2, ramp[4]);
      }
      const arrow = [
        ".....##.....",
        "....#**#....",
        "...#****#...",
        "..#******#..",
        ".#********#.",
        "#**********#",
        ".###****###.",
        "...#****#...",
        "...#****#...",
        "...#****#...",
        "...#****#...",
        "....####....",
      ];
      q.art(q.w / 2 - 6, q.h / 2 - 6, rising ? arrow : arrow.reverse(), {
        "#": C.ink,
        "*": rising ? C.lamp[2] : C.snow[3],
      });
    },
  );
  for (const c of cells) p.detail[c.y * p.w + c.x] = cut[(c.y - y) * w + c.x - x];
  p.lights.push({ x: x + (w - 1) / 2, y: y + (h - 1) / 2, r: 1.5 });
}

/** Furniture seen from the front: a light top, a darker face, a dark line around. */
const paintThing = (q: Pix, a: string, W: number, H: number, rot: number) => {
  const box = (x: number, y: number, w: number, h: number, ramp: number[], face = 5) => {
    q.r(x, y, w, h, B[0]);
    q.r(x + 1, y + 1, w - 2, h - 2, ramp[1]);
    q.r(x + 1, y + 1, w - 2, Math.max(1, h - 2 - face), ramp[2]);
    q.r(x + 1, y + 1, w - 2, 1, ramp[3]);
  };
  const wood = [B[1], B[2], B[3], B[4]],
    dark = [B[0], B[1], B[2], B[3]],
    gray = [S[0], S[1], S[2], S[3]];
  const under = () => {
    for (let x = 1; x < W - 1; x++) if (x % 2) q.p(x, H - 1, C.ink);
  };
  const fire = (x: number, y: number, w: number, h: number) => {
    q.o(x + w / 2, y + h / 2, w / 2, h / 2, C.lamp[0]);
    q.o(x + w / 2, y + h / 2 + 1, w / 3, h / 3, C.lamp[1]);
    q.o(x + w / 2, y + h / 2 + 2, w / 5, h / 5, C.lamp[3]);
  };
  switch (a) {
    case "rug":
    case "rug-large":
    case "rug-square":
    case "runner": {
      const R = a === "runner" ? C.plum : a === "rug-square" ? C.moss : C.red;
      q.r(0, 1, W, H - 2, R[1]);
      q.r(1, 2, W - 2, H - 4, R[2]);
      q.r(3, 4, W - 6, 1, C.gold[3]);
      q.r(3, H - 5, W - 6, 1, C.gold[3]);
      q.r(3, 4, 1, H - 8, C.gold[3]);
      q.r(W - 4, 4, 1, H - 8, C.gold[3]);
      for (let y = 9; y < H - 8; y += 8)
        for (let x = 8; x < W - 7; x += 8) {
          q.p(x, y - 1, C.gold[3]);
          q.p(x, y + 1, C.gold[3]);
          q.p(x - 1, y, C.gold[3]);
          q.p(x + 1, y, C.gold[3]);
          q.p(x, y, R[3]);
        }
      for (let x = 0; x < W; x += 2) {
        q.p(x, 0, C.plaster[2]);
        q.p(x, H - 1, C.plaster[2]);
      }
      return;
    }
    case "bed":
    case "bunk": {
      const R = a === "bed" ? (rot % 2 ? C.plum : C.red) : C.slate;
      box(1, 0, W - 2, H - 1, wood, 4);
      q.r(3, 2, W - 6, H - 8, C.plaster[3]);
      if (W >= H) {
        q.r(Math.floor(W * 0.36), 2, Math.ceil(W * 0.64) - 3, H - 8, R[2]);
        q.r(Math.floor(W * 0.36), 2, 3, H - 8, C.plaster[2]);
        q.r(4, 4, 7, H - 13, C.snow[3]);
      } else {
        q.r(3, 15, W - 6, H - 21, R[2]);
        q.r(3, 15, W - 6, 3, R[3]);
        q.r(3, H - 9, W - 6, 3, R[1]);
        q.r(6, 4, W - 12, 7, C.snow[3]);
        q.r(6, 10, W - 12, 1, C.snow[1]);
      }
      under();
      return;
    }
    case "table":
    case "worktable":
    case "desk":
    case "workbench":
    case "nightstand": {
      box(0, 1, W, H - 3, wood, 6);
      q.r(2, H - 4, 3, 4, B[0]);
      q.r(W - 5, H - 4, 3, 4, B[0]);
      if (a === "table") {
        for (let x = 9; x < W - 6; x += 15) {
          q.o(x, 9, 3.5, 2.6, C.plaster[3]);
          q.o(x, 9, 2, 1.2, C.red[3]);
        }
        q.r(W / 2 - 1, 3, 3, 5, C.gold[2]);
      } else if (a === "desk") {
        q.r(5, 5, 9, 6, C.plaster[3]);
        q.r(6, 7, 6, 1, S[2]);
        q.r(W - 11, 3, 5, 7, C.plum[2]);
        q.r(W - 11, 3, 5, 1, C.plum[4]);
      } else if (a === "nightstand") {
        q.r(6, 3, 4, 5, C.lamp[2]);
        q.p(8, 2, C.lamp[0]);
      } else {
        q.r(5, 4, 7, 2, S[3]);
        q.r(4, 4, 2, 5, B[1]);
        q.r(W - 12, 5, 8, 3, C.plaster[2]);
        q.r(W - 9, 4, 2, 5, S[1]);
      }
      return;
    }
    case "roundtable":
      q.r(W / 2 - 3, H - 9, 6, 8, B[0]);
      q.o(W / 2, H / 2 + 1, W / 2 - 1, H / 2 - 4, B[0]);
      q.o(W / 2, H / 2 - 1, W / 2 - 2, H / 2 - 5, B[3]);
      q.o(W / 2, H / 2 - 2, W / 2 - 4, H / 2 - 7, B[4]);
      q.r(W / 2 - 6, H / 2 - 4, 3, 4, C.gold[2]);
      q.o(W / 2 + 5, H / 2 - 2, 3, 2, C.plaster[3]);
      return;
    case "chair":
    case "stool":
      if (a === "chair" && rot === 0) {
        q.r(3, 0, 10, 9, B[0]);
        q.r(4, 1, 8, 7, B[3]);
        q.r(6, 2, 1, 5, B[1]);
        q.r(9, 2, 1, 5, B[1]);
      }
      q.r(3, 6, 10, 8, B[0]);
      q.r(4, 7, 8, 4, B[4]);
      q.r(4, 11, 8, 1, B[2]);
      q.r(4, 13, 2, 3, B[0]);
      q.r(10, 13, 2, 3, B[0]);
      if (a === "chair" && rot === 2) {
        q.r(3, 4, 10, 9, B[0]);
        q.r(4, 5, 8, 6, B[2]);
        q.r(4, 5, 8, 1, B[4]);
      }
      if (a === "chair" && rot % 2) {
        q.r(rot === 1 ? 11 : 3, 1, 2, 11, B[0]);
        q.r(rot === 1 ? 11 : 4, 2, 1, 9, B[3]);
      }
      return;
    case "bench":
    case "log":
      box(1, H > W ? 1 : 4, W - 2, H > W ? H - 3 : 8, wood, 3);
      under();
      return;
    case "shelf":
    case "wardrobe":
    case "pantry":
    case "weapon-rack":
    case "stack-top": {
      box(0, 0, W, H - 1, dark, H > 20 ? 5 : 2);
      if (a === "wardrobe") {
        q.r(2, 2, W / 2 - 3, H - 5, B[3]);
        q.r(W / 2 + 1, 2, W / 2 - 3, H - 5, B[3]);
        q.r(W / 2 - 3, 7, 2, 2, C.gold[3]);
        q.r(W / 2 + 1, 7, 2, 2, C.gold[3]);
        return;
      }
      if (a === "weapon-rack") {
        for (let x = 5; x < W - 4; x += 9) {
          q.r(x, 2, 1, 11, S[4]);
          q.r(x - 2, 9, 5, 1, C.gold[2]);
          q.r(x, 10, 1, 3, B[4]);
        }
        return;
      }
      const items =
        a === "pantry"
          ? [C.red[3], C.plaster[2], C.gold[2], C.moss[2]]
          : [C.red[2], C.gold[2], C.slate[2], C.moss[2], C.plum[2]];
      for (let y = 2; y < H - 5; y += 7)
        for (let x = 2; x < W - 3; x += 3)
          if (hash(x, y, W) > 0.14) {
            const k = items[Math.floor(hash(x, y, 3) * items.length)];
            if (a === "pantry") q.o(x + 1, y + 3, 1.8, 2.2, k);
            else q.r(x, y + (hash(x, y, 9) > 0.7 ? 1 : 0), 2, 5, k);
          }
      return;
    }
    case "counter":
      box(0, 1, W, H - 2, [B[1], B[2], B[4], B[5]], 6);
      if (W > H) {
        q.o(8, 5, 2, 2.4, C.gold[2]);
        q.o(W - 9, 5, 3, 2, C.plaster[3]);
      }
      return;
    case "chest":
      box(1, 3, W - 2, H - 5, wood, 5);
      q.r(1, 8, W - 2, 1, B[0]);
      q.r(W / 2 - 1, 7, 3, 4, C.gold[3]);
      under();
      return;
    case "crate":
    case "trough":
      box(1, 2, W - 2, H - 4, wood, 5);
      for (let k = 0; k < 5; k++) q.r(3 + k * 2, 3 + k, 2, 1, B[1]);
      if (a === "trough") q.r(3, 4, W - 6, 4, C.water[2]);
      under();
      return;
    case "barrel":
    case "kegs": {
      const n = Math.max(1, Math.round(Math.max(W, H) / T));
      for (let k = 0; k < n; k++) {
        const x = W > H ? k * T : 0,
          y = H > W ? k * T : 0;
        q.o(x + 8, y + 9, 7, 7, B[0]);
        q.o(x + 8, y + 8, 6, 6, B[2]);
        q.r(x + 3, y + 5, 10, 1, S[1]);
        q.r(x + 3, y + 11, 10, 1, S[1]);
        q.o(x + 8, y + 5, 4.5, 2.6, B[4]);
        q.r(x + 4, y + 7, 2, 4, B[3]);
      }
      return;
    }
    case "sack":
      q.o(8, 10, 6, 5.6, B[0]);
      q.o(8, 9.6, 5, 4.8, C.plaster[1]);
      q.o(7, 8, 3, 3, C.plaster[2]);
      q.r(6, 2, 4, 3, C.plaster[1]);
      q.r(6, 4, 4, 1, B[1]);
      return;
    case "stove":
    case "forge":
    case "fireplace":
      box(0, 0, W, H - 1, gray, a === "fireplace" ? 10 : 13);
      for (let y = 2; y < H - 2; y += 5) q.r(1, y, W - 2, 1, S[1]);
      q.r(W / 2 - 7, H - 13, 14, 12, C.ink);
      fire(W / 2 - 5, H - 12, 10, 11);
      if (a !== "fireplace") {
        q.o(9, 5, 4, 3, C.ink);
        q.o(9, 4, 3, 2, C.red[3]);
      }
      return;
    case "sink":
      box(0, 2, W, H - 3, gray, 5);
      q.r(3, 4, W - 6, 4, C.water[3]);
      q.r(4, 4, 6, 1, C.water[4]);
      return;
    case "anvil":
      q.r(4, 9, W - 8, 6, B[1]);
      q.r(3, 3, W - 6, 5, S[0]);
      q.r(4, 3, W - 8, 2, S[3]);
      q.r(0, 4, 5, 2, S[1]);
      return;
    case "altar":
      box(0, 2, W, H - 4, [S[1], S[2], S[4], S[5]], 9);
      q.r(W / 2 - 9, 2, 18, H - 6, C.red[2]);
      q.r(W / 2 - 9, 2, 2, H - 6, C.gold[3]);
      q.r(W / 2 + 7, 2, 2, H - 6, C.gold[3]);
      for (const x of [6, W - 8]) {
        q.r(x, 2, 3, 6, C.plaster[3]);
        q.r(x + 1, 0, 1, 2, C.lamp[1]);
      }
      return;
    case "tomb":
      box(0, 1, W, H - 3, gray, 5);
      q.r(W / 2 - 1, 3, 2, 6, S[1]);
      q.r(W / 2 - 4, 4, 8, 2, S[1]);
      return;
    case "lectern":
      q.r(6, 8, 4, 7, B[1]);
      q.r(2, 3, 12, 6, B[0]);
      q.r(3, 3, 10, 4, C.plaster[3]);
      q.r(8, 3, 1, 4, S[2]);
      return;
    case "statue":
      q.r(4, H - 10, W - 8, 9, S[1]);
      q.r(4, H - 10, W - 8, 2, S[4]);
      q.o(W / 2, H - 17, 5, 9, S[2]);
      q.o(W / 2 - 1, H - 18, 3.5, 7, S[4]);
      q.o(W / 2, H - 27, 3.4, 3.4, S[4]);
      return;
    case "cauldron":
      fire(3, 9, 10, 6);
      q.o(8, 7, 6.5, 5.5, C.ink);
      q.o(8, 4.5, 5, 2, C.moss[3]);
      return;
    case "coal":
      q.o(8, 11, 6, 4, C.ink);
      q.r(5, 9, 2, 2, S[1]);
      q.r(9, 11, 2, 1, S[1]);
      return;
    case "plant":
    case "fern":
      q.r(4, 10, 8, 6, C.red[1]);
      q.r(4, 10, 8, 2, C.red[3]);
      q.o(8, 6, 6, 5, C.green[1]);
      q.o(7, 5, 4, 3, C.green[3]);
      q.r(5, 3, 2, 1, C.green[5]);
      return;
    case "candle":
      q.r(6, 7, 4, 7, C.plaster[3]);
      q.r(4, 13, 8, 2, C.gold[1]);
      q.r(7, 3, 2, 4, C.lamp[1]);
      q.p(7, 5, C.lamp[3]);
      return;
    case "torch":
      q.r(7, 7, 2, 7, B[1]);
      fire(4, 0, 8, 9);
      return;
    case "window":
      q.r(2, 4, W - 4, 8, B[0]);
      q.r(3, 5, W - 6, 6, C.slate[3]);
      q.r(3, 5, W - 6, 2, C.lamp[2]);
      q.r(W / 2 - 1, 4, 2, 8, B[1]);
      q.r(3, 7, W - 6, 1, B[1]);
      return;
    case "banner":
      q.r(3, 3, 10, 9, C.red[2]);
      q.r(3, 3, 10, 1, C.gold[3]);
      q.p(3, 11, 0);
      q.r(7, 5, 2, 4, C.gold[3]);
      return;
    case "painting":
    case "mount":
      q.r(2, 3, W - 4, 8, C.gold[1]);
      q.r(3, 4, W - 6, 6, C.slate[2]);
      q.r(3, 8, W - 6, 2, C.green[3]);
      return;
    default:
      box(1, 2, W - 2, H - 4, wood, 5);
  }
};
