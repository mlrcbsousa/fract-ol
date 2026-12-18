// Per-repo settings. Everything else in website/ is the shared template from
// 42-pipeline (templates/docs-fumadocs); keep repo-specific values here.
export const site = {
  name: "fract-ol",
  repo: "mlrcbsousa/fract-ol",
  branch: "main",
  // label shown as ~/<path> in the header, lowercase like the design system
  path: "fract-ol",
  description: "An interactive fractal explorer written in C with MiniLibX: Mandelbrot, Julia and Burning Ship.",
  // GitHub Pages project path; overridden by DOCS_BASE_PATH (empty for a custom domain)
  basePath: process.env.DOCS_BASE_PATH ?? "/fract-ol",
  // the browser demo lives at <basePath>/demo/ (web/dist copied in by scripts/sync.mjs)
  demo: true,
  portfolio: "https://manuel.software/projects/fract-ol",
  // public URL of the site (for absolute link-preview URLs); no trailing slash
  url: process.env.SITE_URL ?? "https://mlrcbsousa.github.io/fract-ol",
  // 1200×630 link-preview card, rendered by web/scripts/og.mjs into docs/assets/
  ogImage: "assets/og.jpg",
  ogAlt: "fract-ol: fractals zoomed at the cursor",
};
