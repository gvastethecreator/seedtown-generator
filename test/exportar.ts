import { makeWorld } from "../src/level";
import { godotProject } from "../src/godot";
import { tiledProject } from "../src/tiled";

const [seed, out] = process.argv.slice(2);
if (!seed || !out) throw new Error("Usage: bun test/exportar.ts <number> <folder>");
const world = makeWorld(seed);
for (const [target, exportFiles] of Object.entries({ godot: godotProject, tiled: tiledProject })) {
  for (const file of await exportFiles(world))
    await Bun.write(`${out}/${target}/${file.name}`, file.bytes);
}
console.log(world.name, world.places[0].doors.length, "houses,", world.places.length - 1, "rooms");
