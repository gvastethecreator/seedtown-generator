import { expect, test } from "bun:test";
import { godotProject } from "../src/godot";
import { makeWorld } from "../src/level";
import { COLUMNS } from "../src/place";
import { tiledProject } from "../src/tiled";
import { Walk } from "../src/walk";

const world = makeWorld("28");

test("Eldford's inn can be entered from the roof, climbed and exited by tapping", () => {
  const walk = new Walk(world);
  expect(walk.place.title).toBe("Eldford");
  expect(walk.place.doors).toHaveLength(17);
  expect(walk.world.places).toHaveLength(23);
  const roof = walk.place.doors.find((d) => d.id === "eldford-inn-1")!.house!;
  for (const [cell, destination] of [
    [roof, "eldford-inn-1"],
    [{ x: 1, y: 10 }, "eldford-inn-1-upstairs"],
    [{ x: 10, y: 13 }, "eldford-inn-1"],
    [{ x: 6, y: 12 }, "world"],
  ] as const) {
    walk.goTo(cell);
    for (let tick = 0; tick < 300; tick++) {
      const door = walk.step(1 / 30, 0, 0);
      if (door) {
        walk.enter(door);
        break;
      }
    }
    expect(walk.place.id).toBe(destination);
  }
});

test("Godot and Tiled give collision shapes to exactly the solid tiles", async () => {
  const solid = world.tiles.list.flatMap((tile, i) => (tile.solid ? [i] : []));
  const godot = await godotProject(world),
    tiled = await tiledProject(world);
  const tres = new TextDecoder().decode(godot.find((f) => f.name === "tiles/tiles.tres")!.bytes);
  const tsx = new TextDecoder().decode(tiled.find((f) => f.name === "tiles/tiles.tsx")!.bytes);
  const polygons = [
    ...tres.matchAll(
      /^(\d+):(\d+)\/0\/physics_layer_0\/polygon_0\/points = PackedVector2Array\(-8, -8, 8, -8, 8, 8, -8, 8\)/gm,
    ),
  ];
  expect(polygons.map(([, x, y]) => Number(y) * COLUMNS + Number(x))).toEqual(solid);
  const tiles = [...tsx.matchAll(/<tile id="(\d+)">([\s\S]*?)<\/tile>/g)];
  expect(
    tiles
      .filter(([, , body]) => body.includes('width="16" height="16"'))
      .map(([, id]) => Number(id)),
  ).toEqual(solid);
  expect(
    tiles
      .filter(([, , body]) => body.includes('name="solid" type="bool" value="true"'))
      .map(([, id]) => Number(id)),
  ).toEqual(solid);
});
