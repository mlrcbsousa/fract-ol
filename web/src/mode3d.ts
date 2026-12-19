// "3D terrain" mode: the current view as a landscape. Escape time is the
// height, the set itself is a dark lake, and the colour is the current palette.
// Bundled on its own (dist/mode3d.js) and loaded only when "3D" is pressed.

import * as THREE from "three";
import { createKit, type Kit } from "./vendor/scene-kit/index";

export interface TerrainParams {
  fractal: 0 | 1 | 2;
  cx: number;
  cy: number;
  scale: number;
  julia: [number, number];
  maxIter: number;
  pal: { rot?: number; a?: number[]; b?: number[]; c?: number[]; d?: number[] };
  offset: number;
  density: number;
}

export interface Terrain {
  readonly canvas: HTMLCanvasElement;
  update(p: TerrainParams): void;
  render(): void;
  /** Slow orbit, for recordings. */
  spin(on: boolean): void;
  dispose(): void;
}

const SIZE = 4;
const HEIGHT = 0.42;
const MAX_ITER = 400; // per vertex and per sample: plenty for a heightfield

// Escape time per vertex, mirrored from the 2D shader (same y flip for
// Mandelbrot and Burning Ship). Five samples smooth the chaotic rim.
const VERT = /* glsl */ `
uniform vec2 uCenter; uniform float uScale; uniform int uFractal; uniform vec2 uC; uniform int uMax;
uniform float uStep;
varying float vIt;
varying float vInside;
varying vec3 vWorld;

float escape(vec2 pt) {
  if (uFractal != 1) pt.y = -pt.y;
  vec2 z = uFractal == 1 ? pt : vec2(0.0);
  vec2 c = uFractal == 1 ? uC : pt;
  int i = 0;
  for (; i < ${MAX_ITER}; i++) {
    if (i >= uMax || dot(z, z) > 256.0) break;
    if (uFractal == 2) z = vec2(z.x*z.x - z.y*z.y, 2.0*abs(z.x*z.y)) + c;
    else               z = vec2(z.x*z.x - z.y*z.y, 2.0*z.x*z.y) + c;
  }
  if (i >= uMax) return -1.0;
  return max(0.0, float(i) + 1.0 - log2(log2(length(z))));
}

float height(float it) {
  return it < 0.0 ? 1.0 : sqrt(it / float(uMax));
}

void main() {
  vec2 pt = uCenter + vec2(uv.x * 2.0 - 1.0, uv.y * 2.0 - 1.0) * uScale;
  float it = escape(pt);
  float d = uStep * uScale;
  float h = height(it) + height(escape(pt + vec2(d, 0.0))) + height(escape(pt - vec2(d, 0.0)))
          + height(escape(pt + vec2(0.0, d))) + height(escape(pt - vec2(0.0, d)));
  vInside = it < 0.0 ? 1.0 : 0.0;
  vIt = it;
  vec3 p = position;
  p.z = vInside > 0.5 ? 0.0 : pow(h / 5.0, 2.2) * ${HEIGHT};
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAG = /* glsl */ `
uniform int uMax; uniform int uShift; uniform bool uCosine;
uniform vec3 uA; uniform vec3 uB; uniform vec3 uCc; uniform vec3 uD;
uniform float uOffset; uniform float uDensity;
uniform vec3 uLight; uniform vec3 uFog; uniform vec2 uFogRange;
varying float vIt;
varying float vInside;
varying vec3 vWorld;

float gen(float r, float p, float n) { return n * pow(1.0 - r, p) * pow(r, 4.0 - p); }

vec3 palette(float it) {
  if (uCosine) {
    float t = uDensity * sqrt(it / float(uMax)) + uOffset;
    return clamp(uA + uB * cos(6.2831853 * (uCc * t + uD)), 0.0, 1.0);
  }
  float r = sqrt(clamp(fract(it / float(uMax) + uOffset), 0.0, 1.0));
  vec3 ch = vec3(gen(r, 2.0, 15.0), gen(r, 1.0, 9.0), gen(r, 3.0, 8.5));
  return clamp(uShift == 0 ? ch : uShift == 1 ? ch.brg : ch.gbr, 0.0, 1.0);
}

void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (n.y < 0.0) n = -n;
  vec3 base = vInside > 0.5 ? vec3(0.02, 0.03, 0.08) : palette(vIt);
  float diffuse = max(dot(n, normalize(uLight)), 0.0);
  vec3 col = base * (0.35 + 0.85 * diffuse);
  if (vInside > 0.5) {
    vec3 v = normalize(cameraPosition - vWorld);
    col += vec3(0.25, 0.3, 0.55) * pow(1.0 - max(v.y, 0.0), 3.0);
  }
  float f = smoothstep(uFogRange.x, uFogRange.y, distance(cameraPosition, vWorld));
  gl_FragColor = vec4(mix(col, uFog, f), 1.0);
}`;

export function mount(host: HTMLElement, first: TerrainParams): Terrain {
  const BG = 0x05060a;
  const kit: Kit = createKit({
    host, fov: 42, background: BG,
    orbit: { target: new THREE.Vector3(0, 0.12, 0), minDistance: 1, maxDistance: 9 },
  });
  const n = kit.budget.detail;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, n, n);
  const uniforms = {
    uCenter: { value: new THREE.Vector2() }, uScale: { value: 1 }, uFractal: { value: 0 },
    uC: { value: new THREE.Vector2() }, uMax: { value: 200 }, uStep: { value: 1.5 / n },
    uShift: { value: 0 }, uCosine: { value: false },
    uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() },
    uCc: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3() },
    uOffset: { value: 0 }, uDensity: { value: 3 },
    uLight: { value: new THREE.Vector3(-2, 3, 1.5) },
    uFog: { value: new THREE.Color(BG) }, uFogRange: { value: new THREE.Vector2(3.5, 8) },
  };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms }));
  mesh.rotation.x = -Math.PI / 2;
  kit.scene.add(mesh);
  kit.camera.position.set(1.9, 1.6, 2.0);
  kit.controls?.update();

  const v3 = (u: { value: THREE.Vector3 }, a?: number[]) => a && u.value.set(a[0], a[1], a[2]);
  const update = (p: TerrainParams) => {
    uniforms.uCenter.value.set(p.cx, p.cy);
    uniforms.uScale.value = p.scale;
    uniforms.uFractal.value = p.fractal;
    uniforms.uC.value.set(p.julia[0], p.julia[1]);
    uniforms.uMax.value = Math.max(20, Math.min(MAX_ITER, Math.round(p.maxIter)));
    uniforms.uShift.value = p.pal.rot ?? 0;
    uniforms.uCosine.value = !!p.pal.a;
    v3(uniforms.uA, p.pal.a); v3(uniforms.uB, p.pal.b); v3(uniforms.uCc, p.pal.c); v3(uniforms.uD, p.pal.d);
    uniforms.uOffset.value = p.offset;
    uniforms.uDensity.value = p.density;
    kit.invalidate();
  };
  update(first);

  let spinning = false;

  return {
    canvas: kit.canvas,
    update,
    // Capture sets the canvas size directly (4K snapshots): follow it.
    render() {
      const c = kit.canvas, pr = kit.renderer.getPixelRatio();
      kit.renderer.setViewport(0, 0, c.width / pr, c.height / pr);
      kit.camera.aspect = c.width / c.height;
      kit.camera.updateProjectionMatrix();
      kit.render();
    },
    spin(on) {
      spinning = on;

      if (!on) return;
      kit.animate((dt) => {
        if (!spinning) return false;
        const c = kit.camera.position, t = kit.controls!.target;
        const a = dt * 0.25, x = c.x - t.x, z = c.z - t.z;
        c.x = t.x + x * Math.cos(a) - z * Math.sin(a);
        c.z = t.z + x * Math.sin(a) + z * Math.cos(a);
        kit.camera.lookAt(t);

        return true;
      });
    },
    dispose: () => kit.dispose(),
  };
}

declare global {
  interface Window { fractol3d?: { mount: typeof mount } }
}

window.fractol3d = { mount };
