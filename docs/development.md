# Development

## Build options

| Command | Notes |
| --- | --- |
| `make` | On Linux, clones MiniLibX at commit `f07d00f` into `mlx/` the first time, then builds libft and `fractol`. |
| `make MLX_DIR=/path/to/minilibx-linux` | Uses a prebuilt MiniLibX and skips the clone. |
| `make docker` | Builds and runs the tests in `ghcr.io/mlrcbsousa/minilibx`. Needs only Docker. |
| `make fclean` | Removes objects, the binary, libft, the fetched `mlx/` and `site/`. It never removes a shared `MLX_DIR`. |

The Makefile adds `-std=gnu17 -Wno-incompatible-pointer-types` on Linux. The code dates from 2021: the hooks take `t_app *` where MiniLibX expects `void *`, and GCC 14+ treats that as an error. Changing the hook signatures to `void *` would let that flag go.

## Tests

`make test` runs `scripts/test.sh`:

- **Arguments:** no arguments, an unknown name, a lowercase name and malformed Julia constants must all print the usage and exit non-zero.
- **Rendering:** each fractal must open on an Xvfb virtual display, draw, and keep running. This part is skipped if Xvfb is missing.

## Screenshots

`make docker-shots`, or `make screenshots` inside the image, renders `docs/assets/*.png` and `zoom.gif` with [`mlx-shot`](https://github.com/mlrcbsousa/42-pipeline/tree/main/docker/minilibx). It runs the real binary on Xvfb and sends scroll events and key presses.

## CI

- **CI** (`.github/workflows/ci.yml`) runs in the MiniLibX image. It builds, checks there is no relink, runs norminette and the tests, and uploads freshly rendered screenshots.
- **Pages** (`.github/workflows/pages.yml`) builds this site with MkDocs and the browser demo with Node (`make docs`), then runs the Playwright tests against the built site on every PR. On `main` it deploys both to GitHub Pages, with the demo at `/demo/`, and runs the tests again against the live site. That run also checks that `demo/version.json` is the commit that was just deployed.

## End-to-end tests

```bash
make e2e   # builds site/, serves it on :8000, runs web/e2e/*.spec.ts
cd web && SITE_URL=https://mlrcbsousa.github.io/fract-ol/ npx playwright test   # live site
```

The tests check that every docs page and image loads and that the demo link resolves. In the demo, they check that it draws, that keys switch fractals, zoom and reset, that a shared link restores the view, that a snapshot downloads a PNG, and that the build version matches.

## Norminette

`make style` runs norminette on the C sources, headers and libft. The fract-ol sources pass. `libft/ft_isfloat.c` has one line over 80 columns.

## Installing MiniLibX by hand

You only need this if you don't use the Makefile's fetch or Docker.

=== "Linux"

    ```bash
    sudo apt-get install libxext-dev libxrandr-dev libx11-dev libbsd-dev libssl-dev
    git clone https://github.com/42Paris/minilibx-linux.git
    cd minilibx-linux && make
    sudo mkdir -p /usr/local/man/man1
    sudo cp man/man1/* /usr/local/man/man1/
    sudo cp libmlx.a /usr/local/lib/
    sudo cp mlx.h /usr/local/include/
    man mlx            # should show the MiniLibX manual
    ```

    Then compile with `gcc -Wall -Wextra -Werror main.c -lbsd -lmlx -lXext -lX11`. On a linking command line, libraries go after object files.

=== "macOS"

    Download the MiniLibX **OpenGL** archive from the project page, extract it and run `make`. Then:

    ```bash
    sudo cp libmlx.a /usr/local/lib/
    sudo cp mlx.h /usr/local/include/
    ```

    Compile with `gcc -Wall -Wextra -Werror main.c -lm -lmlx -framework OpenGL -framework AppKit`.
