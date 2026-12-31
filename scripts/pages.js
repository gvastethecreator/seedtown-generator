import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const html = readFileSync("dist/index.html", "utf8");
const home = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
const es = home && new URL("es/", home).href;
const translations = {
  "Walk through a pixel town you can take into a game. Pick a number and download its world for Godot or Tiled.":
    "Recorré un pueblo de píxeles y llevátelo a tu juego. Elegí un número y descargá su mundo para Godot o Tiled.",
  "Pick a number, walk through a pixel town and take the world into Godot or Tiled.":
    "Elegí un número, recorré un pueblo de píxeles y llevá ese mundo a Godot o Tiled.",
  "A traveler at the inn in Eldford, surrounded by lanterns, trees and red roofs in the afternoon.":
    "Un viajero en la posada de Eldford por la tarde, entre faroles, árboles y techos rojos.",
  en_US: "es_AR",
};
function page(spanish) {
  const alternates = home
    ? ["en", "es", "x-default"]
        .map(
          (lang) =>
            '<link rel="alternate" hreflang="' +
            lang +
            '" href="' +
            (lang === "es" ? es : home) +
            '">',
        )
        .join("")
    : "";
  return html
    .replaceAll('href="./', spanish ? 'href="../' : 'href="./')
    .replace('<html lang="en">', spanish ? '<html lang="es">' : '<html lang="en">')
    .replace("</head>", alternates + "</head>")
    .replace(/<(?:meta|link)\s[^>]+>/g, (tag) => {
      const field = tag.includes('rel="canonical"') ? "href" : "content";
      const en = tag.match(new RegExp(field + '="([^"]+)"'))?.[1];
      if (!en) return tag;
      const translated = en === home ? es : translations[en];
      if (!translated) {
        if (/"(?:description|(?:og|twitter):(?:description|image:alt))"/.test(tag))
          throw Error("Missing translation: " + en);
        return tag;
      }
      return tag.replace(
        field + '="' + en + '"',
        'data-en="' +
          en +
          '" data-es="' +
          translated +
          '" ' +
          field +
          '="' +
          (spanish ? translated : en) +
          '"',
      );
    });
}
mkdirSync("dist/es", { recursive: true });
writeFileSync("dist/es/index.html", page(true));
writeFileSync("dist/index.html", page(false));
