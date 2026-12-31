export function text(en: string, es: string) {
  return document.documentElement.lang === "es" ? es : en;
}
const words: Record<string, string> = {
  House: "Casa",
  Inn: "Posada",
  Workshop: "Taller",
  Warehouse: "Depósito",
  Chapel: "Capilla",
  Library: "Biblioteca",
  Infirmary: "Enfermería",
  Barracks: "Cuartel",
  Upstairs: "Planta alta",
  Cellar: "Sótano",
  Cave: "Cueva",
  "Ground floor": "Planta baja",
  upstairs: "planta alta",
  cellar: "sótano",
  cave: "cueva",
};
export function destination(name: string) {
  if (document.documentElement.lang !== "es") return name;
  return name.replace(/^[^,]+(?=,|$)|[a-z]+(?=\)$)/g, (part) => words[part] ?? part);
}
export function label(el: Element, en: string, es: string) {
  el.setAttribute("data-en", en);
  el.setAttribute("data-es", es);
  el.textContent = text(en, es);
}
export function interfaceText() {
  const show = (selector: string, en: string, es: string) => {
    document.querySelector(selector)!.textContent = text(en, es);
  };
  const aria = (selector: string, en: string, es: string) =>
    document.querySelector(selector)!.setAttribute("aria-label", text(en, es));
  aria(
    ".screen",
    "Walkable world. Arrow keys or WASD to walk. X for bones, M for the map, R for another world, E to download.",
    "Mundo para recorrer. Caminá con las flechas o WASD. X muestra las colisiones, M el mapa, R otro mundo y E las descargas.",
  );
  aria(".chart canvas", "Your position in the region", "Tu posición en la región");
  aria(".expand", "Expand map", "Ampliar mapa");
  aria(".atlas", "Region map", "Mapa regional");
  aria(
    ".viewport",
    "Map. Scroll with the arrow keys when zoomed in.",
    "Mapa. Cuando lo amplíes, movete con las flechas.",
  );
  aria(".atlas footer button:first-of-type", "Zoom out", "Alejar");
  aria(".atlas footer button:last-of-type", "Zoom in", "Acercar");
  show(".hint", "Arrow keys or tap to walk", "Tocá o usá las flechas para caminar");
  show("[data-k=bones] span", "Bones", "Colisiones");
  show("[data-k=map] span", "Map", "Mapa");
  show(".bar label span", "Number", "Número");
  show("[data-k=another] span", "Another world", "Otro mundo");
  show("[data-k=take] span", "Take it with you", "Llevátelo");
  show(".expand span", "Expand", "Ampliar");
  show(".atlas h2", "Region map", "Mapa regional");
  show(".atlas header button", "Close", "Cerrar");
  show(".atlas footer span", "You", "Vos");
  show("#title", "Take it with you", "Llevátelo");
  show(
    "#godot + p",
    "Open project.godot and press F5. Collisions, doors, lights and a player are already in.",
    "Abrí project.godot y apretá F5. Ya tiene colisiones, puertas, luces y un personaje.",
  );
  show(
    "#tiled + p",
    "Open world.tmx. Solid tiles carry their shape and every door says where it leads.",
    "Abrí world.tmx. Cada baldosa sólida tiene su forma y cada puerta indica adónde lleva.",
  );
  show("[data-k=close]", "Back to the world", "Volver al mundo");
}
