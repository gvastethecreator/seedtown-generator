import { hex } from "./pix";
const ramp = (s: string) => s.split(" ").map((c) => hex("#" + c));
/** Shadows lean to plum and lights to yellow, in every ramp. */
export const C = {
  ink: hex("#1d1a2b"),
  shade: hex("#2f2745"),
  green: ramp("1f3b3a 2e5a41 47783f 6b984a 97b956 cbd673"),
  brown: ramp("3a2433 5b3540 86503f b27848 d9a866 f0d39a"),
  stone: ramp("3a3a52 595a73 7f8091 a9a8ae d3cfc8 f0ece0"),
  water: ramp("1f3a5c 2a5a7c 3b819b 6db2b8 c9ecdd"),
  red: ramp("4d1f35 832f40 b84a42 dd7650 f3a873"),
  gold: ramp("5c3a33 936336 c58f3f e8bd62 f8e09a"),
  slate: ramp("2c2d4c 454e76 65769b 93a8bd c6d5d8"),
  plum: ramp("3a2347 623660 8d507a ba7a90 dcabac"),
  moss: ramp("26343d 3c5a4e 5b7f5c 8aa570 bcc98d"),
  plaster: ramp("94706c c7a488 e4cba4 f6e8c9"),
  snow: ramp("8ea3c4 c0cfe0 e2eaee fbfbf6"),
  sand: ramp("a67648 d0a266 e8c887 f7e3b1"),
  lamp: ramp("f2893f ffc45c ffe9a3 fffbe0"),
  skin: ramp("9c5b4a d99a72 f3c79c"),
};
