/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   fractol.c                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: msousa <msousa@student.42.fr>              +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2021/10/29 15:00:32 by msousa            #+#    #+#             */
/*   Updated: 2021/11/19 10:49:08 by msousa           ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

#include "fractol.h"

static t_bool	set_fractal(char *argv, t_app *self)
{
	static t_fractal	fractals[3] = {
	{"Mandelbrot", mandelbrot},
	{"Julia", julia},
	{"Burning Ship", burning_ship},
	};
	int					i;

	i = 0;
	while (i < (int)(sizeof(fractals) / sizeof(t_fractal)))
	{
		if (ft_streq(argv, fractals[i].name))
		{
			self->fractal = fractals[i];
			return (TRUE);
		}
		i++;
	}
	return (FALSE);
}

static t_bool	invalid(int argc, char *argv[], t_app *self)
{
	if (argc < 2 || !set_fractal(argv[1], self))
		return (TRUE);
	if (ft_streq(argv[1], "Julia")
		&& (argc < 4 || (argv[2] && !ft_isfloat(argv[2]))
			|| (argv[3] && !ft_isfloat(argv[3]))))
		return (TRUE);
	return (FALSE);
}

static void	set_image(t_app *self)
{
	t_image	*img;

	img = (t_image *)malloc(sizeof(t_image));
	if (!img)
		fail("Error: failed to allocate image memory");
	img->img = mlx_new_image(self->mlx, WIDTH, HEIGHT);
	img->addr = mlx_get_data_addr(img->img,
			&(img->bits_per_pixel),
			&(img->line_length),
			&(img->endian));
	self->img = img;
}

int	main(int argc, char *argv[])
{
	t_app	self;

	if (invalid(argc, argv, &self))
		usage();
	self.axis_x = (t_range){-2.0 * RATIO, 2.0 * RATIO};
	self.axis_y = (t_range){-2.0, 2.0};
	self.window_x = (t_range){0.0, WIDTH};
	self.window_y = (t_range){0.0, HEIGHT};
	self.shift = 0;
	if (ft_streq(argv[1], "Julia"))
		self.c = (t_point){ft_atof(argv[2]), ft_atof(argv[3])};
	self.mlx = mlx_init();
	if (!self.mlx)
		fail("Error: cannot open display (is DISPLAY set?)");
	self.mlx_window = mlx_new_window(self.mlx, WIDTH, HEIGHT, argv[1]);
	if (!self.mlx_window)
		fail("Error: cannot create window");
	set_image(&self);
	set_hooks(&self);
	draw(&self);
	mlx_loop(self.mlx);
	return (0);
}
