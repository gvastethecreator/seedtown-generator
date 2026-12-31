import { makeWorld, NoTown } from "./level";
import { LAYERS, type World } from "./place";

export type Result = { world: World } | { error: "empty" | "failed" };

self.onmessage = ({ data }: MessageEvent<string>) => {
  try {
    const world = makeWorld(data);
    const buffers = world.places.flatMap((p) => LAYERS.map((layer) => p[layer].buffer));
    postMessage({ world } satisfies Result, {
      transfer: [world.tiles.sheet.d.buffer, world.map.d.buffer, ...buffers],
    });
  } catch (error) {
    if (!(error instanceof NoTown)) console.error(error);
    postMessage({ error: error instanceof NoTown ? "empty" : "failed" } satisfies Result);
  }
};
