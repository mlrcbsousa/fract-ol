# fract-ol

An interactive fractal explorer written in C with MiniLibX, the small X11 and OpenGL wrapper used at 42 School. It draws the **Mandelbrot**, **Julia** and **Burning Ship** sets. You zoom with the mouse wheel, pan with the arrow keys and cycle colours with `C`.

[Try it in the browser](demo/){ .md-button .md-button--primary } [View on GitHub](https://github.com/mlrcbsousa/fract-ol){ .md-button }

![Zooming into the Mandelbrot set](assets/zoom.gif)

| Mandelbrot | Julia (c = -0.8 + 0.156i) | Burning Ship |
| --- | --- | --- |
| ![Mandelbrot](assets/mandelbrot.png) | ![Julia](assets/julia.png) | ![Burning Ship](assets/burning-ship.png) |

## Quick start

```bash
git clone https://github.com/mlrcbsousa/fract-ol.git && cd fract-ol
make                      # fetches MiniLibX on Linux, builds libft and fractol
./fractol Mandelbrot
```

With only Docker installed, run `make docker` to build and test in `ghcr.io/mlrcbsousa/minilibx`.

## Contents

- [Usage](usage.md): arguments, controls, good Julia constants.
- [Architecture](architecture.md): how a pixel becomes a colour, and how zoom works.
- [Browser demo](web.md): the WebGL port, and how it maps to the C code.
- [Development](development.md): build options, tests, screenshots, CI, installing MiniLibX by hand.

The screenshots on this page are rendered in CI from the real binary on a virtual display.
