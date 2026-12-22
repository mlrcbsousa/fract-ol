#ifndef FT_MLX_H
# define FT_MLX_H

# include <mlx.h>
# include "keys.h"

# define BUTTON_PRESS 4
# define DESTROY_NOTIFY 17

# define SCROLL_UP 4
# define SCROLL_DOWN 5

struct s_image
{
	void	*img;
	char	*addr;
	int		bits_per_pixel;
	int		line_length;
	int		endian;
};

typedef struct s_image	t_image;

#endif
