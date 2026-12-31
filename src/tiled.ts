// The same world as Tiled maps: one map per place, one shared tile set.
import type { OutFile } from "./godot";
import { T, COLUMNS, LAYERS, type Place, type World } from "./place";
import { png } from "./pix";

const text = (name: string, body: string): OutFile => ({
  name,
  bytes: new TextEncoder().encode(body),
});
const x = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const map = (p: Place): string => {
  const up = p.id === "world" ? "" : "../",
    link = (id: string) =>
      id === "world" ? `${up}world.tmx` : p.id === "world" ? `rooms/${id}.tmx` : `${id}.tmx`;
  let id = 1;
  const layers = LAYERS.map(
    (l, k) =>
      ` <layer id="${k + 1}" name="${l}" width="${p.w}" height="${p.h}">\n  <data encoding="csv">\n${Array.from({ length: p.h }, (_, y) => Array.from(p[l].subarray(y * p.w, (y + 1) * p.w)).join(",")).join(",\n")}\n</data>\n </layer>`,
  );
  const doors = p.doors.map(
    (d) =>
      `  <object id="${id++}" name="${x(d.id)}" type="door" x="${d.x * T}" y="${d.y * T}" width="${T}" height="${T}">\n   <properties>\n    <property name="at_x" type="int" value="${d.at.x}"/>\n    <property name="at_y" type="int" value="${d.at.y}"/>\n    <property name="label" value="${x(d.label)}"/>\n    <property name="to" type="file" value="${link(d.to)}"/>\n   </properties>\n  </object>`,
  );
  const start = `  <object id="${id++}" name="start" type="start" x="${p.start.x * T + 8}" y="${p.start.y * T + 8}">\n   <point/>\n  </object>`;
  const lights = p.lights.map(
    (l) =>
      `  <object id="${id++}" type="light" x="${l.x * T + 8}" y="${l.y * T + 8}">\n   <properties>\n    <property name="radius" type="float" value="${l.r * T}"/>\n   </properties>\n   <point/>\n  </object>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<map version="1.10" tiledversion="1.11.0" orientation="orthogonal" renderorder="right-down" width="${p.w}" height="${p.h}" tilewidth="${T}" tileheight="${T}" infinite="0" nextlayerid="8" nextobjectid="${id}">\n <properties>\n  <property name="title" value="${x(p.title)}"/>\n </properties>\n <tileset firstgid="1" source="${up}tiles/tiles.tsx"/>\n${layers.join("\n")}\n <objectgroup id="5" name="doors">\n${doors.join("\n")}\n </objectgroup>\n <objectgroup id="6" name="start">\n${start}\n </objectgroup>\n <objectgroup id="7" name="lights" visible="0">\n${lights.join("\n")}\n </objectgroup>\n</map>\n`;
};
export const tiledProject = async (w: World): Promise<OutFile[]> => {
  const sheet = w.tiles.sheet;
  const tiles = w.tiles.list.map(
    (t, i) =>
      ` <tile id="${i}">\n  <properties>\n   <property name="name" value="${x(t.name)}"/>\n   <property name="solid" type="bool" value="${t.solid}"/>\n  </properties>${t.solid ? `\n  <objectgroup draworder="index" id="2">\n   <object id="1" x="0" y="0" width="${T}" height="${T}"/>\n  </objectgroup>` : ""}\n </tile>`,
  );
  return [
    text(
      "tiles/tiles.tsx",
      `<?xml version="1.0" encoding="UTF-8"?>\n<tileset version="1.10" tiledversion="1.11.0" name="tiles" tilewidth="${T}" tileheight="${T}" tilecount="${(sheet.h / T) * COLUMNS}" columns="${COLUMNS}">\n <image source="tiles.png" width="${sheet.w}" height="${sheet.h}"/>\n${tiles.join("\n")}\n</tileset>\n`,
    ),
    { name: "tiles/tiles.png", bytes: await png(sheet) },
    text(
      "README.txt",
      `${w.name}, number ${w.seed}\n\nOpen world.tmx with Tiled 1.10 or newer.\nSolid tiles carry a collision shape and solid = true.\nThe doors layer says where each door leads: to, at_x and at_y.\n\n${w.name}, número ${w.seed}\n\nAbrí world.tmx en Tiled 1.10 o posterior.\nLas baldosas sólidas tienen una forma de colisión y solid = true.\nLa capa doors indica el destino de cada puerta con to, at_x y at_y.\n`,
    ),
    ...w.places.map((p) => text(p.id === "world" ? "world.tmx" : `rooms/${p.id}.tmx`, map(p))),
  ];
};
