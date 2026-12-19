// fract-ol in the browser: a TypeScript + WebGL2 port of mlrcbsousa/fract-ol.
// Same three fractals, same palette formula and the same keys as the C
// version, plus: a palette picker with colour cycling, drag to pan, pinch to
// zoom, a live Julia constant you can drag on a phone, sharp 4K snapshots,
// video recording and sharing (vendored canvas-capture-share), and an
// auto-zoom "dive" for recordings, and a "3D terrain" mode loaded on demand.
// Mobile first: every key has a button.

import { createCaptureShare } from "./vendor/canvas-capture-share/index";
import { loadScript } from "./vendor/scene-kit/load";
import type { Terrain, TerrainParams } from "./mode3d";

type FractalId = 0 | 1 | 2; // Mandelbrot, Julia, Burning Ship

interface View {
  cx: number;       // centre, real axis
  cy: number;       // centre, imaginary axis
  scale: number;    // half-height of the view in complex units
}

interface State {
  fractal: FractalId;
  view: View;
  julia: [number, number];
  palette: number;    // index into PALETTES (the "c" key cycles them)
  cycle: boolean;     // animate the palette offset (the "a" key)
  offset: number;     // palette offset, 0..1
  density: number;    // colour bands per escape range
  maxIter: number;
  smooth: boolean;
  followMouse: boolean; // Julia constant tracks the pointer
  dive: boolean;        // keep zooming into the centre (for recordings)
  terrain: boolean;     // show the 3D terrain mode
}

const NAMES = ["Mandelbrot", "Julia", "Burning Ship"] as const;

// Palettes 0-2 are the C version's colour function with its three channel
// rotations ("c" in the original). The rest are cosine palettes
// (a + b·cos(2π(c·t + d))), which cycle smoothly and never band.
interface Palette { name: string; a?: number[]; b?: number[]; c?: number[]; d?: number[]; rot?: 0 | 1 | 2 }
export const PALETTES: Palette[] = [
  { name: "Classic", rot: 0 },
  { name: "Classic II", rot: 1 },
  { name: "Classic III", rot: 2 },
  { name: "Fire", a: [0.5, 0.2, 0.05], b: [0.5, 0.35, 0.1], c: [1, 1, 1], d: [0.0, 0.15, 0.2] },
  { name: "Ocean", a: [0.1, 0.35, 0.55], b: [0.1, 0.3, 0.45], c: [1, 1, 1], d: [0.45, 0.5, 0.55] },
  { name: "Neon", a: [0.5, 0.5, 0.5], b: [0.5, 0.5, 0.5], c: [1, 1, 1], d: [0.0, 0.33, 0.67] },
  { name: "Aurora", a: [0.5, 0.5, 0.5], b: [0.5, 0.5, 0.5], c: [1, 1, 0.5], d: [0.8, 0.9, 0.3] },
  { name: "Mono", a: [0.5, 0.5, 0.5], b: [0.5, 0.5, 0.5], c: [1, 1, 1], d: [0, 0, 0] },
];
const HOME: View = { cx: 0, cy: 0, scale: 2 };

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

// Fragment shader: one pixel = one orbit. Mirrors srcs/formulas.c and the
// colour function in srcs/draw.c (n * (1-r)^p * r^(4-p) * 255, r = sqrt(i/max)).
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec2 uCenter; uniform float uScale;
uniform int uFractal; uniform vec2 uC; uniform int uMax; uniform int uShift;
uniform bool uSmooth; uniform bool uCosine; uniform vec3 uA; uniform vec3 uB; uniform vec3 uCc; uniform vec3 uD;
uniform float uOffset; uniform float uDensity;
out vec4 color;

float gen(float r, float p, float n) { return n * pow(1.0 - r, p) * pow(r, 4.0 - p); }

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * uRes.y);
  vec2 pt = uCenter + uv * uScale;
  // The C version walks rows top-down for Mandelbrot and Burning Ship, which
  // flips the imaginary axis; that is why the ship sails upright. Keep it.
  if (uFractal != 1) pt.y = -pt.y;
  vec2 z = uFractal == 1 ? pt : vec2(0.0);
  vec2 c = uFractal == 1 ? uC : pt;
  int i = 0;
  for (; i < 5000; i++) {
    if (i >= uMax || dot(z, z) > 4.0) break;
    if (uFractal == 2) z = vec2(z.x*z.x - z.y*z.y, 2.0*abs(z.x*z.y)) + c;
    else               z = vec2(z.x*z.x - z.y*z.y, 2.0*z.x*z.y) + c;
  }
  if (i >= uMax) { color = vec4(0, 0, 0, 1); return; }
  float it = float(i);
  if (uSmooth) {
    // Run a few more steps so the escape radius is large, then remove banding.
    for (int k = 0; k < 4; k++) z = uFractal == 2
      ? vec2(z.x*z.x - z.y*z.y, 2.0*abs(z.x*z.y)) + c
      : vec2(z.x*z.x - z.y*z.y, 2.0*z.x*z.y) + c;
    it = max(0.0, it + 4.0 - log2(log2(length(z))));
  }
  if (uCosine) {
    float t = uDensity * sqrt(it / float(uMax)) + uOffset;
    color = vec4(clamp(uA + uB * cos(6.2831853 * (uCc * t + uD)), 0.0, 1.0), 1.0);
    return;
  }
  float r = sqrt(clamp(fract(it / float(uMax) + uOffset), 0.0, 1.0));
  vec3 ch = vec3(gen(r, 2.0, 15.0), gen(r, 1.0, 9.0), gen(r, 3.0, 8.5));
  vec3 rgb = uShift == 0 ? ch : uShift == 1 ? ch.brg : ch.gbr;
  color = vec4(clamp(rgb, 0.0, 1.0), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  return s;
}

function program(gl: WebGL2RenderingContext): WebGLProgram {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
  return p;
}

function readHash(s: State): void {
  const q = new URLSearchParams(location.hash.slice(1));
  const f = NAMES.findIndex((n) => n.toLowerCase().replace(" ", "-") === q.get("f"));
  if (f >= 0) s.fractal = f as FractalId;
  const num = (k: string, d: number) => (q.has(k) && isFinite(+q.get(k)!) ? +q.get(k)! : d);
  s.view = { cx: num("x", HOME.cx), cy: num("y", HOME.cy), scale: num("s", HOME.scale) };
  s.julia = [num("a", s.julia[0]), num("b", s.julia[1])];
  s.maxIter = Math.round(num("i", s.maxIter));
  const p = PALETTES.findIndex((x) => slugOf(x.name) === q.get("p"));
  if (p >= 0) s.palette = p;
  s.terrain = q.get("m") === "3d";
}

const slugOf = (n: string) => n.toLowerCase().replace(/ /g, "-");

function writeHash(s: State): void {
  const q = new URLSearchParams({
    f: NAMES[s.fractal].toLowerCase().replace(" ", "-"),
    x: s.view.cx.toPrecision(10), y: s.view.cy.toPrecision(10), s: s.view.scale.toPrecision(6),
    i: String(s.maxIter),
  });
  if (s.palette) q.set("p", slugOf(PALETTES[s.palette].name));
  if (s.fractal === 1) { q.set("a", s.julia[0].toFixed(4)); q.set("b", s.julia[1].toFixed(4)); }
  if (s.terrain) q.set("m", "3d");
  try { history.replaceState(null, "", "#" + q.toString()); } catch { /* sandboxed frame */ }
}

export function start(canvas: HTMLCanvasElement, hud: HTMLElement): void {
  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true });
  if (!gl) { hud.textContent = "WebGL2 is not available in this browser."; return; }
  const prog = program(gl);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = { res: u("uRes"), center: u("uCenter"), scale: u("uScale"), fractal: u("uFractal"),
    c: u("uC"), max: u("uMax"), shift: u("uShift"), smooth: u("uSmooth"),
    cosine: u("uCosine"), A: u("uA"), B: u("uB"), C: u("uCc"), D: u("uD"), offset: u("uOffset"), density: u("uDensity") };

  const s: State = { fractal: 0, view: { ...HOME }, julia: [-0.8, 0.156], palette: 0, cycle: false, offset: 0,
    density: 3, maxIter: 200, smooth: true, followMouse: false, dive: false, terrain: false };
  readHash(s);

  // "r" puts everything back as it was on load: view, colours, iterations,
  // Julia constant, mouse-follow and dive.
  const reset = () => {
    target = { ...HOME };
    s.view = { ...HOME };
    s.palette = 0; s.cycle = false; s.offset = 0; s.density = 3; s.maxIter = 200; s.julia = [-0.8, 0.156];
    s.followMouse = false; s.dive = false;
    dirty = true;
  };

  // Smooth zoom: the wheel sets a target, each frame eases toward it.
  let target: View = { ...s.view };
  let dirty = true;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

  const toComplex = (px: number, py: number, v: View = s.view): [number, number] => {
    const r = canvas.getBoundingClientRect();
    const x = ((px - r.left) - r.width / 2) / (r.height / 2);
    const y = -((py - r.top) - r.height / 2) / (r.height / 2);
    return [v.cx + x * v.scale, v.cy + y * v.scale];
  };

  const zoomAt = (px: number, py: number, factor: number) => {
    const [mx, my] = toComplex(px, py, target);
    const scale = Math.min(4, Math.max(1e-6, target.scale * factor));
    const k = scale / target.scale;
    target = { cx: mx + (target.cx - mx) * k, cy: my + (target.cy - my) * k, scale };
    dirty = true;
  };

  const resize = () => {
    canvas.width = Math.round(canvas.clientWidth * dpr());
    canvas.height = Math.round(canvas.clientHeight * dpr());
    dirty = true;
  };
  new ResizeObserver(resize).observe(canvas);

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0015)));
  }, { passive: false });

  // Drag to pan, pinch to zoom (pointer events cover mouse, pen and touch).
  const pointers = new Map<number, { x: number; y: number }>();
  canvas.addEventListener("pointerdown", (e) => { canvas.focus({ preventScroll: true }); canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  const lift = (e: PointerEvent) => pointers.delete(e.pointerId);
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener("pointermove", (e) => {
    if (s.fractal === 1 && s.followMouse && pointers.size === 0) {
      s.julia = toComplex(e.clientX, e.clientY, HOME);
      dirty = true;
    }
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const h = canvas.getBoundingClientRect().height / 2;
    if (pointers.size === 1 && s.fractal === 1 && s.followMouse) {
      // On a phone there is no hover: with "Follow" on, one finger moves the
      // Julia constant instead of panning (two fingers still pinch).
      s.julia = toComplex(e.clientX, e.clientY, HOME);
    } else if (pointers.size === 1) {
      target.cx -= ((e.clientX - prev.x) / h) * target.scale;
      target.cy += ((e.clientY - prev.y) / h) * target.scale;
      s.view = { ...target }; // panning follows the finger exactly
    } else if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y);
      const d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (d0 > 0 && d1 > 0) zoomAt((e.clientX + other.x) / 2, (e.clientY + other.y) / 2, d0 / d1);
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dirty = true;
  });

  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; // leave browser shortcuts alone
    const step = 0.05 * 2 * target.scale; // 5% of the view, like the C version
    const r = canvas.getBoundingClientRect();
    switch (e.key) {
      case "ArrowLeft": target.cx -= step; break;
      case "ArrowRight": target.cx += step; break;
      case "ArrowUp": target.cy += step; break;
      case "ArrowDown": target.cy -= step; break;
      case "c": case "C": nextPalette(); break;
      case "a": case "A": s.cycle = !s.cycle; break;
      case "{": s.density = Math.max(0.5, s.density / 1.25); break;
      case "}": s.density = Math.min(40, s.density * 1.25); break;
      case "+": case "=": zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / 1.2); break;
      case "-": zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.2); break;
      case "1": case "2": case "3": s.fractal = (+e.key - 1) as FractalId; target = { ...HOME }; s.view = { ...HOME }; s.dive = false; break;
      case "j": case "J": toggleFollow(); break;
      case "s": case "S": s.smooth = !s.smooth; break;
      case "[": s.maxIter = Math.max(20, Math.round(s.maxIter / 1.25)); break;
      case "]": s.maxIter = Math.min(5000, Math.round(s.maxIter * 1.25)); break;
      case "Escape": reset(); break;
      case "r": case "R": reset(); break;
      case "p": case "P": snap(); break;
      case "v": case "V": rec(); break;
      case "d": case "D": toggleDive(); break;
      case "t": case "T": void setTerrain(!terrain); break;
      default: return;
    }
    e.preventDefault();
    dirty = true;
  });

  hud.querySelectorAll<HTMLButtonElement>("[data-f]").forEach((b) =>
    b.addEventListener("click", () => {
      s.fractal = +b.dataset.f! as FractalId; target = { ...HOME }; s.view = { ...HOME }; s.dive = false; dirty = true;
    }));

  const slug = () => NAMES[s.fractal].toLowerCase().replace(" ", "-");
  const recBtn = hud.querySelector<HTMLButtonElement>("[data-rec]")!;
  const shareInfo = () => {
    writeHash(s);
    return { title: "Fractal explorer", text: `${NAMES[s.fractal]} at ${zoomText()} zoom`, url: location.href };
  };

  const capture = createCaptureShare({
    canvas,
    render: () => { dirty = true; draw(); },
    name: () => `fractal-${slug()}`,
    share: shareInfo,
    onRecordingChange: (on) => {
      recBtn.setAttribute("aria-pressed", String(on));
      recBtn.textContent = on ? "Stop" : "Record";
      dirty = true;
    },
  });
  // 3D terrain: dist/mode3d.js is loaded the first time, so the 2D page stays small.
  const view3d = document.querySelector<HTMLElement>("#view3d")!;
  const btn3d = hud.querySelector<HTMLButtonElement>("[data-3d]")!;
  let terrain: Terrain | null = null;
  let capture3d: ReturnType<typeof createCaptureShare> | null = null;
  let loading = false;
  const terrainParams = (): TerrainParams => ({
    fractal: s.fractal, cx: s.view.cx, cy: s.view.cy, scale: s.view.scale, julia: s.julia,
    maxIter: s.maxIter, pal: PALETTES[s.palette], offset: s.offset, density: s.density,
  });
  const setTerrain = async (on: boolean) => {
    if (on === !!terrain || loading) return;

    if (!on && terrain) {
      if (capture3d?.recording) capture3d.toggleRecording();
      capture3d?.close();
      terrain.dispose();
      terrain = null;
      capture3d = null;
      view3d.hidden = true;
      s.terrain = false;
      dirty = true;
      return;
    }

    loading = true;
    btn3d.setAttribute("aria-busy", "true");

    try {
      await loadScript("mode3d.js");
      view3d.hidden = false;
      const t = window.fractol3d!.mount(view3d, terrainParams());
      terrain = t;
      capture3d = createCaptureShare({
        canvas: t.canvas,
        render: () => t.render(),
        name: () => `fractal-${slug()}-3d`,
        share: shareInfo,
        onRecordingChange: (rec) => {
          recBtn.setAttribute("aria-pressed", String(rec));
          recBtn.textContent = rec ? "Stop" : "Record";
          t.spin(rec);
          dirty = true;
        },
      });
      s.terrain = true;
    } catch (e) {
      view3d.hidden = true;
      s.terrain = false;
      info.title = String(e);
      btn3d.disabled = true;
      btn3d.title = "3D needs WebGL 2";
    } finally {
      loading = false;
      btn3d.removeAttribute("aria-busy");
      dirty = true;
    }
  };
  btn3d.addEventListener("click", () => { void setTerrain(!terrain); });

  const active = () => capture3d ?? capture;
  const snap = () => { void active().snapshot(); };
  const rec = () => { active().toggleRecording(); };
  hud.querySelector("[data-snap]")!.addEventListener("click", snap);
  recBtn.addEventListener("click", rec);
  hud.querySelector("[data-share]")!.addEventListener("click", () => { void active().shareLink(); });

  // On-screen controls for every key, so a phone can do everything a keyboard can.
  const paletteBtn = hud.querySelector<HTMLButtonElement>("[data-palette]")!;
  const followBtn = hud.querySelector<HTMLButtonElement>("[data-follow]")!;
  const nextPalette = () => { s.palette = (s.palette + 1) % PALETTES.length; dirty = true; };
  const toggleFollow = () => { s.followMouse = !s.followMouse; if (s.followMouse && s.fractal !== 1) { s.fractal = 1; target = { ...HOME }; s.view = { ...HOME }; } dirty = true; };
  paletteBtn.addEventListener("click", nextPalette);
  followBtn.addEventListener("click", toggleFollow);
  const press = (key: string) => window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  hud.querySelectorAll<HTMLButtonElement>("[data-key]").forEach((b) => b.addEventListener("click", () => press(b.dataset.key!)));
  // From the start view, dive toward a spot with detail rather than the black
  // middle. View y is flipped for Mandelbrot and Burning Ship, as in the shader.
  const DIVE_SPOTS: [number, number][] = [[-0.743643887, -0.131825904], [0, 0], [-1.7626, 0.0281]];
  const toggleDive = () => {
    s.dive = !s.dive;
    if (s.dive && target.scale >= HOME.scale * 0.5) {
      const [cx, cy] = DIVE_SPOTS[s.fractal];
      target = { ...target, cx, cy };
    }
    dirty = true;
  };
  hud.querySelector("[data-dive]")!.addEventListener("click", toggleDive);

  const info = hud.querySelector<HTMLElement>("[data-info]")!;
  const zoomText = () => { const z = HOME.scale / s.view.scale; return `${z < 1000 ? z.toFixed(1) : z.toExponential(1)}×`; };
  let lastHash = 0;
  let hashPending = false; // a change not yet in the address bar (writes are throttled)
  let now = 0;
  const draw = () => {
    if (!dirty) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform2f(U.center, s.view.cx, s.view.cy);
    gl.uniform1f(U.scale, s.view.scale);
    gl.uniform1i(U.fractal, s.fractal);
    gl.uniform2f(U.c, s.julia[0], s.julia[1]);
    gl.uniform1i(U.max, s.maxIter);
    const pal = PALETTES[s.palette];
    gl.uniform1i(U.shift, pal.rot ?? 0);
    gl.uniform1i(U.cosine, pal.a ? 1 : 0);
    if (pal.a) { gl.uniform3fv(U.A, pal.a); gl.uniform3fv(U.B, pal.b!); gl.uniform3fv(U.C, pal.c!); gl.uniform3fv(U.D, pal.d!); }
    gl.uniform1f(U.offset, s.offset);
    gl.uniform1f(U.density, s.density);
    gl.uniform1i(U.smooth, s.smooth ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    terrain?.update(terrainParams());
    btn3d.setAttribute("aria-pressed", String(!!terrain));
    hud.querySelectorAll<HTMLButtonElement>("[data-f]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.f! === s.fractal)));
    hud.querySelector("[data-dive]")!.setAttribute("aria-pressed", String(s.dive));
    hud.querySelector("[data-key=a]")!.setAttribute("aria-pressed", String(s.cycle));
    followBtn.setAttribute("aria-pressed", String(s.followMouse));
    hud.querySelector("[data-key=s]")!.setAttribute("aria-pressed", String(s.smooth));
    paletteBtn.textContent = PALETTES[s.palette].name;
    info.textContent = `${NAMES[s.fractal]} · zoom ${zoomText()} · ${s.maxIter} iter`
      + (s.fractal === 1 ? ` · c = ${s.julia[0].toFixed(3)} ${s.julia[1] < 0 ? "−" : "+"} ${Math.abs(s.julia[1]).toFixed(3)}i` : "")
      + (s.view.scale < 2e-5 ? " · float precision limit" : "")
      + (terrain ? " · 3D" : "")
      + (active().recording ? " · ● recording" : "");
    hashPending = true;
    dirty = false;
  };
  let prevT = 0;
  const frame = (t: number) => {
    const dt = prevT ? Math.min(0.1, (t - prevT) / 1000) : 0;
    prevT = t;
    now = t;
    if (s.cycle) { s.offset = (s.offset + dt * 0.08) % 1; dirty = true; }
    if (s.dive) {
      if (target.scale > 2e-5) target.scale *= 0.985; else s.dive = false;
      dirty = true;
    }
    // Ease the view toward the target: 20% of the remaining distance a frame.
    const v = s.view;
    const ds = Math.log(target.scale / v.scale);
    if (Math.abs(ds) > 1e-4 || Math.abs(target.cx - v.cx) > v.scale * 1e-4 || Math.abs(target.cy - v.cy) > v.scale * 1e-4) {
      const a = 0.2;
      s.view = { scale: v.scale * Math.exp(ds * a), cx: v.cx + (target.cx - v.cx) * a, cy: v.cy + (target.cy - v.cy) * a };
      dirty = true;
    }
    draw();
    if (hashPending && now - lastHash > 300) { writeHash(s); lastHash = now; hashPending = false; }
    requestAnimationFrame(frame);
  };
  resize();
  requestAnimationFrame(frame);

  if (s.terrain) void setTerrain(true);
}
