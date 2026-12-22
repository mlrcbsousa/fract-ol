#include "ft_range.h"

double	range_size(t_range range)
{
	return (range.max - range.min);
}

double	range_map(double n, t_range from, t_range to)
{
	return (to.min + (n / range_size(from) * range_size(to)));
}

t_range	range_move(t_range range, double n)
{
	range.max = range.max + n;
	range.min = range.min + n;
	return (range);
}

t_range	range_resize(t_range range, double ratio)
{
	range.max = range.max * ratio;
	range.min = range.min * ratio;
	return (range);
}
