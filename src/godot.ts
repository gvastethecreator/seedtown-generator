// A complete Godot 4 project: open it, press play, walk.
import { heroSheet } from "./hero";
import { T, COLUMNS, LAYERS, type Place, type World } from "./place";
import { png } from "./pix";

export interface OutFile {
  name: string;
  bytes: Uint8Array;
}
const text = (name: string, body: string): OutFile => ({
  name,
  bytes: new TextEncoder().encode(body),
});
const b64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 3000)
    s += String.fromCharCode(...bytes.subarray(i, i + 3000));
  return btoa(s);
};

/** TileMapLayer data, format 0: two bytes, then twelve per cell. */
const cells = (layer: Int32Array, w: number): string => {
  const used = layer.reduce((n, v) => n + +(v > 0), 0),
    out = new Uint8Array(2 + used * 12),
    v = new DataView(out.buffer);
  let at = 2;
  layer.forEach((n, i) => {
    if (!n) return;
    [i % w, Math.floor(i / w), 0, (n - 1) % COLUMNS, Math.floor((n - 1) / COLUMNS), 0].forEach(
      (q, k) => v.setInt16(at + k * 2, q, true),
    );
    at += 12;
  });
  return b64(out);
};
const file = (id: string) => (id === "world" ? "res://world.tscn" : `res://rooms/${id}.tscn`);
const q = (s: string) => JSON.stringify(s);
const scene = (p: Place): string => {
  const px = (n: number) => n * T + T / 2,
    dark = p.id !== "world";
  const out = [
    `[gd_scene load_steps=8 format=4]`,
    "",
    '[ext_resource type="TileSet" path="res://tiles/tiles.tres" id="1"]',
    '[ext_resource type="Script" path="res://scripts/place.gd" id="2"]',
    '[ext_resource type="Script" path="res://scripts/door.gd" id="3"]',
    '[ext_resource type="PackedScene" path="res://player.tscn" id="4"]',
    "",
    '[sub_resource type="RectangleShape2D" id="door"]',
    "size = Vector2(6, 9)",
    "",
    '[sub_resource type="Gradient" id="glow"]',
    "offsets = PackedFloat32Array(0, 0.35, 1)",
    "colors = PackedColorArray(1, 0.86, 0.58, 1, 1, 0.62, 0.34, 0.45, 1, 0.5, 0.3, 0)",
    "",
    '[sub_resource type="GradientTexture2D" id="light"]',
    'gradient = SubResource("glow")',
    "width = 128",
    "height = 128",
    "fill = 1",
    "fill_from = Vector2(0.5, 0.5)",
    "fill_to = Vector2(1, 0.5)",
    "",
    `[node name=${q(p.id === "world" ? "World" : "Room")} type="Node2D"]`,
    'script = ExtResource("2")',
    `title = ${q(p.title)}`,
    `size = Vector2i(${p.w}, ${p.h})`,
    `start = Vector2(${px(p.start.x)}, ${px(p.start.y)})`,
    "",
  ];
  LAYERS.forEach((l) =>
    out.push(
      `[node name="${l[0].toUpperCase() + l.slice(1)}" type="TileMapLayer" parent="."]`,
      ...(l === "above" ? ["z_index = 2"] : []),
      `tile_map_data = PackedByteArray("${cells(p[l], p.w)}")`,
      'tile_set = ExtResource("1")',
      "",
    ),
  );
  out.push(
    '[node name="Dusk" type="CanvasModulate" parent="."]',
    `color = ${dark ? "Color(0.62, 0.54, 0.66, 1)" : "Color(0.88, 0.88, 0.93, 1)"}`,
    "",
    '[node name="Lights" type="Node2D" parent="."]',
    "z_index = 3",
    "",
  );
  p.lights.forEach((l, k) =>
    out.push(
      `[node name="Light${k + 1}" type="PointLight2D" parent="Lights"]`,
      `position = Vector2(${px(l.x)}, ${px(l.y)})`,
      'texture = SubResource("light")',
      `texture_scale = ${(l.r / 4).toFixed(2)}`,
      "energy = 0.8",
      "",
    ),
  );
  out.push('[node name="Doors" type="Node2D" parent="."]', "");
  p.doors.forEach((d) =>
    out.push(
      `[node name=${q(d.id)} type="Area2D" parent="Doors"]`,
      `position = Vector2(${px(d.x)}, ${px(d.y)})`,
      'script = ExtResource("3")',
      `to = ${q(file(d.to))}`,
      `at = Vector2(${px(d.at.x)}, ${px(d.at.y)})`,
      `label = ${q(d.label)}`,
      "",
      `[node name="Shape" type="CollisionShape2D" parent="Doors/${d.id}"]`,
      'shape = SubResource("door")',
      "",
    ),
  );
  out.push(
    '[node name="Player" parent="." instance=ExtResource("4")]',
    `position = Vector2(${px(p.start.x)}, ${px(p.start.y)})`,
    "",
  );
  return out.join("\n");
};
const PLACE = `extends Node2D
## One open region or one floor of a building.
@export var title := ""
@export var size := Vector2i.ZERO
@export var start := Vector2.ZERO
## Where the last door sends the player. Empty when the game starts.
static var arrive: Variant = null

func _ready() -> void:
	var player: CharacterBody2D = $Player
	player.position = start if arrive == null else arrive
	arrive = null
	var camera: Camera2D = player.get_node("Camera")
	var view := get_viewport_rect().size / camera.zoom
	var room := Vector2(size) * ${T}.0
	# A room smaller than the window stays centred.
	var spare := ((view - room) / 2.0).max(Vector2.ZERO)
	camera.limit_left = -int(spare.x)
	camera.limit_top = -int(spare.y)
	camera.limit_right = int(room.x + spare.x)
	camera.limit_bottom = int(room.y + spare.y)
	camera.reset_smoothing()
`;
const DOOR = `extends Area2D
## Step in and appear somewhere else.
@export_file("*.tscn") var to := ""
@export var at := Vector2.ZERO
@export var label := ""

func _ready() -> void:
	body_entered.connect(_enter)

func _enter(body: Node2D) -> void:
	if body.name != "Player":
		return
	preload("res://scripts/place.gd").arrive = at
	get_tree().change_scene_to_file.call_deferred(to)
`;
const PLAYER = `extends CharacterBody2D
@export var speed := 88.0
var clock := 0.0

func _physics_process(delta: float) -> void:
	var way := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	velocity = way * speed
	move_and_slide()
	var room := Vector2(get_parent().size) * 16.0
	position = position.clamp(Vector2(5, 0.5), room - Vector2(5, 6.5))
	var picture: Sprite2D = $Picture
	if way == Vector2.ZERO:
		picture.frame = picture.frame - picture.frame % 4
		return
	clock += delta * 8.0
	var row := 2 if absf(way.x) > absf(way.y) else (1 if way.y < 0 else 0)
	picture.flip_h = row == 2 and way.x < 0
	picture.frame = row * 4 + int(clock) % 4
`;
export const godotProject = async (w: World): Promise<OutFile[]> => {
  const sheet = w.tiles.sheet,
    t = [
      '[gd_resource type="TileSet" load_steps=3 format=3]',
      "",
      '[ext_resource type="Texture2D" path="res://tiles/tiles.png" id="1"]',
      "",
      '[sub_resource type="TileSetAtlasSource" id="1"]',
      'texture = ExtResource("1")',
    ];
  w.tiles.list.forEach((tile, i) => {
    const at = `${i % COLUMNS}:${Math.floor(i / COLUMNS)}`;
    t.push(`${at}/0 = 0`);
    if (tile.solid)
      t.push(
        `${at}/0/physics_layer_0/polygon_0/points = PackedVector2Array(-8, -8, 8, -8, 8, 8, -8, 8)`,
      );
    t.push(`${at}/0/custom_data_0 = ${q(tile.name)}`);
  });
  t.push(
    "",
    "[resource]",
    "physics_layer_0/collision_layer = 1",
    'custom_data_layer_0/name = "name"',
    "custom_data_layer_0/type = 4",
    'sources/0 = SubResource("1")',
    "",
  );
  const name = w.name;
  return [
    text(
      "project.godot",
      `config_version=5\n\n[application]\n\nconfig/name=${q(`${name}, ${w.seed}`)}\nrun/main_scene="res://world.tscn"\nconfig/features=PackedStringArray("4.3", "GL Compatibility")\n\n[display]\n\nwindow/size/viewport_width=480\nwindow/size/viewport_height=270\nwindow/size/window_width_override=1440\nwindow/size/window_height_override=810\nwindow/stretch/mode="viewport"\n\n[rendering]\n\ntextures/canvas_textures/default_texture_filter=0\nrenderer/rendering_method="gl_compatibility"\nrenderer/rendering_method.mobile="gl_compatibility"\n2d/snap/snap_2d_transforms_to_pixel=true\nenvironment/defaults/default_clear_color=Color(0.06, 0.05, 0.09, 1)\n`,
    ),
    text(
      "README.txt",
      `${name}, number ${w.seed}\n\nOpen project.godot with Godot 4.3 or newer and press F5.\nWalk with the arrow keys. Step on a door to go in.\n\nworld.tscn     the open region\nrooms/         one scene per floor\ntiles/         the tile set, with collisions and a name on every tile\nscripts/       three short scripts: place, door and player\n\n${name}, número ${w.seed}\n\nAbrí project.godot en Godot 4.3 o posterior y apretá F5.\nCaminá con las flechas. Pisá una puerta para entrar.\n\nworld.tscn     la región\nrooms/         una escena por piso\ntiles/         las baldosas con sus nombres y colisiones\nscripts/       los scripts del lugar, la puerta y el personaje\n`,
    ),
    text("scripts/place.gd", PLACE),
    text("scripts/door.gd", DOOR),
    text("scripts/player.gd", PLAYER),
    text(
      "player.tscn",
      `[gd_scene load_steps=4 format=3]\n\n[ext_resource type="Script" path="res://scripts/player.gd" id="1"]\n[ext_resource type="Texture2D" path="res://tiles/hero.png" id="2"]\n\n[sub_resource type="RectangleShape2D" id="1"]\nsize = Vector2(10, 7)\n\n[node name="Player" type="CharacterBody2D"]\nz_index = 1\nmotion_mode = 1\nscript = ExtResource("1")\n\n[node name="Picture" type="Sprite2D" parent="."]\nposition = Vector2(0, -6)\ntexture = ExtResource("2")\nhframes = 4\nvframes = 3\n\n[node name="Shape" type="CollisionShape2D" parent="."]\nposition = Vector2(0, 3)\nshape = SubResource("1")\n\n[node name="Camera" type="Camera2D" parent="."]\n`,
    ),
    text("tiles/tiles.tres", t.join("\n")),
    { name: "tiles/tiles.png", bytes: await png(sheet) },
    { name: "tiles/hero.png", bytes: await png(heroSheet()) },
    ...w.places.map((p) => text(file(p.id).slice(6), scene(p))),
  ];
};
