#!/usr/bin/env bash
# Generate a fresh project, import it, and walk every floor using the arrow actions.
set -euo pipefail
cd "$(dirname "$0")/.."
number=${1:?Usage: test/probar.sh NUMBER}
godot=${GODOT:-godot}
mkdir -p .scratch
scratch=$(cd .scratch && pwd -P)
out=$(mktemp -d "$scratch/walk.XXXXXXXX")
trap 'if [[ "$out" == "$scratch"/walk.???????? && ! -L "$out" ]]; then rm -rf -- "$out"; fi' EXIT

bun test/exportar.ts "$number" "$out"
cp test/caminar.gd "$out/godot/"
cd "$out/godot"
timeout 60 "$godot" --headless --path . --import > ../import.log 2>&1 || { tail -30 ../import.log; exit 1; }
if grep -i 'error:' ../import.log; then exit 1; fi
timeout 100 "$godot" --headless --path . --fixed-fps 60 --script res://caminar.gd 2>&1 | tee ../walk.log
grep -qx 'OK[[:space:]]*' ../walk.log
if grep -i 'error:' ../walk.log; then exit 1; fi
