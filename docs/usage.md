# Usage

```text
./fractol <name> [a b]
```

| Argument | Meaning |
| --- | --- |
| `name` | `Mandelbrot`, `Julia` or `Burning Ship`. Case matters. |
| `a`, `b` | Julia only: the constant `c = a + bi`, written as decimals like `-0.8` or `0.156`. Both are required. |

Anything else prints the usage text and exits with status `1`.

```bash
./fractol Mandelbrot
./fractol "Burning Ship"
./fractol Julia -0.8 0.156
make run FRACTAL=Julia ARGS="0.285 0.01"
```

## Controls

| Input | Action |
| --- | --- |
| ++scroll-up++ / ++scroll-down++ | Zoom in by 1.2x, or out by 1.25x, keeping the point under the cursor fixed |
| ++arrow-left++ ++arrow-right++ ++arrow-up++ ++arrow-down++ | Move the view by 5% of its size |
| ++c++ | Rotate the palette's red, green and blue channels |
| ++esc++ or the close button | Quit |

## Julia constants worth trying

| `a` | `b` | Look |
| --- | --- | --- |
| `-0.8` | `0.156` | Spiral "dragon" (the screenshot) |
| `0.285` | `0.01` | Seahorse-like curls |
| `-0.4` | `0.6` | Rabbit |
| `-0.70176` | `-0.3842` | Dense dendrite |
| `0.355` | `0.355` | Lacy loops |

Every `c` inside the Mandelbrot set gives a connected Julia set, and every `c` outside gives dust. The [browser demo](web.md) has a mode where `c` follows the mouse, so you can see this happen live.

## Limits

- The window is fixed at 1000 x 1000 and redraws on the CPU, so each zoom step takes a moment at high iteration counts.
- Iterations are fixed at 100, so very deep zooms lose detail. Doubles run out of precision at about 10^13x zoom.
