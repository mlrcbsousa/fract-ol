/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   errors.c                                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: msousa <mlrcbsousa@gmail.com>              +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/18 18:40:00 by msousa            #+#    #+#             */
/*   Updated: 2026/12/18 18:40:00 by msousa           ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

#include "fractol.h"

void	usage(void)
{
	ft_putendl_fd(NULL, 1);
	ft_putendl_fd("Usage: ./fractol <name> <a> <b>", 1);
	ft_putendl_fd(NULL, 1);
	ft_putendl_fd("   - name   Name of fractal to display", 1);
	ft_putendl_fd("            options: Mandelbrot", 1);
	ft_putendl_fd("                     Julia", 1);
	ft_putendl_fd("                     Burning Ship", 1);
	ft_putendl_fd(NULL, 1);
	ft_putendl_fd("   - a      Only if fractal choice is Julia", 1);
	ft_putendl_fd("            real component of constant C", 1);
	ft_putendl_fd("            double in the form (-)0.0", 1);
	ft_putendl_fd(NULL, 1);
	ft_putendl_fd("   - b      Only if fractal choice is Julia", 1);
	ft_putendl_fd("            imaginary component of constant C", 1);
	ft_putendl_fd("            double in the form (-)0.0", 1);
	ft_putendl_fd(NULL, 1);
	exit(1);
}

void	fail(char *msg)
{
	ft_putendl_fd(msg, 2);
	exit(1);
}
