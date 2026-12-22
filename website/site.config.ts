// Per-repo settings. Everything else in website/ is the shared template from
// the pipeline repo (templates/docs-fumadocs); keep repo-specific values here.
export const site = {
  name: "Fractals",
  repo: "mlrcbsousa/fractals",
  branch: "main",
  // label shown as ~/<path> in the header, lowercase like the design system
  path: "fractals",
  description: "An interactive fractal explorer written in C with MiniLibX: Mandelbrot, Julia and Burning Ship.",
  // GitHub Pages project path; overridden by DOCS_BASE_PATH (empty for a custom domain)
  basePath: process.env.DOCS_BASE_PATH ?? "/fractals",
  // the browser demo lives at <basePath>/demo/ (web/dist copied in by scripts/sync.mjs)
  demo: true,
  portfolio: "https://manuel.software/projects/fractals",
  // public URL of the site (for absolute link-preview URLs); no trailing slash
  url: process.env.SITE_URL ?? "https://mlrcbsousa.github.io/fractals",
  // 1200×630 link-preview card, rendered by web/scripts/og.mjs into docs/assets/
  ogImage: "assets/og.jpg",
  ogAlt: "Fractals zoomed at the cursor",
};
