/** Most finishes a model may have. Each takes three vec4: see `finishes.mjs` in ../movement-maker. */
export const FINISHES = 60;
/** The blue that Rolex fills its markers and hands with. */
const LUME = 'vec3(0.05, 0.4, 1.0)';

const twist = /* glsl */ `
uniform vec4 coil; // hairspring: inner radius, outer radius, turn in radians, 0 for every other part
vec3 wound(vec3 p) {
  if (coil.w > 0.0) {
    // One that stands up goes from height x to height y in w turns. Its upper end turns with the balance.
    float t = clamp((p.z - coil.x) / (coil.y - coil.x), 0.0, 1.0);
    float s = sin(coil.z * t), c = cos(coil.z * t);
    float ends = smoothstep(0.0, 0.15, t) * smoothstep(0.0, 0.15, 1.0 - t);
    // The wire keeps its length, so more turns make it narrower.
    return vec3(mat2(c, s, -s, c) * p.xy * mix(1.0, coil.w / (coil.w + coil.z / 6.2831853), ends), p.z);
  }
  // The last coil rises over the others to its stud and stays with it.
  if (coil.y == 0.0 || p.z > -1.5) return p;
  // The inner end turns with the balance, the outer end is held. Unwound, the coils between them grow wider.
  float r = length(p.xy);
  float t = 1.0 - clamp((r - coil.x) / (coil.y - coil.x), 0.0, 1.0);
  float a = coil.z * t;
  float s = sin(a), c = cos(a);
  return vec3(mat2(c, s, -s, c) * p.xy * (1.0 + coil.z * 0.035 * t * (1.0 - t) * 4.0), p.z);
}`;

export const depthVertex = /* glsl */ `
${twist}
uniform float middle; // distances are counted from here: near zero, half floats are at their finest
varying float vDepth;
void main() {
  vec4 p = modelViewMatrix * vec4(wound(position), 1.0);
  vDepth = -p.z - middle;
  gl_Position = projectionMatrix * p;
}`;

export const depthFragment = /* glsl */ `
varying float vDepth;
void main() { gl_FragColor = vec4(vDepth, 0.0, 0.0, 1.0); }`;

/** Writes which part is seen, to find the one under the pointer. */
export const nameFragment = /* glsl */ `
uniform float name;
void main() { gl_FragColor = vec4(name / 255.0, 0.0, 0.0, 1.0); }`;

export const screenVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** How much of the space above each point is free: metal in a corner has nothing bright to reflect. */
export const occlusionFragment = /* glsl */ `
uniform sampler2D depths;
uniform vec2 size;
uniform vec4 lens; // view width and height at distance 1 on both sides of the middle, pixels per mm at distance 1, reach in mm
varying vec2 vUv;
uniform float middle;
uniform float shot; // 0, or which of several pictures to average this is: each looks in other directions
uniform float widest; // how far it looks at most, in pixels
float depthAt(vec2 uv) { return texture2D(depths, uv).r; }
vec3 point(vec2 uv, float d) { d += middle; return vec3((uv * 2.0 - 1.0) * lens.xy * d, -d); }
void main() {
  float d = depthAt(vUv);
  if (d > 100.0) { gl_FragColor = vec4(1.0, d, 0.0, 1.0); return; }
  vec2 px = 1.0 / size;
  vec3 p = point(vUv, d);
  // The nearer neighbour on each axis is the one on the same surface.
  vec3 l = p - point(vUv - vec2(px.x, 0.0), depthAt(vUv - vec2(px.x, 0.0)));
  vec3 r = point(vUv + vec2(px.x, 0.0), depthAt(vUv + vec2(px.x, 0.0))) - p;
  vec3 b = p - point(vUv - vec2(0.0, px.y), depthAt(vUv - vec2(0.0, px.y)));
  vec3 t = point(vUv + vec2(0.0, px.y), depthAt(vUv + vec2(0.0, px.y))) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  vec3 v = normalize(-p);
  float reach = lens.w;
  float far = min(lens.z * reach / (d + middle), widest);
  float noise = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))) + shot * 0.61803399);
  float noise2 = fract(noise * 7.31 + 0.37);
  float free = 0.0;
  const int SLICES = 3;
  const int STEPS = 6;
  for (int i = 0; i < SLICES; i++) {
    float a = (float(i) + noise) * 3.14159265 / float(SLICES);
    vec2 dir = vec2(cos(a), sin(a));
    vec3 slice = vec3(dir, 0.0);
    vec3 axis = normalize(cross(slice, v));
    vec3 along = cross(v, axis);
    vec3 flat_ = n - axis * dot(n, axis);
    float weight = length(flat_);
    float tilt = sign(dot(flat_, along)) * acos(clamp(dot(flat_, v) / max(weight, 1e-4), -1.0, 1.0));
    vec2 horizon = vec2(-1.0);
    for (int side = 0; side < 2; side++) {
      float s = side == 0 ? -1.0 : 1.0;
      for (int j = 0; j < STEPS; j++) {
        float f = (float(j) + noise2) / float(STEPS);
        vec2 uv = vUv + dir * s * max(f * f * far, float(j) + 1.0) * px;
        float e = depthAt(uv);
        if (e > 100.0) continue;
        vec3 w = point(uv, e) - p;
        float dist = length(w);
        float c = mix(dot(w / dist, v), -1.0, clamp(dist / reach * 1.4 - 0.4, 0.0, 1.0));
        horizon[side] = max(horizon[side], c);
      }
    }
    float h0 = -acos(horizon.x);
    float h1 = acos(horizon.y);
    h0 = tilt + max(h0 - tilt, -1.5707963);
    h1 = tilt + min(h1 - tilt, 1.5707963);
    free += weight * 0.25 * (-cos(2.0 * h0 - tilt) + cos(tilt) + 2.0 * h0 * sin(tilt) - cos(2.0 * h1 - tilt) + cos(tilt) + 2.0 * h1 * sin(tilt));
  }
  gl_FragColor = vec4(clamp(free / float(SLICES), 0.0, 1.0), d, 0.0, 1.0);
}`;

/** Evens out the grain of the pass above without crossing an edge. */
export const smoothFragment = /* glsl */ `
uniform sampler2D source;
uniform vec2 size;
varying vec2 vUv;
void main() {
  vec2 middle = texture2D(source, vUv).rg;
  float sum = 0.0;
  float total = 0.0;
  for (int x = -2; x <= 2; x++)
    for (int y = -2; y <= 2; y++) {
      vec2 s = texture2D(source, vUv + vec2(x, y) / size).rg;
      float w = exp(-abs(s.g - middle.g) * 9.0) * (s.g < 100.0 ? 1.0 : 0.0) * exp(-float(x * x + y * y) * 0.08);
      sum += s.r * w;
      total += w;
    }
  gl_FragColor = vec4(total > 0.0 ? sum / total : 1.0, middle.g, 0.0, 1.0);
}`;

/** Where parts are above the page: red near it, green higher up. */
export const shadeVertex = /* glsl */ `
${twist}
varying float vHeight;
void main() {
  vec4 p = modelMatrix * vec4(wound(position), 1.0);
  vHeight = p.z;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
export const shadeFragment = /* glsl */ `
varying float vHeight;
void main() {
  float high = smoothstep(1.5, 9.0, vHeight);
  gl_FragColor = vec4(1.0 - high, high, 0.0, 1.0);
}`;
export const blurFragment = /* glsl */ `
uniform sampler2D source;
uniform vec2 stepBy;
varying vec2 vUv;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -12; i <= 12; i++) {
    float w = exp(-float(i * i) / 50.0);
    vec2 by = stepBy * float(i);
    // The higher a part is, the softer its shadow.
    sum.r += w * texture2D(source, vUv + by * 0.22).r;
    sum.g += w * texture2D(source, vUv + by).g;
    total += w;
  }
  gl_FragColor = vec4(sum.rgb / total, 1.0);
}`;
export const floorFragment = /* glsl */ `
uniform sampler2D source;
uniform float strength;
uniform float night;
varying vec2 vUv;
void main() {
  vec2 s = texture2D(source, vUv).rg;
  float a = (1.0 - (1.0 - s.r * 0.42) * (1.0 - s.g * 0.3)) * strength;
  vec2 rim = smoothstep(0.0, 0.08, vUv) * smoothstep(0.0, 0.08, 1.0 - vUv);
  gl_FragColor = vec4(vec3(0.16, 0.15, 0.17) * (1.0 - night) * a * rim.x * rim.y, a * rim.x * rim.y);
}`;

/**
 * Draws the studio once into a square picture of all directions: straight ahead in the middle, behind at the rim.
 * `light` is what the brushed faces of the reference photo tell about it, on a coarse grid.
 */
export const studioFragment = /* glsl */ `
uniform sampler2D light;
uniform float cells;
varying vec2 vUv;
vec4 cubic(float f) {
  vec4 w = vec4((1.0 - f) * (1.0 - f) * (1.0 - f), 3.0 * f * f * f - 6.0 * f * f + 4.0, 0.0, f * f * f) / 6.0;
  w.z = 1.0 - w.x - w.y - w.w;
  return w;
}
void main() {
  vec2 p = vUv * (cells - 1.0);
  vec2 at = floor(p);
  vec4 wx = cubic(p.x - at.x), wy = cubic(p.y - at.y);
  float sum = 0.0;
  for (int j = 0; j < 4; j++)
    for (int i = 0; i < 4; i++)
      sum += wx[i] * wy[j] * texelFetch(light, ivec2(clamp(at + vec2(i, j) - 1.0, vec2(0.0), vec2(cells - 1.0))), 0).r * 2.55;
  gl_FragColor = vec4(sum, 0.0, 0.0, 1.0);
}`;

export const metalVertex = /* glsl */ `
${twist}
attribute float finish;
uniform float middle;
varying vec3 vLocal;
varying vec3 vNormal0;
varying vec3 vView;
varying float vDepth;
flat varying int vFinish;
void main() {
  vLocal = position;
  // The coils of one that stands up turn so far that light would fall on their wrong side.
  vNormal0 = coil.w > 0.0 ? normalize(wound(vec3(normal.xy, position.z)) + vec3(0.0, 0.0, normal.z - position.z)) : normal;
  vFinish = int(finish + 0.5);
  vec4 p = modelViewMatrix * vec4(wound(position), 1.0);
  vView = p.xyz;
  vDepth = -p.z - middle;
  gl_Position = projectionMatrix * p;
}`;

export const metalFragment = /* glsl */ `
#define FINISHES ${FINISHES}
const vec3 LUME = ${LUME};
uniform vec4 finishes[FINISHES * 3];
uniform mat3 turn; // from the part to the view
uniform sampler2D occlusion;
uniform vec2 screen;
uniform float exposure;
uniform float night; // 0 by day, 1 in the dark
uniform float shot; // see occlusionFragment
uniform float fade;
varying vec3 vLocal;
varying vec3 vNormal0;
varying vec3 vView;
varying float vDepth;
flat varying int vFinish;

uint mixed(uint v) {
  v = v * 747796405u + 2891336453u;
  v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
  return (v >> 22u) ^ v;
}
float chance(int a, int b) { return float(mixed(uint(a) + mixed(uint(b)))) / 4294967295.0; }
int wrap(int a, int n) { return n > 0 ? ((a % n) + n) % n : a; }
/** Strokes side by side, one per unit of \`across\`, each about one unit of \`along\` long. They close after \`count\` and \`turn\`. */
float strokes(float across, float along, int count, int turn) {
  int cell = int(floor(across));
  float f = fract(across);
  vec2 value;
  for (int i = 0; i < 2; i++) {
    int c = wrap(cell + i, count);
    float at = along + (turn > 0 ? float(turn) : 64.0) * chance(c, 77);
    int k = int(floor(at));
    value[i] = mix(chance(c, wrap(k, turn)), chance(c, wrap(k + 1, turn)), smoothstep(0.25, 0.75, fract(at)));
  }
  // Mostly shallow marks with a deep one here and there.
  float v = mix(value.x, value.y, f * f * (3.0 - 2.0 * f)) * 2.0 - 1.0;
  return v * abs(v) * 1.7;
}
/** How much of a line of this width is left when a pixel covers \`px\` mm. */
float left(float width, float px) { return clamp(width / px * 1.2 - 0.4, 0.0, 1.0); }
/** Three widths of brush marks. across, along: mm. px: mm a pixel covers across the marks. */
float brushed(float across, float along, float pitch, float px) {
  return strokes(across / pitch, along / 0.9, 0, 0) * 1.0 * left(pitch, px)
    + strokes(across / (pitch * 2.3) + 17.0, along / 1.7, 0, 0) * 0.45 * left(pitch * 2.3, px)
    + strokes(across / (pitch * 6.1) + 53.0, along / 4.0, 0, 0) * 0.35 * left(pitch * 6.1, px);
}
/** The same around an axis: r in mm, a in turns. */
float ringed(float r, float a, float pitch, float px) {
  float sum = 0.0;
  for (int i = 0; i < 3; i++) {
    float width = pitch * (i == 0 ? 1.0 : i == 1 ? 2.3 : 6.1);
    int turn = max(3, int(6.2831853 * floor(r + 1.0) / 1.3)) + 2;
    sum += strokes(r / width + float(i * 400), a * float(turn), 0, turn) * (i == 0 ? 1.0 : i == 1 ? 0.45 : 0.35) * left(width, px);
  }
  return sum;
}
/** And out from an axis: more marks further out, so that they stay as wide as the grit that made them. */
float rayed(float r, float a, float pitch, float px) {
  float size = log2(max(r, 0.05) * 6.2831853 / pitch);
  float sum = 0.0;
  for (int i = 0; i < 3; i++) {
    float at = size - (i == 0 ? 0.0 : i == 1 ? 1.2 : 2.6);
    float level = floor(at);
    float width = pitch * exp2(size - at);
    for (int j = 0; j < 2; j++) {
      int count = max(8, int(exp2(level + float(j)) + 0.5));
      float share = j == 0 ? 1.0 - (at - level) : at - level;
      sum += strokes(a * float(count), r / (1.0 + float(i)) + float(i * 9), count, 0) * share * (i == 0 ? 1.0 : i == 1 ? 0.45 : 0.35) * left(width, px);
    }
  }
  return sum;
}

uniform sampler2D studio;
/** The photo studio around the movement, blurred by \`soft\` radians. x right, y up, z towards the camera. */
vec3 seenAt(vec3 d, float soft) {
  float light = textureLod(studio, d.xy / sqrt(2.0 * max(1.0 + d.z, 1e-3)) * 0.5 + 0.5, log2(max(soft, 0.012) * 128.0)).r;
  // Lamps have edges, which only polished faces show.
  light = mix(light, mix(0.07, 1.9, smoothstep(0.5, 0.95, light)), 0.8 * (1.0 - smoothstep(0.04, 0.2, soft)));
  // The camera stands in front of its own lamps: a mirror facing it stays grey.
  light *= mix(1.0, mix(0.42, 1.0, smoothstep(0.3, 0.8, length(d.xy) + 2.0 * step(d.z, 0.0))), 1.0 - smoothstep(0.04, 0.2, soft));
  // Shades of a white room are a little blue.
  return light * mix(vec3(0.975, 0.99, 1.02), vec3(1.0), smoothstep(0.35, 1.0, light));
}

/**
 * Four lamps in the furrows of the brush. Each throws light back in a thin fan square to itself, so a brushed disc shows
 * narrow bright rays that turn with it.
 */
float rays(vec3 n, vec3 along, vec3 v) {
  const vec4 lamps[4] = vec4[4](
    vec4(-0.52, 0.62, 0.59, 1.0), vec4(0.78, 0.1, 0.62, 0.6), vec4(0.12, 0.8, 0.59, 0.55), vec4(-0.78, -0.14, 0.61, 0.5)
  );
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 between = normalize(lamps[i].xyz + v);
    float off = dot(along, between);
    sum += lamps[i].w * exp(-off * off * 100.0) * smoothstep(0.3, 1.0, dot(n, between));
  }
  return sum;
}

void main() {
  vec4 f0 = finishes[vFinish * 3];
  vec4 f1 = finishes[vFinish * 3 + 1];
  vec4 f2 = finishes[vFinish * 3 + 2];
  vec3 color = f0.rgb;
  float kind = f0.a;
  float rough = f1.x;
  float spread = f1.y;
  int grain = int(f1.z + 0.5);
  float contrast = f1.w;
  float pitch = f2.z;
  // A tiny part brought close shows finer marks, not wider ones. Ground spots, ribs and waves keep their size.
  if (grain != 4 && grain < 7) pitch /= max(1.0, length(turn[0]) * 0.5);

  vec3 n0 = normalize(vNormal0);
  vec3 n = normalize(turn * n0);
  vec3 v = normalize(-vView);
  if (dot(n, v) < 0.0) n = normalize(n - v * dot(n, v) * 1.02);
  // Steel blued by heat turns violet where it is seen at an angle.
  if (kind > 0.2 && kind < 0.5) color = mix(vec3(0.15, 0.07, 0.4), color, smoothstep(0.1, 0.8, dot(n, v)));

  // Which way the brush went, in the part's own space, and the lines it left.
  vec3 t0 = vec3(1.0, 0.0, 0.0);
  float lines = 0.0;
  vec2 q = vLocal.xy - f2.xy;
  float r = length(q);
  vec3 dx = dFdx(vLocal), dy = dFdy(vLocal);
  if (grain == 1) {
    // From the middle outwards, leaning by the way the brush was drawn.
    float bend = f2.w;
    vec2 e = q / max(r, 1e-3);
    e = mat2(cos(bend), sin(bend), -sin(bend), cos(bend)) * e;
    t0 = vec3(e, 0.0);
    float a = fract((atan(q.y, q.x) - tan(bend) * log(max(r, 0.05))) / 6.2831853);
    float px = length(vec2(dot(dx.xy, vec2(-e.y, e.x)), dot(dy.xy, vec2(-e.y, e.x))));
    lines = rayed(r, a, pitch / cos(bend), px / cos(bend));
  } else if (grain == 2) {
    vec2 e = q / max(r, 1e-3);
    t0 = vec3(-e.y, e.x, 0.0);
    lines = ringed(r, atan(q.y, q.x) / 6.2831853 + 0.5, pitch, length(vec2(dot(dx.xy, e), dot(dy.xy, e))));
  } else if (grain == 3) {
    vec2 e = vec2(cos(f2.w), sin(f2.w));
    vec2 o = vec2(-e.y, e.x);
    t0 = vec3(e, 0.0);
    lines = brushed(dot(vLocal.xy, o), dot(vLocal.xy, e), pitch, length(vec2(dot(dx.xy, o), dot(dy.xy, o))));
  } else if (grain == 8) {
    // Even ribs with fine brush marks on them. Each is a little brighter or darker, or they would shimmer from afar.
    vec2 e = vec2(cos(f2.w), sin(f2.w));
    vec2 o = vec2(-e.y, e.x);
    t0 = vec3(e, 0.0);
    float across = dot(vLocal.xy, o) / pitch;
    float px = length(vec2(dot(dx.xy, o), dot(dy.xy, o)));
    lines = cos(across * 6.2831853) * 0.75 * left(pitch * 0.4, px)
      + (chance(int(floor(across + 0.5)), 9) - 0.5) * 0.7 * left(pitch, px)
      + brushed(across * pitch, dot(vLocal.xy, e), 0.024, px) * 0.6;
  } else if (grain == 9) {
    // Waves that run out from the centre. The tool crossed each in arcs, so light moves over one after the other.
    float count = floor(pitch);
    float wide = 6.2831853 * r / count;
    float bend = f2.w * r;
    float at = (atan(q.y, q.x) - f2.w * r) / 6.2831853 * count - fract(pitch);
    float u = at - floor(at);
    int wave = wrap(int(floor(at)), int(count));
    vec2 e = q / max(r, 1e-3);
    vec2 o = normalize(vec2(-e.y, e.x) - e * bend);
    wide /= sqrt(1.0 + bend * bend);
    // The arcs are the lines on which this is even.
    vec2 g = e - o * 1.5 * (u - 0.2);
    float arc = r - 0.75 * wide * (u - 0.2) * (u - 0.2);
    t0 = vec3(normalize(vec2(-g.y, g.x)), 0.0);
    lines = brushed(arc + float(wave) * 37.0, u * wide, 0.024, length(vec2(dot(dx.xy, g), dot(dy.xy, g))));
    float px = length(vec2(dot(dx.xy, o), dot(dy.xy, o)));
    float edge = min(u, 1.0 - u) * wide;
    lines += (0.5 - u) * 1.1 - 2.2 * (1.0 - smoothstep(0.012, 0.012 + max(px, 0.02), edge)) * left(0.03, px);
    n = normalize(turn * normalize(n0 + vec3(o * (u - 0.5) * 0.14, 0.0)));
  } else if (grain == 4 || grain == 7) {
    // Round spots ground one after the other, each covering most of the last: in straight rows, or in rings (7).
    vec2 best = vec2(0.0);
    float order = -1e9;
    float tall = pitch * 0.86;
    float row0 = floor((grain == 4 ? q.y : r) / tall);
    float a = atan(q.y, q.x) + 3.14159265;
    for (float j = -1.0; j <= 2.0; j++) {
      float row = row0 + j;
      float shift = chance(int(row), 5) * 0.6;
      float count = max(5.0, floor(6.2831853 * abs(row) * tall / pitch + 0.5));
      float col0 = floor((grain == 4 ? q.x / pitch : a / 6.2831853 * count) - shift);
      for (float i = -1.0; i <= 2.0; i++) {
        float col = col0 + i;
        vec2 c = vec2((col + shift) * pitch, row * tall);
        if (grain == 7) {
          float at = (col + shift) / count * 6.2831853 - 3.14159265;
          c = vec2(cos(at), sin(at)) * row * tall;
        }
        float o = row * 1000.0 + col;
        if (length(q - c) < pitch * 1.06 && o > order) { order = o; best = q - c; }
      }
    }
    float br = length(best);
    t0 = vec3(-best.y, best.x, 0.0) / max(br, 1e-3);
    float px = max(length(dx.xy), length(dy.xy));
    lines = strokes(br / 0.06, atan(best.y, best.x) * 1.5, 0, 0) * 0.7 * left(0.06, px)
      - 1.2 * smoothstep(pitch * 0.99, pitch * 1.06, br);
  } else if (grain == 5) {
    vec2 g = vLocal.xy / pitch;
    vec2 c = floor(g), f = smoothstep(0.0, 1.0, g - c);
    ivec2 i = ivec2(c);
    lines = mix(
      mix(chance(i.x, i.y), chance(i.x + 1, i.y), f.x),
      mix(chance(i.x, i.y + 1), chance(i.x + 1, i.y + 1), f.x), f.y) * 2.0 - 1.0;
    lines *= left(pitch, max(length(dx.xy), length(dy.xy)) * 0.8);
  } else if (grain == 6) {
    // On an edge, around the part: turned on a lathe.
    t0 = normalize(cross(n0, vec3(0.0, 0.0, 1.0)) + vec3(1e-4, 0.0, 0.0));
    lines = strokes(vLocal.z / pitch, 0.0, 0, 0) * left(pitch, length(vec2(dx.z, dy.z)));
  }
  t0 = normalize(t0 - n0 * dot(t0, n0) + vec3(1e-5, 0.0, 0.0));
  vec3 t = normalize(turn * t0);
  vec3 b = normalize(cross(n, t));

  // Free space above the point, from the nearest pixels at the same depth.
  vec2 uv = gl_FragCoord.xy / screen;
  vec2 o = texture2D(occlusion, uv).rg;
  float free = o.r;
  if (abs(o.g - vDepth) > 0.12) {
    vec2 px = 1.5 / vec2(textureSize(occlusion, 0));
    float near = 1e3;
    for (int i = 0; i < 4; i++) {
      vec2 s = texture2D(occlusion, uv + px * vec2(i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0)).rg;
      if (abs(s.g - vDepth) < near) { near = abs(s.g - vDepth); free = s.r; }
    }
    if (near > 0.5) free = 1.0;
  }

  // The brush leaves furrows, which spread a reflection sideways: look at the studio through many of them.
  vec3 seen = vec3(0.0);
  if (spread > 0.0) {
    float total = 0.0;
    const int TAPS = 9;
    for (int i = 0; i < TAPS; i++) {
      float x = (float(i) / float(TAPS - 1) * 2.0 - 1.0) * 2.0;
      float w = exp(-0.5 * x * x);
      float a = x * spread + lines * contrast * 0.3;
      vec3 m = normalize(n * cos(a) + b * sin(a));
      seen += w * seenAt(reflect(-v, m), rough + spread * 0.5);
      total += w;
    }
    seen /= total;
    seen *= 1.0 + lines * contrast * 1.25;
    // Bright metal needs dark next to it: the room is dimmed, and the lamps stand out in the brush marks.
    if (kind < 0.5) seen = 0.48 * pow(seen, vec3(0.85)) + 1.15 * rays(n, t, v) * max(1.0 + lines * contrast * 2.8, 0.15);
  } else {
    seen = seenAt(reflect(-v, n), rough) * (1.0 + lines * contrast);
  }
  float facing = clamp(dot(n, v), 0.0, 1.0);
  // White walls light a wide recess well; only a narrow gap goes dark. Metal, which only reflects, darkens sooner.
  free = kind < 0.5 ? smoothstep(0.22, 0.98, free) : smoothstep(0.1, 0.8, free);
  // The main lamp stands to the upper left: walls on that side throw a short shadow.
  float mm = length(dFdx(vView)) / max(length(dx), 1e-6);
  vec2 perMm = vec2(-0.72, 0.69) * mm / max(length(dFdx(vView.xy)), 1e-6) / screen;
  float shade = 0.0;
  // Every pixel looks at other distances, or the shadow would show a step for each.
  float grit = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))) + shot * 0.61803399);
  const float LOOKS = 12.0;
  for (float i = 0.0; i < LOOKS; i++) {
    float t = (i + grit) / LOOKS;
    float far = 0.05 + t * t * 0.75;
    float above = (vDepth - texture2D(occlusion, uv + perMm * far).g) / mm;
    shade += smoothstep(far * 0.9, far * 1.2 + 0.1, above) * (1.0 - smoothstep(3.0, 5.0, above)) / (LOOKS * 0.75);
  }
  free *= 1.0 - 0.7 * min(shade, 1.0) * smoothstep(0.3, 0.8, facing);
  float rim = pow(1.0 - facing, 5.0);
  // A shiny face sees far past a wall that a dull one is shaded by.
  float open = clamp(pow(facing + free, exp2(-16.0 * (rough + spread * 0.4) - 1.0)) - 1.0 + free, 0.0, 1.0);

  vec3 shown;
  if (kind < 0.5) {
    vec3 metal = mix(color, vec3(1.0), rim);
    shown = metal * mix(color * 0.03, seen, pow(mix(open, free, 0.5), 1.6));
  } else if (kind < 1.5) {
    // Ruby: dark by itself, lit where the light that went in comes back from the slopes of the stone and the metal below.
    float slope = length(n0.xy);
    float around = atan(n0.y, n0.x) * 1.4323945;
    int side = int(floor(around));
    float blocks = mix(chance(side, 3), chance(side + 1, 3), smoothstep(0.35, 0.65, fract(around)));
    float glow = 0.1 + 0.9 * smoothstep(0.05, 0.4, slope) * blocks * blocks + 0.35 * dot(n.xy, vec2(0.6, -0.8));
    // Two lamps, small and sharp.
    vec3 back = reflect(-v, n);
    float lamps = smoothstep(0.975, 0.99, dot(back, vec3(0.51, 0.51, 0.69))) + smoothstep(0.985, 0.995, dot(back, vec3(-0.68, 0.42, 0.6)));
    shown = color * max(glow, 0.06) * free + (seen * (0.006 + 0.99 * rim) + vec3(0.75, 0.6, 0.7) * lamps) * open;
  } else if (kind > 3.5) {
    // Lume: a chalky white, with the grains it is made of.
    vec3 around = seenAt(n, 1.2) * 1.75;
    shown = color * around * mix(1.0, sqrt(free), 0.5) * (1.0 + lines * contrast);
  } else if (kind > 2.5) {
    // A dull, grainy coat: its colour from all around, with a faint sheen.
    vec3 around = seenAt(n, 1.2) * 1.75 * (1.0 + lines * contrast);
    shown = color * (around * 0.75 * sqrt(free) + seen * 0.4 * open) + seen * (0.02 + 0.3 * rim) * open;
  } else {
    // Lacquer and print: colour from all around under a thin clear coat.
    vec3 around = seenAt(n, 1.2) * 1.75;
    shown = color * around * sqrt(free) + seen * mix(0.04 + contrast, 1.0, rim) * open * 0.6;
  }
  // At night there is a little moonlight left.
  shown *= exposure * mix(vec3(1.0), vec3(0.06, 0.08, 0.115), night);
  // Rolls off above white instead of clipping, so highlights keep their shape.
  shown = min(shown, mix(shown, 1.0 - exp(-(shown - 0.6) / 0.4) * 0.4, step(0.6, shown)));
  if (kind > 3.5) shown += LUME * night * (1.0 + lines * contrast);
  gl_FragColor = vec4(mix(shown * 12.92, 1.055 * pow(max(shown, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, shown)), 1.0) * fade;
}`;

/** Only what glows by itself, for the light around it. */
export const glowFragment = /* glsl */ `
uniform vec4 finishes[${FINISHES} * 3];
uniform float fade;
flat varying int vFinish;
void main() { gl_FragColor = vec4(vec3(step(3.5, finishes[vFinish * 3].a) * fade), 1.0); }`;
/** That light, added to the picture: a bright seam close by and a faint cloud further out. */
export const haloFragment = /* glsl */ `
uniform sampler2D source;
uniform float night;
varying vec2 vUv;
void main() {
  vec2 s = texture2D(source, vUv).rg;
  gl_FragColor = vec4(${LUME} * (s.r * 0.14 + s.g * 0.34) * night, 0.0);
}`;

/** Copies a picture, \`strength\` strong. */
export const copyFragment = /* glsl */ `
uniform sampler2D source;
uniform float strength;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(source, vUv) * strength; }`;

/** The power on its way: glowing dots, brighter than the metal they pass over. */
export const dotVertex = /* glsl */ `
attribute float bright;
uniform float dot;
varying float vBright;
void main() {
  vBright = bright;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = dot * (0.45 + 0.55 * bright);
}`;
export const dotFragment = /* glsl */ `
uniform float strength;
varying float vBright;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float halo = pow(max(1.0 - r, 0.0), 1.2);
  float core = smoothstep(0.45, 0.25, r);
  float a = max(halo * 0.9, core) * vBright * strength;
  gl_FragColor = vec4(mix(vec3(0.88, 0.2, 0.0), vec3(1.0, 0.97, 0.86), core) * a, a);
}`;
