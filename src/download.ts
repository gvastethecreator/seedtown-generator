import { label as localize } from "./text";
import { godotProject, type OutFile } from "./godot";
import { tiledProject } from "./tiled";
import { zipFiles } from "./zip";
import type { World } from "./place";

function size(files: OutFile[]) {
  return (
    Math.max(1, Math.round(files.reduce((sum, file) => sum + file.bytes.length, 0) / 1024)) + " KB"
  );
}

function contents(list: HTMLUListElement, files: OutFile[]) {
  const rooms = files.filter((f) => f.name.startsWith("rooms/"));
  const player = files.filter((f) => /^(player|tiles\/hero|scripts\/)/.test(f.name));
  const lines = files
    .filter((f) => !rooms.includes(f) && !player.includes(f))
    .map((f) => [f.name, size([f])]);
  lines.push([`rooms/ (${rooms.length})`, size(rooms)]);
  if (player.length) lines.push(["player and 3 scripts", size(player)]);
  list.replaceChildren(
    ...lines.map(([name, bytes]) => {
      const row = document.createElement("li"),
        label = document.createElement("span"),
        value = document.createElement("i");
      if (name === "player and 3 scripts") localize(label, name, "personaje y 3 scripts");
      else label.textContent = name;
      value.textContent = bytes;
      row.append(label, value);
      return row;
    }),
  );
}

function save(files: OutFile[], name: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(zipFiles(files));
  a.href = url;
  a.download = name;
  try {
    a.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

export function downloads(dialog: HTMLDialogElement, screen: HTMLCanvasElement) {
  dialog.querySelector<HTMLButtonElement>("[data-k=close]")!.onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    for (const button of dialog.querySelectorAll<HTMLButtonElement>("[data-pack]"))
      button.onclick = null;
    screen.focus({ preventScroll: true });
  });
  return (world: World) => {
    const region = world.places[0];
    localize(
      dialog.querySelector(".facts")!,
      `${world.name}, number ${world.seed}. ${region.w} by ${region.h} tiles, ${region.doors.length} houses you can walk into, ${world.places.length - 1} rooms and cellars.`,
      `${world.name}, número ${world.seed}. ${region.w} por ${region.h} baldosas, ${region.doors.length} casas para explorar y ${world.places.length - 1} habitaciones y sótanos.`,
    );
    for (const [kind, make] of Object.entries({ godot: godotProject, tiled: tiledProject })) {
      const button = dialog.querySelector<HTMLButtonElement>(`[data-pack="${kind}"]`)!;
      const list = button.parentElement!.querySelector("ul")!;
      list.replaceChildren();
      let files: OutFile[] | undefined;
      const prepare = async (download: boolean) => {
        if (button.getAttribute("aria-busy") === "true") return;
        button.setAttribute("aria-busy", "true");
        localize(button, "Packing", "Preparando");
        try {
          if (!files) {
            files = await make(world);
            if (button.onclick !== onClick) return;
            contents(list, files);
          }
          if (download)
            save(
              files,
              `${world.name.toLowerCase().replace(/\W+/g, "-")}-${world.seed}-${kind}.zip`,
            );
          localize(button, "Download", "Descargar");
        } catch {
          if (button.onclick === onClick)
            localize(
              button,
              "The file could not be made. Try again.",
              "No se pudo crear el archivo. Probá otra vez.",
            );
        } finally {
          if (button.onclick === onClick) button.removeAttribute("aria-busy");
        }
      };
      const onClick = () => void prepare(true);
      button.onclick = onClick;
      button.removeAttribute("aria-busy");
      void prepare(false);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
