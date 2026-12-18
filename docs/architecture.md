# Architecture

fract-ol is about 300 lines of C in five files. Everything runs on one thread, inside MiniLibX's event loop.

```mermaid
flowchart LR
    A[main<br/>fractol.c] -->|parse args, pick formula| B[t_app state]
    A --> C[mlx_init / window / image]
    C --> D[set_hooks]
    D --> E[mlx_loop]
    E -->|key, scroll, close| F[hooks.c]
    F -->|update axis ranges| B
    F --> G[draw<br/>draw.c]
    G -->|for each pixel| H[formula<br/>formulas.c]
    H -->|iterations| G
    G -->|mlx_put_image_to_window| C
```

## State

All state lives in one `t_app` struct (`includes/fractol.h`), which every hook receives:

- `axis_x`, `axis_y` (`t_range`): the part of the complex plane on screen. It starts at `[-2, 2]` on both axes.
- `window_x`, `window_y`: the screen in pixels, `[0, 1000]`.
- `fractal`: a name and a function pointer, `int (*)(int i, int j, t_app *)`, picked from a table in `fractol.c`.
- `c`: the Julia constant, `shift`: the palette rotation, and the MiniLibX handles.

Using a function pointer keeps `draw` the same for all three fractals. Adding a fractal means writing one formula and adding one table entry.

## From pixel to colour

`draw` walks every pixel `(i, j)`, asks the formula how many iterations that point takes to escape, and writes a colour into the image buffer. Then it puts the whole image to the window at once, which is much faster than drawing pixel by pixel.

**Mapping.** `range_map(n, from, to)` maps a pixel coordinate into the current axis range: `to.min + n / size(from) * size(to)`.

**Escape time.** All three formulas iterate `z = z² + c` until `|z|² > 4` or until `MAX_ITERATIONS` (100):

- Mandelbrot: `z` starts at 0, and `c` is the pixel.
- Julia: `z` starts at the pixel, and `c` is the constant from the command line. The y axis is flipped (`HEIGHT - j`) so the set appears the right way up.
- Burning Ship: like Mandelbrot, but the imaginary part uses `|x·y|`. That folds the plane, and the screen's downward y axis makes the "ship" sail upright.

**Colour.** `ratio = sqrt(iterations / MAX)`, and each channel is a Bernstein-style polynomial `n · (1 - r)^p · r^(4 - p) · 255` with a different power and weight. That gives smooth gradients from dark blue through pink to yellow-green. Points that never escape are black. `C` rotates which polynomial feeds which channel.

## Zooming at the cursor

The point under the mouse should stay under the mouse while everything else scales around it. `hooks.c` does this in three steps, an affine transform around the cursor:

1. Map the cursor to plane coordinates `(x, y)`.
2. Translate the axes by `-(x, y)`, scale both ranges by the zoom ratio, and translate back by `+(x, y)`.
3. Redraw.

Arrow keys move both ends of a range by 5% of its size, so panning feels the same at any zoom level.

## Platforms

Key codes differ between X11 and macOS, so `linux/keys.h` and `mac/keys.h` define the same names and the Makefile picks the include path by `uname`. On Linux the Makefile also fetches MiniLibX at a pinned commit and builds it as GNU C17. GCC 15's C23 default would otherwise reject MiniLibX's `int (*)()` hook type.
