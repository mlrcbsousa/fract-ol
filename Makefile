# **************************************************************************** #
#                                                                              #
#                                                         :::      ::::::::    #
#    Makefile                                           :+:      :+:    :+:    #
#                                                     +:+ +:+         +:+      #
#    By: msousa <msousa@student.42.fr>              +#+  +:+       +#+         #
#                                                 +#+#+#+#+#+   +#+            #
#    Created: 2021/10/29 15:00:20 by msousa            #+#    #+#              #
#    Updated: 2021/11/19 10:48:00 by msousa           ###   ########.fr        #
#                                                                              #
# **************************************************************************** #

CFLAGS	= -O3 -Wall -Wextra -Werror
LINKS		= -lmlx -lm -Llibft -lft
CC			= gcc
RM			= rm -f
INC			= -Iincludes -Ilibft/include
UNAME 	:= ${shell uname}
OBJ			= ${SRC:.c=.o}
SRC			= fractol.c srcs/range.c srcs/draw.c srcs/hooks.c srcs/formulas.c \
					srcs/errors.c

NAME		= fractol

# Defaults for `make run`, e.g. make run FRACTAL=Julia ARGS="-0.8 0.156"
FRACTAL	?= Mandelbrot
ARGS		?=

# MiniLibX for Linux is fetched on the first build, at a pinned commit, so a
# fresh clone builds with a single `make`. Point MLX_DIR at a prebuilt copy to
# skip the fetch, e.g. `make MLX_DIR=/opt/minilibx-linux` inside the
# ghcr.io/mlrcbsousa/minilibx image (that is what `make docker` does).
MLX_DIR	?= mlx
MLX_REPO	= https://github.com/42Paris/minilibx-linux.git
MLX_REF	= f07d00f07c5c652223f505b526f84dab73cf2598
IMAGE		= ghcr.io/mlrcbsousa/minilibx:latest

ifeq (${UNAME}, Linux)
MLX_LIB	= ${MLX_DIR}/libmlx.a
LINKS 	+= -L${MLX_DIR} -lbsd -lXext -lX11
INC 		+= -Ilinux -I${MLX_DIR}
# GCC 15 defaults to C23, where MiniLibX's `int (*)()` hook type means "no
# arguments", and GCC 14+ rejects hooks that take t_app * instead of void *.
# Build as GNU C17 and keep that one check a warning.
CFLAGS	+= -std=gnu17 -Wno-incompatible-pointer-types
endif

ifeq (${UNAME}, Darwin)
LINKS 	+= -framework OpenGL -framework AppKit
INC 		+= -Imac
endif

${NAME}:	${OBJ}
					${MAKE} -C libft
					${CC} ${CFLAGS} ${OBJ} ${LINKS} -o $@

%.o:%.c | ${MLX_LIB}
					${CC} ${CFLAGS} ${INC} -c $< -o $@

${MLX_DIR}:
					git clone --quiet ${MLX_REPO} ${MLX_DIR}
					git -C ${MLX_DIR} checkout --quiet ${MLX_REF}

${MLX_DIR}/libmlx.a: | ${MLX_DIR}
					${MAKE} -C ${MLX_DIR} CFLAGS="-O3 -I. -std=gnu17" > /dev/null 2>&1 \
						|| ${MAKE} -C ${MLX_DIR} > /dev/null

all:			${NAME}

libft-sync:
					sh libft/sync.sh ${V}

help:
					@echo "make                 build ./${NAME} (fetches MiniLibX on Linux)"
					@echo "make run             open FRACTAL (default ${FRACTAL}); ARGS for Julia"
					@echo "make test            argument checks + headless render of each fractal"
					@echo "make screenshots     render docs/assets images (needs mlx-shot)"
					@echo "make docker          build and test inside ${IMAGE}"
					@echo "make docker-shots    render the screenshots inside ${IMAGE}"
					@echo "make web             build the browser version into web/dist/"
					@echo "make e2e             Playwright tests on docs + demo in site/"
					@echo "make docs            build docs site + browser demo into site/"
					@echo "make docs-serve      preview the docs at http://localhost:3000/fract-ol/"
					@echo "make style | valgrind | clean | fclean | re"
					@echo "make libft-sync V=x  vendor libft release x (never edit libft/ by hand)"

run:			${NAME}
					./${NAME} ${FRACTAL} ${ARGS}

style:
					-norminette fractol.c srcs includes linux mac libft/src libft/include

test:			${NAME}
					./scripts/test.sh ./${NAME}

valgrind:	${NAME}
					valgrind --tool=memcheck --leak-check=yes --show-reachable=yes \
					--num-callers=20 --track-fds=yes ./${NAME} ${FRACTAL} ${ARGS}

screenshots:	${NAME}
					./scripts/screenshots.sh ./${NAME} docs/assets

docker:
					docker run --rm -v "$$PWD:/src" ${IMAGE} sh -c \
						'make MLX_DIR=/opt/minilibx-linux && make test MLX_DIR=/opt/minilibx-linux'

docker-shots:
					docker run --rm -v "$$PWD:/src" ${IMAGE} \
						make screenshots MLX_DIR=/opt/minilibx-linux

web:
					cd web && npm ci && npm run build

docs:			web
					cd website && npm ci && npm run build
					rm -rf site && cp -r website/out site

docs-serve:		web
					cd website && npm ci && npm run dev

e2e:			docs
					cd web && npx playwright test

clean:
					${MAKE} clean -C libft
					${RM} ${OBJ}

# Only the locally fetched mlx/ is removed, never a shared MLX_DIR.
fclean:		clean
					${MAKE} fclean -C libft
					${RM} ${NAME}
					${RM} -r mlx site web/dist website/out website/.next

re: 			fclean all

.PHONY : 	all clean fclean re help run style test valgrind screenshots \
					docker docker-shots web docs docs-serve e2e libft-sync
