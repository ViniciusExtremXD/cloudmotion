/* A cena, em WebGL2 puro: peças pintadas, chão que reflete, sombra de verdade e
   nuvens já iluminadas. Não sabe da história: film.ts move tudo. */
import { arch, belt, cloud, cube, ribbon, type Geo } from './shapes';

export type V3 = [number, number, number];
export type Quat = [number, number, number, number];
export type Kind = 'cube' | 'arch' | 'belt' | 'cloud' | 'ribbon';
export interface Item { mesh: Kind; c: V3; s: V3; q: Quat; col: V3; /** luz própria */ emit?: number; /** 0 fosco … 1 laqueado */ gloss?: number; /** 0 … 1: some no fundo */ fade?: number; /** quanto já se desenhou */ cut?: number }
export interface Puff { c: V3; s: number; tile: number; a: number; flip?: number }
/** cores do fundo em sRGB; luzes em linear */
export interface Mood {
  top: V3; mid: V3; low: V3; hor: number; glow: V3; day: number;
  key: V3; keyCol: V3; up: V3; down: V3; shade: number; mirror: number; pool: V3; haze: [number, number]; puffLit: V3; puffDark: V3;
}
export interface Frame {
  w: number; h: number; t: number; eye: V3; to: V3; focal: number; cx: number; cy: number; mood: Mood; glowAt: V3;
  /** centro e raio do que faz sombra */ sun: { c: V3; r: number };
  items: Item[]; puffs: Puff[]; floor: boolean; veil: number; veilCol: V3; spin: number;
  /** só para os quadros pequenos: pixels por unidade e o grão (0 tira) */ dpr?: number; grain?: number;
}

const COMMON = `
precision highp float;
uniform vec2 uView; uniform float uDpr; uniform vec3 uTop, uMid, uLow, uGlow, uGlowAt; uniform float uHor, uGrain;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 px(){ return vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr; }
vec3 back(vec2 p){
  float y = p.y / uView.y;
  vec3 c = y < uHor ? mix(uTop, uMid, smoothstep(0.0, 1.0, y / uHor)) : mix(uMid, uLow, smoothstep(0.0, 1.0, (y - uHor) / (1.0 - uHor)));
  vec2 g = (p - uGlowAt.xy) / uGlowAt.z; return c + uGlow * exp(-dot(g, g) * 1.6);
}`;
const VS_FULL = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 1.0, 1.0); }`;
const FS_BACK = `#version 300 es
${COMMON}
out vec4 o; void main(){ o = vec4(back(px()) + (hash(gl_FragCoord.xy) - 0.5) * 0.012 * uGrain, 1.0); }`;

const CAM = `
uniform vec2 uCenter; uniform float uFocal; uniform vec3 uEye, uRx, uUy, uFz;
vec4 cam(vec3 p){
  vec3 d = p - uEye; float w = dot(d, uFz);
  return vec4((uFocal * dot(d, uRx) + (uCenter.x - uView.x * 0.5) * w) / (uView.x * 0.5), (uFocal * dot(d, uUy) + (uView.y * 0.5 - uCenter.y) * w) / (uView.y * 0.5), w * 1.002 - 0.3, w);
}`;
const PLACE = `
layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in float k;
layout(location = 3) in vec4 iC; layout(location = 4) in vec4 iS; layout(location = 5) in vec4 iQ; layout(location = 6) in vec4 iK;
vec3 turn(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
const VS = `#version 300 es
precision highp float;
uniform vec2 uView; uniform float uFlip;
${CAM}${PLACE}
centroid out vec3 vW, vN; out vec3 vL; out float vK; flat out vec4 vS, vC;
void main(){
  vL = a; vK = k; vS = vec4(iC.w, iS.w, iK.w, 0.0); vC = vec4(iK.rgb, 1.0);
  vW = iC.xyz + turn(iQ, a * iS.xyz); vN = turn(iQ, b / iS.xyz);
  gl_Position = cam(vec3(vW.x, vW.y * uFlip, vW.z));
}`;
const FS = `#version 300 es
${COMMON}
precision highp sampler2DShadow;
centroid in vec3 vW, vN; in vec3 vL; in float vK; flat in vec4 vS, vC;
uniform vec3 uLens, uKey, uKeyCol, uUp, uDown, uFz2; uniform float uDay, uFlip, uMirror, uFloor, uCut, uSpin; uniform vec2 uHaze;
uniform mat3 uSun; uniform vec4 uSunAt; uniform sampler2DShadow uShadow; uniform float uTaps;
out vec4 o;
float sunlight(vec3 p, vec3 n){
  vec3 q = uSun * (p + n * (0.05 + 0.012 * uSunAt.w) - uSunAt.xyz) / uSunAt.w; if (max(abs(q.x), abs(q.y)) > 0.985) return 1.0;
  float a = hash(gl_FragCoord.xy) * 6.2832, s = 0.0; vec3 c = vec3(q.xy * 0.5 + 0.5, 0.5 - q.z * 0.25 - 0.0030);
  for (float i = 0.0; i < uTaps; i++) { float r = sqrt((i + 0.5) / uTaps) * 0.0075, g = i * 2.39996 + a; s += texture(uShadow, c + vec3(cos(g) * r, sin(g) * r, 0.0)); }
  return s / uTaps;
}
float card(vec3 d, vec3 t, vec2 s, float soft){
  float f = dot(d, t); if (f <= 0.0) return 0.0; vec3 u = normalize(cross(vec3(0.0, 1.0, 0.01), t)), v = cross(t, u);
  vec2 q = abs(vec2(dot(d, u), dot(d, v)) / f) - s; return (1.0 - smoothstep(-soft, soft, q.x)) * (1.0 - smoothstep(-soft, soft, q.y));
}
/* o que o verniz reflete: de dia, um estúdio claro; de noite, três caixas de luz */
#ifdef LOW
vec3 studio(vec3 d, float r){ // no celular, as mesmas luzes em versão de bolso
  float top = smoothstep(0.66, 0.97, dot(d, vec3(-0.30, 0.86, 0.41)));
  if (uDay > 0.5) return mix(uDown * 1.3, uUp * 1.25, smoothstep(-0.25, 0.35, d.y)) + top * 0.8;
  return vec3(0.03, 0.035, 0.05) + vec3(0.05, 0.06, 0.08) * max(d.y, 0.0) + top * vec3(1.5, 1.45, 1.4) + smoothstep(0.80, 0.98, dot(d, vec3(-0.96, 0.16, 0.22))) * vec3(0.9, 1.0, 1.1);
}
#else
vec3 studio(vec3 d, float r){
  float c0 = cos(uSpin), s0 = sin(uSpin); d.xz = mat2(c0, -s0, s0, c0) * d.xz; float s = mix(0.06, 0.5, r);
  vec3 night = vec3(0.0), day = vec3(0.0);
  if (uDay < 0.99) {
    night = vec3(0.020, 0.024, 0.036) + vec3(0.07, 0.08, 0.11) * pow(smoothstep(-0.6, 1.0, d.y), 2.0);
    night += card(d, normalize(vec3(-0.30, 0.86, 0.40)), vec2(1.10, 0.36), s) * vec3(1.65, 1.62, 1.55);
    night += card(d, normalize(vec3(-0.95, 0.16, 0.22)), vec2(0.20, 1.10), s) * vec3(1.05, 1.15, 1.30);
    night += card(d, normalize(vec3(0.92, 0.10, 0.30)), vec2(0.12, 1.00), s) * vec3(0.95, 0.80, 0.62);
  }
  if (uDay > 0.01) {
    day = mix(uDown * 1.3, uUp * 1.25, smoothstep(-0.25, 0.35, d.y)) + card(d, normalize(vec3(-0.30, 0.86, 0.40)), vec2(0.9, 0.5), s) * 0.9;
    day *= 1.0 - 0.42 * card(d, normalize(vec3(0.98, 0.16, 0.10)), vec2(0.34, 1.4), s * 1.4); // a tela preta que dá contorno
  }
  return mix(night, day, uDay);
}
#endif
vec3 tone(vec3 c){ c = mix(c, 0.72 + 0.28 * (1.0 - exp(-(c - 0.72) / 0.28)), step(0.72, c)); return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
void main(){
#ifdef CUT
  if (uFloor > 0.5 && vW.y < 0.0) discard;
  if (vK > uCut) discard;
#endif
  float far = smoothstep(uHaze.x, uHaze.y, distance(uLens, vW)), hide = max(vS.z, far);
  if (uFlip < 0.0) hide = 1.0 - (1.0 - hide) * uMirror * exp(-vW.y * 0.42);
#ifdef CUT
  if (hide > 0.985) discard;
#endif
  vec3 V = normalize(uLens - vW), n = normalize(vN); if (gl_FrontFacing == (uFlip < 0.0)) n = -n;
  float side = dot(n, V); if (side < 0.0) n = normalize(n - V * (side - 0.001)); // na beirada, a normal não passa para trás
  vec3 base = vC.rgb; float emit = vS.x, gloss = vS.y;
  float nl = dot(n, uKey), sun = nl <= 0.0 ? 0.0 : uFlip < 0.0 ? 0.8 : sunlight(vW, n); // no reflexo, sem conta de sombra
  float low = uFloor > 0.5 ? mix(0.42, 1.0, smoothstep(0.0, 1.5, vW.y + n.y * 0.6)) : 1.0; // perto do chão chega menos luz
  vec3 amb = mix(uDown, uUp, 0.5 + 0.5 * n.y) * low;
  vec3 c = base * (amb + uKeyCol * max(nl, 0.0) * sun);
  if (uFlip > 0.0) {
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n); c += studio(R, mix(0.9, 0.10, gloss)) * F * mix(0.35, 1.0, gloss) * mix(low, 1.0, 0.4) * mix(0.55, 1.0, sun);
  vec3 H = normalize(uKey + V); c += uKeyCol * sun * step(0.0, nl) * pow(max(dot(n, H), 0.0), mix(24.0, 220.0, gloss)) * mix(0.03, 0.34, gloss);
  }
  c = mix(c, base * 1.9 + 0.12, emit);
  c = tone(c);
  vec2 p = px(); o = vec4(mix(c, back(p), hide) + (hash(gl_FragCoord.xy) - 0.5) * 0.01 * uGrain, 1.0);
}`;
const VS_SUN = `#version 300 es
precision highp float;
${PLACE}
uniform mat3 uSun; uniform vec4 uSunAt; out float vK; out float vY; flat out float vF;
void main(){ vK = k; vF = iK.w; vec3 w = iC.xyz + turn(iQ, a * iS.xyz); vY = w.y; vec3 q = uSun * (w - uSunAt.xyz) / uSunAt.w; gl_Position = vec4(q.xy, -q.z * 0.5, 1.0); }`;
const FS_SUN = `#version 300 es
precision highp float; in float vK, vY; flat in float vF; uniform float uCut, uFloor; void main(){ if (vK > uCut || vF > 0.6 || (uFloor > 0.5 && vY < 0.0)) discard; }`;

/* o chão só guarda a sombra e a poça de luz: o resto é o próprio fundo */
const VS_FLOOR = `#version 300 es
precision highp float;
uniform vec2 uView; uniform vec4 uSunAt;
${CAM}
out vec3 vW;
void main(){ vec2 q = vec2(gl_VertexID % 2 == 0 ? -1.0 : 1.0, gl_VertexID < 2 ? -1.0 : 1.0); vW = vec3(uSunAt.x + q.x * 90.0, 0.0, uSunAt.z + q.y * 90.0); gl_Position = cam(vW); }`;
const FS_FLOOR = `#version 300 es
${COMMON}
precision highp sampler2DShadow;
in vec3 vW; uniform vec3 uPool, uEyeAt; uniform mat3 uSun; uniform vec4 uSunAt; uniform sampler2DShadow uShadow; uniform float uTaps, uShade; uniform vec2 uHaze; out vec4 o;
void main(){
  vec3 q = uSun * (vW - uSunAt.xyz) / uSunAt.w; float s = 1.0, e = max(abs(q.x), abs(q.y));
  if (e < 0.985) { float a = hash(gl_FragCoord.xy) * 6.2832; s = 0.0; vec3 c = vec3(q.xy * 0.5 + 0.5, 0.5 - q.z * 0.25 - 0.001);
    for (float i = 0.0; i < uTaps; i++) { float r = sqrt((i + 0.5) / uTaps) * 0.016, g = i * 2.39996 + a; s += texture(uShadow, c + vec3(cos(g) * r, sin(g) * r, 0.0)); } s = mix(s / uTaps, 1.0, smoothstep(0.80, 0.98, e)); }
  float d = length(vW.xz - uSunAt.xz) / uSunAt.w, far = 1.0 - smoothstep(uHaze.x, uHaze.y, distance(uEyeAt, vW));
  if (s > 0.999 && d > 1.9) discard;
  o = vec4(uPool * exp(-d * d * 1.5) * s * far, (1.0 - s) * uShade * far);
}`;

const VS_PUFF = `#version 300 es
precision highp float;
uniform vec2 uView;
${CAM}
layout(location = 0) in vec4 iC; layout(location = 1) in vec4 iS;
out vec2 vU; flat out vec2 vA;
void main(){
  vec2 q = vec2(gl_VertexID % 2 == 0 ? -1.0 : 1.0, gl_VertexID < 2 ? -1.0 : 1.0); vec2 u = vec2(q.x * iS.z, -q.y) * 0.497 + 0.5;
  vU = (u + vec2(mod(iS.x, 2.0), floor(iS.x * 0.5))) * 0.5; float d = dot(iC.xyz - uEye, uFz); vA = vec2(iS.y * smoothstep(0.6, 3.4, d), d);
  gl_Position = cam(iC.xyz + (uRx * q.x + uUy * q.y) * iC.w);
}`;
const FS_PUFF = `#version 300 es
${COMMON}
in vec2 vU; flat in vec2 vA; uniform sampler2D uTex; uniform vec3 uLit, uDark; uniform vec2 uHaze; out vec4 o;
void main(){
  vec4 s = texture(uTex, vU); float a = s.a * vA.x; if (a < 0.004) discard;
  float l = smoothstep(0.22, 0.98, s.r / max(s.a, 0.02)); vec3 c = mix(uDark, uLit, l);
  c = mix(c, back(px()), smoothstep(uHaze.x, uHaze.y * 1.5, vA.y) * 0.8); o = vec4(c * a, a);
}`;
const FS_VEIL = `#version 300 es
precision highp float; uniform vec4 uVeil; out vec4 o; void main(){ o = vec4(uVeil.rgb * uVeil.a, uVeil.a); }`;

export interface Scene { canvas: HTMLCanvasElement; ready: boolean; resize(w: number, h: number, dpr: number): void; setPuffs(src: ImageBitmap): void; /** size: desenha só num canto da tela, em pixels */ draw(f: Frame, size?: [number, number]): void; onLost(cb: () => void): void }
/** todo triângulo olha para fora, para a placa pular o lado que não se vê */
const outward = ({ v, n, idx }: Geo) => { for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2]; if ((uy * wz - uz * wy) * (n[a] + n[b] + n[c]) + (uz * wx - ux * wz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * wy - uy * wx) * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } } };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const { min } = Math;
export const basis = (eye: V3, to: V3) => { const z = unit(sub(to, eye)), x = unit(cross(z, [0, 1, 0])); return { x, y: cross(x, z), z }; };

export function createScene(canvas: HTMLCanvasElement, low: boolean, force: boolean, shadow = 2048): Scene | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !force })!;
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  if (!force && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) return null;
  const par = gl.getExtension('KHR_parallel_shader_compile'), head = (fs: string, ...d: string[]) => fs.replace('precision highp float;', [...d, ...(low ? ['LOW'] : [])].map((x) => `#define ${x}\n`).join('') + 'precision highp float;');
  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [k, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); const loc: Record<string, WebGLUniformLocation | null> = {};
    return { p, u: (n: string) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))) };
  };
  type Prog = ReturnType<typeof program>;
  const MAX = 64, STRIDE = 16, data = new Float32Array(MAX * STRIDE), inst = gl.createBuffer()!, puffData = new Float32Array(64 * 8), puffBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, MAX * 5 * STRIDE * 4, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, puffBuf); gl.bufferData(gl.ARRAY_BUFFER, puffData.byteLength, gl.DYNAMIC_DRAW);
  const KINDS: Kind[] = ['cube', 'arch', 'belt', 'cloud', 'ribbon'], M = {} as Record<Kind, { vao: WebGLVertexArrayObject; n: number }>;
  const mesh = (kind: Kind, g: Geo) => { outward(g);
    const vao = gl.createVertexArray()!, base = KINDS.indexOf(kind) * MAX * STRIDE * 4; gl.bindVertexArray(vao);
    for (const [i, d, s] of [[0, g.v, 3], [1, g.n, 3], [2, g.k, 1]] as const) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, STRIDE * 4, base + i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW); gl.bindVertexArray(null); M[kind] = { vao, n: g.idx.length };
  };
  let dpr = 1, dead = false, back: Prog, paint: Prog, solid: Prog, sun: Prog, floor: Prog, mist: Prog, veil: Prog, depth: WebGLTexture, buffer: WebGLFramebuffer, puffs: WebGLTexture | undefined;
  const SIZE = min(shadow, low ? 768 : 2048), TAPS = low ? (shadow < 2048 ? 9 : 4) : 12, none = gl.createVertexArray(), cloudVao = gl.createVertexArray(), lost: (() => void)[] = [];
  const fail = () => { if (!dead) { dead = true; lost.forEach((f) => f()); } };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail(); });

  const self: Scene = {
    canvas, ready: false,
    resize(w, h, s) { dpr = s; canvas.width = Math.max(1, Math.round(w * s)); canvas.height = Math.max(1, Math.round(h * s)); },
    setPuffs(src) { if (dead) return; puffs = gl.createTexture()!; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, puffs); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); },
    draw, onLost(cb) { lost.push(cb); },
  };
  /* uma tarefa por quadro, para a página nunca travar enquanto a cena é feita */
  const jobs: (() => boolean | void)[] = [
    () => { back = program(VS_FULL, FS_BACK); paint = program(VS, head(FS, 'CUT')); solid = program(VS, head(FS)); sun = program(VS_SUN, FS_SUN); },
    () => { floor = program(VS_FLOOR, FS_FLOOR); mist = program(VS_PUFF, FS_PUFF); veil = program(VS_FULL, FS_VEIL); },
    () => { mesh('cube', cube(low ? 2 : 4)); mesh('arch', arch(low)); },
    () => { mesh('belt', belt(low)); },
    () => { mesh('cloud', cloud(low)); mesh('ribbon', ribbon(low)); },
    () => {
      depth = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      buffer = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindVertexArray(cloudVao); gl.bindBuffer(gl.ARRAY_BUFFER, puffBuf); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    },
    () => {
      const all = [back, paint, solid, sun, floor, mist, veil]; if (par && !all.every((x) => gl.getProgramParameter(x.p, par.COMPLETION_STATUS_KHR))) return true;
      const bad = all.find((x) => !gl.getProgramParameter(x.p, gl.LINK_STATUS)); if (!bad) return;
      console.warn('cena:', gl.getProgramInfoLog(bad.p)); for (const s of gl.getAttachedShaders(bad.p) || []) { const log = gl.getShaderInfoLog(s); if (log) console.warn('cena:', log); } fail();
    },
  ];
  let job = 0;
  const work = () => { if (dead || gl.isContextLost()) return; if (!jobs[job]()) job++; if (job < jobs.length) requestAnimationFrame(work); else self.ready = !dead; };
  requestAnimationFrame(work);

  function draw(f: Frame, size?: [number, number]) {
    if (!self.ready || dead) return;
    const g = gl, m = f.mood, B = basis(f.eye, f.to), L = unit(m.key), lx = unit(cross([0, 1, 0.001], L)), ly = cross(L, lx), LM = [lx[0], ly[0], L[0], lx[1], ly[1], L[1], lx[2], ly[2], L[2]];
    // as peças de cada tipo, com a medida do desenho (cut) por tipo
    const dist = (i: Item) => (i.c[0] - f.eye[0]) ** 2 + (i.c[1] - f.eye[1]) ** 2 + (i.c[2] - f.eye[2]) ** 2, near = f.items.map((i) => [dist(i), i] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]); // da frente para trás: o que fica escondido não é pintado
    const n = {} as Record<Kind, number>, cut = {} as Record<Kind, number>; g.bindBuffer(g.ARRAY_BUFFER, inst);
    for (const [ki, kind] of KINDS.entries()) {
      let c = 0; cut[kind] = 2;
      for (const i of near) { if (i.mesh !== kind || c >= MAX || (i.fade ?? 0) > 0.996) continue; const o = c++ * STRIDE; data.set(i.c, o); data[o + 3] = i.emit ?? 0; data.set(i.s, o + 4); data[o + 7] = i.gloss ?? 0.6; data.set(i.q, o + 8); data.set(i.col, o + 12); data[o + 15] = i.fade ?? 0; if (i.cut !== undefined) cut[kind] = i.cut; }
      n[kind] = c; if (c) g.bufferSubData(g.ARRAY_BUFFER, ki * MAX * STRIDE * 4, data, 0, c * STRIDE);
    }
    const all = (p: Prog, kinds = KINDS) => { for (const kind of kinds) if (n[kind] && cut[kind] > 0) { g.uniform1f(p.u('uCut'), cut[kind]); if (cut[kind] > 1) g.enable(g.CULL_FACE); g.bindVertexArray(M[kind].vao); g.drawElementsInstanced(g.TRIANGLES, M[kind].n, g.UNSIGNED_INT, 0, n[kind]); g.disable(g.CULL_FACE); } };
    const REST: Kind[] = ['arch', 'belt', 'cloud', 'ribbon'];
    const look = (p: Prog) => { // fundo e câmera, iguais em todos
      g.useProgram(p.p); g.uniform2f(p.u('uView'), f.w, f.h); g.uniform1f(p.u('uDpr'), f.dpr ?? dpr); g.uniform1f(p.u('uGrain'), f.grain ?? 1); g.uniform3fv(p.u('uTop'), m.top); g.uniform3fv(p.u('uMid'), m.mid); g.uniform3fv(p.u('uLow'), m.low); g.uniform1f(p.u('uHor'), m.hor); g.uniform3fv(p.u('uGlow'), m.glow); g.uniform3fv(p.u('uGlowAt'), f.glowAt);
      g.uniform2f(p.u('uCenter'), f.cx, f.cy); g.uniform1f(p.u('uFocal'), f.focal); g.uniform3fv(p.u('uEye'), f.eye); g.uniform3fv(p.u('uRx'), B.x); g.uniform3fv(p.u('uUy'), B.y); g.uniform3fv(p.u('uFz'), B.z); g.uniform2fv(p.u('uHaze'), m.haze);
      g.uniformMatrix3fv(p.u('uSun'), false, LM); g.uniform4f(p.u('uSunAt'), f.sun.c[0], f.sun.c[1], f.sun.c[2], f.sun.r); g.uniform1i(p.u('uShadow'), 0); g.uniform1f(p.u('uTaps'), TAPS);
    };
    // 1. a sombra
    g.disable(g.BLEND); g.disable(g.CULL_FACE); g.enable(g.DEPTH_TEST); g.depthMask(true); g.depthFunc(g.LEQUAL);
    g.bindFramebuffer(g.FRAMEBUFFER, buffer); g.viewport(0, 0, SIZE, SIZE); g.clear(g.DEPTH_BUFFER_BIT); g.useProgram(sun.p); g.uniformMatrix3fv(sun.u('uSun'), false, LM); g.uniform4f(sun.u('uSunAt'), f.sun.c[0], f.sun.c[1], f.sun.c[2], f.sun.r); g.uniform1f(sun.u('uFloor'), f.floor ? 1 : 0); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.6, 3); all(sun); g.disable(g.POLYGON_OFFSET_FILL);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, size ? size[0] : canvas.width, size ? size[1] : canvas.height); g.clear(g.DEPTH_BUFFER_BIT);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, depth);
    // 2. o fundo
    g.disable(g.DEPTH_TEST); look(back); g.bindVertexArray(none); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST);
    // 3. as peças no reflexo, o chão, as peças
    const dress = (p: Prog, flip: number) => { look(p); g.uniform3fv(p.u('uKey'), L); g.uniform3fv(p.u('uKeyCol'), m.keyCol); g.uniform3fv(p.u('uUp'), m.up); g.uniform3fv(p.u('uDown'), m.down); g.uniform1f(p.u('uDay'), m.day); g.uniform1f(p.u('uMirror'), m.mirror); g.uniform1f(p.u('uFloor'), f.floor ? 1 : 0); g.uniform1f(p.u('uSpin'), f.spin); g.uniform1f(p.u('uFlip'), flip); g.uniform3f(p.u('uLens'), f.eye[0], f.eye[1] * flip, f.eye[2]); };
    if (f.floor && m.mirror > 0.01) { g.cullFace(g.FRONT); dress(solid, -1); all(solid, ['cube']); g.cullFace(g.BACK); dress(paint, -1); all(paint, REST); }
    if (f.floor) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); look(floor); g.uniform3fv(floor.u('uPool'), m.pool); g.uniform3fv(floor.u('uEyeAt'), f.eye); g.uniform1f(floor.u('uShade'), m.shade); g.bindVertexArray(none); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.depthMask(true); g.disable(g.BLEND); }
    dress(solid, 1); all(solid, ['cube']); dress(paint, 1); all(paint, REST);
    // 4. as nuvens, de trás para a frente, e o véu
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false);
    if (puffs && f.puffs.length) {
      const far = (p: Puff) => (p.c[0] - f.eye[0]) * B.z[0] + (p.c[1] - f.eye[1]) * B.z[1] + (p.c[2] - f.eye[2]) * B.z[2], P = f.puffs.map((p) => [far(p), p] as const).filter(([d, p]) => d > 0.6 && p.a > 0.004).sort((a, b) => b[0] - a[0]).slice(0, 64);
      P.forEach(([, p], i) => puffData.set([p.c[0], p.c[1], p.c[2], p.s, p.tile, p.a, p.flip ?? 1, 0], i * 8)); g.bindBuffer(g.ARRAY_BUFFER, puffBuf); g.bufferSubData(g.ARRAY_BUFFER, 0, puffData, 0, P.length * 8);
      look(mist); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, puffs); g.uniform1i(mist.u('uTex'), 1); g.uniform3fv(mist.u('uLit'), m.puffLit); g.uniform3fv(mist.u('uDark'), m.puffDark); g.bindVertexArray(cloudVao); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, P.length);
    }
    if (f.veil > 0.002) { g.disable(g.DEPTH_TEST); g.useProgram(veil.p); g.uniform4f(veil.u('uVeil'), ...f.veilCol, Math.min(1, f.veil)); g.bindVertexArray(none); g.drawArrays(g.TRIANGLES, 0, 3); }
    g.depthMask(true); g.disable(g.BLEND); g.bindVertexArray(null);
  }
  return self;
}
