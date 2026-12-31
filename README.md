# Seedtown

[Play Seedtown](https://seedtown.gvaste.dev/). Generate a town, walk into its houses and take the whole region into Godot or Tiled.

![A traveler outside Eldford’s inn in the afternoon](public/eldford-28.png)

## Run

With Bun 1.5, run `bun install --frozen-lockfile` and `bun run dev`. Open the local URL. Enter **28** for Eldford. Tap a roof to walk to its door, or use WASD or the arrow keys. Press **X** to see collisions and **M** for the map. Switch between English and Spanish in the expanded map or download panel.

## Export

Press **E**, choose a format and unzip the download. In Godot 4.3 or later, import `project.godot` and press **F5**. In Tiled, open `world.tmx`. Both exports include the tile art, doors and collisions. File names and editor properties stay in English.

## Develop

Run `bun test`, `bun run lint` and `bun run build` to test, lint and build the static site. With Godot 4 on your path, `bash test/probar.sh 28` imports the project and walks through every building.

## License

The [MIT License](LICENSE) covers Seedtown, the bundled settlement module from Map Builder 1.0.0 and the maps, artwork and scripts you export. Keep the license with the files you distribute.

The generator includes only the compiled settlement module and its types. [Jersey 10](public/jersey-10-OFL.txt) uses the SIL Open Font License.
