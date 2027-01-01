#!/bin/sh
# Renders house.blend's whole timeline to house.mp4, sharing the frames
# between a few Blender processes. Usage: render.sh [processes, default 2]
set -e
cd "$(dirname "$0")"
N=${1:-2}
FRAMES=$(mktemp -d)
trap 'rm -rf "$FRAMES"' EXIT
pids=""
for i in $(seq 1 "$N"); do
  # Process i renders frames i, i+N, i+2N, ...
  blender -b house.blend -o "$FRAMES/####" -F PNG -s "$i" -j "$N" -a > "$FRAMES/log$i.txt" 2>&1 &
  pids="$pids $!"
done
for p in $pids; do wait "$p" || { tail -n 5 "$FRAMES"/log*.txt; exit 1; }; done
echo "Rendered $(ls "$FRAMES" | grep -c png) frames"
ffmpeg -y -loglevel error -framerate 24 -start_number 1 -i "$FRAMES/%04d.png" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart house.mp4
echo "Wrote blender/house.mp4"
