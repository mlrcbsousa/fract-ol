# Fractals

An interactive fractal explorer in C and MiniLibX: Mandelbrot, Julia and Burning Ship sets, with mouse-wheel zoom, panning and colour shifts.

> Personal learning project. It teaches the basics of computer graphics: pixel buffers, complex-number maths, event hooks and mapping screen space to the complex plane.

**[Try it in the browser](https://mlrcbsousa.github.io/fractals/demo/)** · **[Documentation](https://mlrcbsousa.github.io/fractals/)**

![Zooming into the Mandelbrot set](docs/assets/zoom.gif)

| Mandelbrot | Julia (c = -0.8 + 0.156i) | Burning Ship |
| --- | --- | --- |
| ![Mandelbrot](docs/assets/mandelbrot.png) | ![Julia](docs/assets/julia.png) | ![Burning Ship](docs/assets/burning-ship.png) |

## Features

- Three fractals: Mandelbrot, Julia (any constant from the command line) and Burning Ship.
- Zoom in and out with the mouse wheel, centred on the cursor.
- Pan with the arrow keys and cycle the palette with `C`.
- Linux (X11) and macOS (OpenGL MiniLibX) builds.
- A browser version in [`web/`](web/): the same maths in one WebGL shader, with smooth zoom, pinch, PNG snapshots and video recording.

## Getting started

### Prerequisites

- Linux: `gcc`, `make`, `git` and the X11 headers (`libx11-dev libxext-dev libbsd-dev`).
- macOS: Xcode command line tools and MiniLibX for OpenGL installed as `libmlx`.
- Or only Docker: everything builds inside `ghcr.io/mlrcbsousa/minilibx`.

### Build

```bash
git clone https://github.com/mlrcbsousa/fractals.git
cd fractals
make            # on Linux this also fetches MiniLibX (pinned) into mlx/
```

No X11 headers? Build and test in the container instead:

```bash
make docker     # build + tests inside ghcr.io/mlrcbsousa/minilibx
```

### Usage

```bash
./fractals Mandelbrot
./fractals Julia -0.8 0.156
./fractals "Burning Ship"
make run FRACTAL=Julia ARGS="0.285 0.01"
```

Any other input prints the usage and exits with status 1. Julia needs both parts of the constant `c = a + bi`.

| Input | Action |
| --- | --- |
| Mouse wheel | Zoom in or out at the cursor |
| Arrow keys | Move the view by 5% |
| `C` | Shift the colour palette |
| `Esc` or close button | Quit |

## Make targets

| Target | What it does |
| --- | --- |
| `make` | Build `./fractals` (and libft, and MiniLibX on Linux) |
| `make run` | Build and open `FRACTAL` (default Mandelbrot), with `ARGS` for Julia |
| `make test` | Argument checks plus a headless render of each fractal (needs Xvfb) |
| `make docker` / `make docker-shots` | Build and test, or render the screenshots, inside the MiniLibX image |
| `make screenshots` | Re-render `docs/assets/` with `mlx-shot` |
| `make web` / `make docs` | Build the browser version, or the docs site with the demo at `/demo/` |
| `make valgrind` | A memcheck run |
| `make clean` / `fclean` / `re` | The usual |

## Project structure

```
fractals.c           entry point: argument parsing, window and image setup
srcs/formulas.c     Mandelbrot, Julia and Burning Ship escape-time loops
srcs/draw.c         per-pixel colouring into the MiniLibX image
srcs/hooks.c        keyboard, mouse-wheel zoom and window close
srcs/range.c        mapping between screen pixels and the complex plane
includes/           fractals.h, ft_mlx.h, ft_point.h, ft_range.h
linux/ mac/         key codes per platform
libft/              shared C library ([c-stdlib](https://github.com/mlrcbsousa/c-stdlib)), pinned in libft.lock
web/                browser version (TypeScript + WebGL2)
docs/               documentation pages (.mdx) and images
website/            docs site (Fumadocs, manuel.software design system)
scripts/            test and screenshot scripts
```

`libft/` is a vendored copy of [c-stdlib](https://github.com/mlrcbsousa/c-stdlib) 2.0.1, pinned in `libft.lock` and checked in CI. Update it with `make libft-sync V=x.y.z`, never by hand. The top-level Makefile builds it, so build from the repo root.

## Technical details

Each pixel is mapped to a point in the complex plane and iterated with `z = z² + c` until `|z| > 2` or 100 iterations pass. The iteration count picks a colour from a smooth polynomial palette, and the points that never escape stay black. Zooming rescales the axis ranges around the point under the cursor, so that point stays put on screen. [docs/architecture.md](docs/architecture.md) has the details.

## Resources

- [Documentation](https://mlrcbsousa.github.io/fractals/)
- [Browser demo](https://mlrcbsousa.github.io/fractals/demo/)
- [Zooming at the mouse coordinates with affine transformations](https://medium.com/@benjamin.botto/zooming-at-the-mouse-coordinates-with-affine-transformations-86e7312fd50b)
- [MiniLibX for Linux](https://github.com/42Paris/minilibx-linux)

## AI usage

An AI assistant helped with the docs, the tests, the browser version and the explanations in this repo.
