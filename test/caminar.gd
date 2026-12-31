extends SceneTree
# Walks the exported project with the arrow keys only: every door, every floor, and back.
var steps := 0
var fails: Array[String] = []
var doors_in := 0
var floors := 0
const KEYS := {Vector2i(1, 0): "ui_right", Vector2i(-1, 0): "ui_left", Vector2i(0, 1): "ui_down", Vector2i(0, -1): "ui_up"}

func _initialize() -> void:
	change_scene_to_file(ProjectSettings.get_setting("application/run/main_scene"))
	run.call_deferred()

func tick() -> void:
	steps += 1
	await physics_frame

func ready_scene() -> void:
	await process_frame
	await process_frame
	await tick()

func cell_of(p: Vector2) -> Vector2i:
	return Vector2i((p / 16.0).floor())

func solid(place: Node, c: Vector2i) -> bool:
	var ground := false
	for n in ["Ground", "Detail", "Base"]:
		var d: TileData = place.get_node(n).get_cell_tile_data(c)
		if d == null: continue
		if n == "Ground": ground = true
		if d.get_collision_polygons_count(0) > 0: return true
	return not ground

func route(place: Node, from: Vector2i, to: Vector2i, avoid: Dictionary) -> Array[Vector2i]:
	var back := {from: from}
	var queue: Array[Vector2i] = [from]
	var i := 0
	while i < queue.size() and not back.has(to):
		var c := queue[i]
		i += 1
		for d in KEYS:
			var n: Vector2i = c + d
			if back.has(n) or solid(place, n) or (avoid.has(n) and n != to): continue
			back[n] = c
			queue.append(n)
	var out: Array[Vector2i] = []
	if not back.has(to): return out
	var c := to
	while c != from:
		out.push_front(c)
		c = back[c]
	return out

func free_keys() -> void:
	for k in KEYS.values(): Input.action_release(k)

# Returns true when the scene changed on the way, which is what a door does.
func walk(to: Vector2i, name: String) -> bool:
	var place := current_scene
	var player: CharacterBody2D = place.get_node("Player")
	var avoid := {}
	for d in place.get_node("Doors").get_children(): avoid[cell_of(d.position)] = true
	var path := route(place, cell_of(player.position), to, avoid)
	if path.is_empty():
		fails.append("no way to " + name)
		return false
	for c in path:
		var goal := Vector2(c) * 16.0 + Vector2(8, 8)
		var tries := 0
		while is_instance_valid(player) and player.position.distance_to(goal) > 1.6:
			var gap := goal - player.position
			free_keys()
			if absf(gap.x) > 1.0: Input.action_press(KEYS[Vector2i(int(signf(gap.x)), 0)])
			if absf(gap.y) > 1.0: Input.action_press(KEYS[Vector2i(0, int(signf(gap.y)))])
			await tick()
			if current_scene != place: break
			tries += 1
			if tries > 120:
				free_keys()
				fails.append("stuck at %s going to %s" % [cell_of(player.position), name])
				return false
		if current_scene != place or not is_instance_valid(player): break
	free_keys()
	for k in 4:
		if current_scene != place and current_scene != null: break
		await tick()
		await process_frame
	return current_scene != place

func door(id: String) -> Dictionary:
	var d := current_scene.get_node_or_null("Doors/" + id)
	return {} if d == null else {"cell": cell_of(d.position), "to": d.to, "at": d.at}

func go(id: String) -> bool:
	var d := door(id)
	if d.is_empty():
		fails.append("no door " + id)
		return false
	if not await walk(d.cell, id):
		fails.append("door %s did not open" % id)
		return false
	await ready_scene()
	if current_scene.scene_file_path != d.to: fails.append("%s led to %s" % [id, current_scene.scene_file_path])
	if current_scene.get_node("Player").position.distance_to(d.at) > 3.0: fails.append("%s left the player at %s" % [id, current_scene.get_node("Player").position])
	return true

func run() -> void:
	await ready_scene()
	var t := Time.get_ticks_msec()
	var left := {}
	for d in current_scene.get_node("Doors").get_children(): left[String(d.name)] = cell_of(d.position)
	var total := left.size()
	while not left.is_empty():
		var me := cell_of(current_scene.get_node("Player").position)
		var next: String = left.keys()[0]
		for k in left: if Vector2(left[k] - me).length() < Vector2(left[next] - me).length(): next = k
		left.erase(next)
		if not await go(next): continue
		doors_in += 1
		if not door("stairs-0").is_empty():
			if await go("stairs-0"):
				floors += 1
				await go("down-0")
		if not await go("out"): break
	# Push against every side of a house for a second: the body must stay out.
	var place := current_scene
	var player: CharacterBody2D = place.get_node("Player")
	var held := 0
	for d in KEYS:
		player.position = place.start
		await tick()
		Input.action_press(KEYS[d])
		for k in 240:
			await tick()
			if current_scene != place: break
		free_keys()
		if current_scene != place:
			await ready_scene()
			await go("out")
			place = current_scene
			player = place.get_node("Player")
			held += 1
			continue
		if solid(place, cell_of(player.position + Vector2(0, 3))): fails.append("walked into a solid cell at %s" % cell_of(player.position))
		else: held += 1
	print("RESULT doors %d of %d, other floors %d, pushes held %d of 4, frames %d, %d ms" % [doors_in, total, floors, held, steps, Time.get_ticks_msec() - t])
	for f in fails.slice(0, 12): print("FAIL ", f)
	print("OK" if fails.is_empty() and doors_in == total else "NOT OK")
	quit(0 if fails.is_empty() and doors_in == total and held == 4 else 1)
