import { C } from "./palette";
import { Pix } from "./pix";
// 4 columns (stand, step, stand, step) by 3 rows (south, north, east), 16 x 24 each.
const K = {
  k: C.ink,
  h: C.brown[1],
  H: C.brown[2],
  s: C.skin[2],
  S: C.skin[1],
  r: C.red[2],
  R: C.red[1],
  e: C.red[3],
  g: C.gold[3],
  c: C.slate[1],
  C: C.slate[2],
  b: C.brown[0],
  w: C.plaster[3],
  l: C.slate[0],
};
const S = [
  "................",
  ".....kkkkkk.....",
  "....kHHHHHHk....",
  "...kHHHHHHHhk...",
  "...kHhhhhhhhk...",
  "..kkkkkkkkkkkk..",
  "...kSsssssSk....",
  "...kskssksSk....",
  "...kssssssSk....",
  "....kSssSSk.....",
  "...kreeeerRk....",
  "..kCrrerrRRck...",
  "..kCCcrrRcclk...",
  "..kCCccRccclk...",
  "..kskCCccckSk...",
  "...kkgggggkk....",
  "....kCccclk.....",
  "....kCcclck.....",
];
const N = [
  "................",
  ".....kkkkkk.....",
  "....kHHHHHHk....",
  "...kHHHHHHHhk...",
  "...kHHhhhhhhk...",
  "..kkkkkkkkkkkk..",
  "...khhhhhhhk....",
  "...khhhhhhhk....",
  "...kShhhhhSk....",
  "....kSSSSSk.....",
  "...krrrrrRRk....",
  "..kCcrrrRccck...",
  "..kCCcbbbbclk...",
  "..kCCbHHHHblk...",
  "..kskbHHHhbSk...",
  "...kkbbbbbbk....",
  "....kCccclk.....",
  "....kCcclck.....",
];
const E = [
  "................",
  ".....kkkkkk.....",
  "....kHHHHHHk....",
  "....kHHHHHhk....",
  "....kHhhhhhk....",
  "...kkkkkkkkkkk..",
  "....khsssssk....",
  "....khsssksk....",
  "....khSssssk....",
  ".....kSsssk.....",
  "....kreeerk.....",
  "...krkCrrck.....",
  "..krkbCCcck.....",
  "...kbHbCsck.....",
  "...kbHbCsck.....",
  "....kbbgggk.....",
  ".....kCcck......",
  ".....kCclk......",
];
const LEGS: Record<string, string[][]> = {
  s: [
    ["....kbbkbbk.....", "....kbbkbbk.....", "....kkk.kkk....."],
    ["....kbbkbbk.....", "....kbbkkkk.....", "....kkk........."],
    ["....kbbkbbk.....", "....kbbkbbk.....", "....kkk.kkk....."],
    ["....kbbkbbk.....", "....kkkkbbk.....", "........kkk....."],
  ],
  e: [
    [".....kbbbk......", ".....kbbbk......", ".....kkkkk......"],
    ["....kbbkbbk.....", "...kbbk.kbbk....", "...kkk...kkk...."],
    [".....kbbbk......", ".....kbbbk......", ".....kkkkk......"],
    [".....kbbbk......", "....kbbkbbk.....", "....kkk.kkk....."],
  ],
};
export const heroSheet = (): Pix => {
  const p = new Pix(64, 72);
  [S, N, E].forEach((body, row) => {
    for (let f = 0; f < 4; f++) {
      const up = f % 2;
      p.art(f * 16, row * 24 + 2 + (1 - up), body, K);
      if (row === 2) {
        const x = f * 16,
          y = row * 24 + 13 - up;
        p.art(
          x,
          y,
          f === 1
            ? ["eRR...", ".errR.", "...Rrr"]
            : f === 3
              ? ["......", "..eRrr", "eRR..."]
              : ["......", "...err", "..rR..", "..R..."],
          K,
        );
      }
      p.art(f * 16, row * 24 + 20, LEGS[row === 2 ? "e" : "s"][f], K);
    }
  });
  return p;
};
