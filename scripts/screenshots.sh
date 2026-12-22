#!/usr/bin/env bash
# Render the images used by the README and docs, headless, with mlx-shot.
# mlx-shot ships in ghcr.io/mlrcbsousa/minilibx; elsewhere run `make docker-shots`.
# Usage: scripts/screenshots.sh ./fractals docs/assets
set -euo pipefail
BIN="$1"
OUT="${2:-docs/assets}"
command -v mlx-shot > /dev/null || { echo "mlx-shot not found: run 'make docker-shots'" >&2; exit 1; }
mkdir -p "$OUT"

mlx-shot -s 1000x1000 -w 2 "$OUT/mandelbrot.png"   -- "$BIN" Mandelbrot
mlx-shot -s 1000x1000 -w 2 "$OUT/julia.png"        -- "$BIN" Julia -0.8 0.156
mlx-shot -s 1000x1000 -w 2 "$OUT/burning-ship.png" -- "$BIN" "Burning Ship"

# Scroll-zoom toward the seahorse valley, then shift colours twice.
ZOOM=""
for _ in $(seq 12); do ZOOM="$ZOOM 4@630,560"; done
mlx-shot -s 1000x1000 -w 2 -W 400 -f 8 -c "$ZOOM" -k "c c" "$OUT/zoom.gif" -- "$BIN" Mandelbrot
