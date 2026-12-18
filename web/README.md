# fract-ol web

The fract-ol renderer ported to TypeScript + WebGL2, so it runs in any browser.
One fragment shader does the work of `srcs/formulas.c` and `srcs/draw.c`: same
three fractals, same colour formula, same controls, plus smooth zoom, pinch,
a live Julia constant, PNG snapshots and video recording.

```bash
cd web
npm ci
npm run build      # type-checks, bundles, writes dist/index.html (one file)
open dist/index.html
```

Pushing to `main` deploys it to https://mlrcbsousa.github.io/fract-ol/demo/ alongside the docs (`.github/workflows/pages.yml`).

| Key | Action |
| --- | --- |
| Scroll / pinch, drag | Zoom, pan |
| Arrows, `+` `-` | Move, zoom |
| `c` | Shift colours |
| `1` `2` `3` | Mandelbrot, Julia, Burning Ship |
| `j` | Julia constant follows the mouse |
| `[` `]`, `s` | Fewer/more iterations, smooth or banded colour |
| `p`, `v`, `d` | Save PNG, start/stop video, dive (auto zoom) |
| `r`, Esc | Reset everything |

Single-precision floats on the GPU limit zoom to about 100,000x.
