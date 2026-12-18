# Browser demo

[Open the demo](../demo/){ .md-button .md-button--primary }

The browser version in [`web/`](https://github.com/mlrcbsousa/fract-ol/tree/main/web) is a TypeScript port. One WebGL2 fragment shader does what `formulas.c` and `draw.c` do. The GPU runs the escape-time loop for every pixel at once, so it redraws at 60 fps.

## Matches the C version

- The same three formulas, the same escape test, and the same colour polynomials and channel rotation (`c`).
- The same axis orientation, so the Burning Ship sails upright.
- The same keys: arrows pan, scroll zooms at the cursor, `c` shifts colours.

## Adds

| Key | Action |
| --- | --- |
| Drag, pinch | Pan and zoom on touch screens and trackpads |
| `1` `2` `3` | Switch fractal |
| `j` | The Julia constant follows the mouse |
| `[` `]` | Fewer or more iterations (20 to 5000) |
| `s` | Smooth or banded colouring |
| `p` | Save a PNG |
| `v` | Start or stop a video recording (MP4 or WebM) |
| `d` | Dive: zoom continuously toward a detailed spot |
| `r`, `Esc` | Reset everything |

The address bar keeps the current view, so you can share a link to a spot.

## Limits

GPUs use 32-bit floats, so detail turns blocky past about 100,000x zoom. The C version, with doubles, goes much deeper.

## Build

```bash
make web          # or: cd web && npm ci && npm run build
open web/dist/index.html
```

The build type-checks with `tsc --strict`, bundles with esbuild and inlines everything into a single HTML file. CI deploys it to `/demo/` on the docs site.
