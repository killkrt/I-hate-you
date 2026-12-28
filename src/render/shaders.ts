export const MAX_LIGHTS = 12;
export const MAX_FLAMES = 16;

// Everything is measured in world units, x to the right and y down, from the
// top left corner of the view.

export const QUAD_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec2 at;
layout(location=2) in vec4 sides;
layout(location=3) in vec4 rect;
layout(location=4) in vec4 a;
layout(location=5) in vec4 b;
uniform vec2 uView;
out vec2 uv, local, pos;
flat out vec4 A, B;
flat out vec3 across;                 // which way its top side points; z: -1 when mirrored
void main(){
  pos = at + sides.xy * corner.x + sides.zw * corner.y;
  uv = rect.xy + rect.zw * corner; local = corner; A = a; B = b;
  float side = sides.x * sides.w - sides.y * sides.z < 0. ? -1. : 1.;
  across = vec3(normalize(sides.xy) * side, side);
  gl_Position = vec4(pos / uView * vec2(2, -2) + vec2(-1, 1), 0, 1);
}`;

// Pass 1: what is where. Colour, relief and air of every pixel; no light yet.
// Everything is multiplied by its coverage, so that edges blend.
export const SPRITE = `#version 300 es
precision highp float;
uniform sampler2D uAtlas, uRelief, uAir;
uniform vec2 uCam;
uniform float uTime;
in vec2 uv, local, pos;
flat in vec4 A, B;
flat in vec3 across;
layout(location=0) out vec4 colour;   // red, green, blue
layout(location=1) out vec4 relief;   // normal x, normal y, light of the sky
layout(location=2) out vec4 air;      // haze, glow, gloss
void main(){
  vec4 c = texture(uAtlas, uv, -.6);               // a little sharper than the texture unit would choose
  if (c.a < .004) discard;
  vec3 r = texture(uRelief, uv, -.6).rgb;
  bool hit = B.z > 1.5;
  float glow = B.y;
  if (B.x > 0.) {
    float n = texture(uAir, local * vec2(.23, .31) + B.w).b * .8 + local.y * .2, left = n - B.x * 1.15;
    if (left < 0.) discard;
    float edge = smoothstep(.10, .0, left);
    c.rgb = mix(c.rgb * smoothstep(0., .3, left), vec3(1., .5, .16) * c.a, edge);
    glow = max(glow, edge);
  }
  if (B.x < -1.) c *= 1. + (B.x + 1.) * smoothstep(.45, .70, local.y); // someone is behind its lower part
  else if (B.x < 0.) {                               // not there yet: see-through, in the colour of the Fire
    c.rgb = mix(c.rgb, vec3(1., .66, .30) * c.a, .6);
    c *= -B.x;
  }
  if (hit) c.rgb = mix(c.rgb, vec3(1., .62, .3) * c.a, .55);
  vec2 n = (r.xy * 2. - 1.) * vec2(across.z, 1);     // turned and mirrored together with the picture
  n = vec2(across.x * n.x - across.y * n.y, across.y * n.x + across.x * n.y);
  float foot = smoothstep(.25, 1., local.y);
  float drift = texture(uAir, vec2((pos.x + uCam.x * B.w) * .0021 + uTime * .0016, pos.y * .006)).g;
  float haze = clamp(A.x + A.y * foot * (.35 + 1.1 * drift), 0., 1.);
  if (A.z < 0.) {                                    // on bare land: the colours of stone in place of those of earth and grass
    float grey = dot(c.rgb, vec3(.34, .5, .16));
    c.rgb = mix(c.rgb, grey * vec3(1.12, 1.22, 1.32), .85);
  }
  colour = vec4(c.rgb * abs(A.z), c.a);
  relief = vec4(n * .5 + .5, r.z, 1.) * c.a;
  float lane = (local.y - .105) / .045;                // the ground is wettest where the Cart rolls
  air = vec4(haze, glow, A.w * (exp(-lane * lane) + .10 * smoothstep(.8, .15, local.y)), 1.) * c.a;
}`;

// Pass 2, small: whatever blocks light, for the shadows.
export const BLOCK = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
in vec2 uv, local, pos;
flat in vec4 A, B;
flat in vec3 across;
out vec4 o;
void main(){ o = vec4(texture(uAtlas, uv).a * mod(B.z, 2.)); }`;

export const FULL_VERTEX = `#version 300 es
layout(location=0) in vec2 corner;
void main(){ gl_Position = vec4(corner * 4. - 1., 0, 1); }`;

// Pass 3, small: how much of the Cart's fire (red) and of the Torch (green)
// gets here, and the fog that lies on the Road (blue).
export const SOFT = `#version 300 es
precision highp float;
uniform sampler2D uBlock, uAir;
uniform vec2 uView, uCam, uRes; uniform vec4 uCart, uTorch; uniform float uTime, uHorizon, uFog;
out vec4 o;
float march(vec2 p, vec4 L, float jitter){
  vec2 d = L.xy - p; float dist = length(d);
  if (dist > L.z || dist < 2.) return 1.;
  const int N = 22;
  float stride = dist / float(N), blocked = 0.;
  for (int i = 0; i < N; i++) {
    vec2 q = (p + d * ((float(i) + jitter) / float(N))) / uView;
    blocked += textureLod(uBlock, vec2(q.x, 1. - q.y), 0.).r;
  }
  return exp(-blocked * stride * .22);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes * uView;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec2 w = vec2(p.x + uCam.x, p.y - uCam.y);
  float above = max(uHorizon + 4. - p.y, 0.), below = max(p.y - uHorizon - 4., 0.);
  float n = texture(uAir, vec2(w.x * .0019 + uTime * .0035, w.y * .0052)).g * .65 + texture(uAir, vec2(w.x * .0047 - uTime * .006, w.y * .011 + .4)).g * .35;
  float fog = uFog * exp(-above / 26. - below / 18.) * smoothstep(.28, .8, n);
  o = vec4(march(p, uCart, j), march(p, uTorch, j), fog, 1.);
}`;

// Pass 4, at screen resolution: the sky, the light and the flames.
export const LIGHT = `#version 300 es
precision highp float;
uniform sampler2D uColour, uRelief, uHaze, uSoft, uAir;
uniform vec2 uRes, uView, uCam;
uniform float uTime, uHorizon, uStars, uHurt, uSmoke, uDay, uClear, uMist, uDrops, uWet, uGust, uFar;
uniform vec2 uBolt;                 // lightning: how bright, x
uniform vec4 uMoon, uSun;           // x, y, radius, strength
uniform vec3 uSunlight;
uniform int uLights, uFlames;
uniform vec4 uLight[${MAX_LIGHTS}];
uniform vec3 uLightColour[${MAX_LIGHTS}];
uniform vec4 uFlame[${MAX_FLAMES}];
uniform float uFlameSeed[${MAX_FLAMES}];
uniform vec3 uSkyTop, uSkyLow, uAmbient, uFogColour;
out vec4 o;
const vec3 MOONLIGHT = vec3(.80, .84, .88);
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

float scatter(vec2 c){ return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }

// A low sun is orange.
vec3 sunColour(){ return mix(vec3(1., .90, .70), vec3(1., .46, .16), smoothstep(.34, .60, uSun.y / uHorizon)); }
// Light in the sky: tight around the moon, wide around the sun even when clouds hide it.
vec3 skyGlow(vec2 p){
  float m = length((p - uMoon.xy) * vec2(1, 1.15)), s = length(p - uSun.xy);
  return MOONLIGHT * ((exp(-m / 17.) * .75 + exp(-m / 58.) * .24) * uMoon.w + exp(-s / 95.) * .34 * uDay)
    + sunColour() * (exp(-s / 12.) * 1.1 + exp(-s / 48.) * .42) * uSun.w;
}

// Two sheets of cloud. Their thin edges catch the moon, their bellies stay dark.
vec3 sky(vec2 p){
  float t = clamp(p.y / uHorizon, 0., 1.);
  vec2 q = vec2((p.x + uCam.x * .035) * .00165 + uTime * .0011, p.y * .0034 + .08);
  vec2 q2 = vec2((p.x + uCam.x * .05) * .0041 + uTime * .0024, p.y * .0078 + .31);
  float wide = texture(uAir, q).r, fine = texture(uAir, q2).r, wisps = texture(uAir, q2 * 2.3 + wide * .10).b;
  float body = wide * .62 + fine * .27 + wisps * .13;
  vec2 to = normalize(mix(uMoon.xy, uSun.xy, uDay) - p + .001);
  float ahead = texture(uAir, q + to * vec2(.011, .022)).r * .62 + texture(uAir, q2 + to * vec2(.014, .028)).r * .27 + wisps * .13;
  float lit = clamp(.5 + (body - ahead) * 3.4, 0., 1.);
  float cover = smoothstep(.30, .60, body - uClear * .27), thick = smoothstep(.42, .80, body - uClear * .10);
  cover *= 1. - .42 * (1. - uDay) * exp(-dot(p - uMoon.xy, p - uMoon.xy) / 130.);
  vec3 glow = skyGlow(p);
  vec3 clear = mix(uSkyTop, uSkyLow, pow(t, 1.3)) * 1.05 + glow * mix(.30, .75, uDay);
  vec2 cell = floor(p / 7.);
  float h = scatter(cell), g = scatter(cell + 71.);
  float star = smoothstep(.34, .0, length(p - (cell + .15 + .7 * vec2(g, fract(g * 57.3))) * 7.)) * step(.62, h);
  clear += vec3(.8, .86, 1.) * star * uStars * (1. - t) * h * h * (.45 + .3 * sin(uTime * (1. + h * 3.) + h * 90.));
  float m = length(p - uMoon.xy) / uMoon.z;
  if (m < 1.1 && uMoon.w > 0.) {
    vec2 face = (p - uMoon.xy) / uMoon.z;
    float seas = texture(uAir, face * .10 + .37).r * .65 + texture(uAir, face * .21 + .1).b * .35;
    seas = smoothstep(.25, .75, seas);
    clear = mix(clear, vec3(1.0, .97, .89) * (.42 + .62 * seas) * (1. - .28 * m * m), smoothstep(1.03, .95, m) * min(1., uMoon.w * 1.2));
  }
  float shape = lit * (1. - .62 * thick) + .14 * wisps;
  vec3 cloud = mix(uSkyTop, uSkyLow, .25 + .6 * t + .3 * uClear) * mix(mix(.30, .75, uClear), 1.5, shape) + uSunlight * .10 * shape;
  cloud += glow * (.05 + .95 * lit * lit) * (1. - .8 * thick);
  // the sun itself: too bright to have an edge, and it burns through thin cloud
  float s = length(p - uSun.xy) / uSun.z;
  vec3 sun = sunColour() * (14. * exp(-s * s * 2.2) + 1.6 * exp(-s * 1.1)) * uSun.w * (1. - .75 * cover * thick);
  return mix(clear, cloud, cover * .94) + sun;
}

// Tongues of fire: noise that rises and tears apart, inside a soft envelope.
// F = x, y of the base, height, half width.
vec4 fire(vec2 p, vec4 F, float seed){
  float H = F.z, W = F.w;
  vec2 s = vec2(p.x - F.x, F.y - p.y);
  if (s.y < -W * .5 || s.y > H * 1.75 || abs(s.x) > W * 1.5 + H * (.3 + .5 * uGust)) return vec4(0.);
  float y = max(s.y, 0.) / H, t = uTime, k = 1. / (14. + H * .55);
  float sway = (texture(uAir, vec2(seed * .37, s.y * k * .10 - t * .16)).g - .5) * (.16 + .5 * y) * H * .55 * min(1., y * 2.2);
  sway -= uGust * H * .34 * y * min(1., y * 2.);         // the wind of a Rain lays it down
  vec2 q = vec2(s.x - sway, s.y) * k;
  vec2 bend = vec2(texture(uAir, vec2(q.x * .21 + seed, q.y * .13 - t * .19)).g, texture(uAir, vec2(q.x * .23 - seed, q.y * .15 - t * .23)).g) - .5;
  q += bend * (.35 + 1.1 * y);
  float big = texture(uAir, vec2(q.x * .30 + seed * .7, q.y * .105 - t * .21)).r;
  big = mix(big, .5, .7 * smoothstep(6., 3.5, W));       // small flames keep their length: the Torch is read by it
  float mid = texture(uAir, vec2(q.x * .62 + seed * .3, q.y * .20 - t * .36)).b;
  float small = texture(uAir, vec2(q.x * 1.5, q.y * .55 - t * .62)).b;
  float x = (s.x - sway) / W;
  float wide = mix(1.05, .24, smoothstep(0., 1.15, y));
  float lat = 1. - pow(abs(x) / wide, 2.);
  float tall = 1. - y / (.62 + .85 * big);
  float heat = min(lat * 1.1, 1.) * .55 + tall * .62 + (big - .5) * .55 + (mid - .5) * .55 * (.5 + y) + (small - .5) * .22 - .42;
  heat *= smoothstep(-W * .25, W * .45, s.y - W * .30 * x * x + W * .08 + (mid - .5) * W * .35) * smoothstep(1.7, 1.0, y) * smoothstep(1.45, .9, abs(x));
  heat = clamp(heat * mix(1.12, 1.38, smoothstep(2., 7., W)), 0., 1.);
  vec3 c = vec3(1.7 * smoothstep(0., .45, heat), 1.02 * pow(heat, 1.75), .50 * pow(heat, 4.2));
  return vec4(c * smoothstep(0., .16, heat), smoothstep(.0, .5, heat) * .9);
}
// The smoke of the Cart, red where the fire still lights it.
vec4 smoke(vec2 p, vec4 F){
  float up = (F.y - p.y) - F.z * .55, H = F.z;
  if (up < 0. || up > H * 3.6 || abs(p.x - F.x) > H * (1.6 + 2.4 * uGust) + F.w) return vec4(0.);
  float y = up / (H * 3.), t = uTime;
  float sway = (texture(uAir, vec2(.13, up * .0035 - t * .035)).g - .5) * up * .75 - up * .06 - uGust * up * .55;
  float x = (p.x - F.x - sway) / (F.w * .75 + up * .26);
  float n = texture(uAir, vec2((p.x - sway) * .011, p.y * .0068 + t * .085)).r * .6 + texture(uAir, vec2((p.x - sway) * .026 + .4, p.y * .017 + t * .16)).b * .4;
  float d = exp(-x * x * 1.4) * smoothstep(.30, .72, n) * smoothstep(0., .12, y) * (1. - smoothstep(.3, 1.15, y));
  vec3 warm = vec3(.30, .105, .042) * exp(-y * 3.4) + uFogColour * .9;
  return vec4(warm, min(d * .78 * uSmoke, .92));
}

void main(){
  vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), p = fc / uRes * uView, st = gl_FragCoord.xy / uRes;
  vec4 colour = texture(uColour, st), soft = texture(uSoft, st);
  float cover = colour.a;
  vec2 w = vec2(p.x + uCam.x, p.y - uCam.y);

  vec3 mist = uFogColour * (1. + 1.6 * skyGlow(p) * (1. - .7 * uDay));
  vec3 back = mix(cover > .998 ? vec3(0.) : sky(p), mist, smoothstep(uHorizon * .62, uHorizon, p.y) * .9 * uMist);
  if (uDrops > 0.) {                                  // far away the Rain is a veil that sways
    float veil = texture(uAir, vec2((p.x + uCam.x * .3 + p.y * .16) * .031, p.y * .0022 - uTime * .62)).b * .6 + texture(uAir, vec2((p.x + uCam.x * .15 + p.y * .16) * .013 - uTime * .02, p.y * .0016 - uTime * .36)).b * .4;
    back = mix(back, mist * 1.25, uDrops * .30 * smoothstep(.36, .80, veil));
  }
  if (uBolt.x > 0.) {                                 // a lightning on the horizon: the clouds around it light up
    float down = p.y / uHorizon, bend = texture(uAir, vec2(uBolt.y * .013, p.y * .0026)).b * 40. + texture(uAir, vec2(uBolt.y * .021, p.y * .013)).b * 9. - 24.;
    float off = abs(p.x - uBolt.y - bend), line = exp(-off * off * 1.6) * 5. + exp(-off / 5.) * .5;
    vec2 to = (p - vec2(uBolt.y, uHorizon * .35)) * vec2(.8, 1.);
    back += vec3(.62, .72, .95) * uBolt.x * smoothstep(.97, .88, p.y / uView.y) * (exp(-dot(to, to) / 9000.) * .55 + .07 + line * smoothstep(.06, .2, down) * smoothstep(1.02, .9, down));
  }
  vec3 air = vec3(0.), col = back;
  float seenCart = soft.r, seenTorch = soft.g;

  vec3 lit = vec3(0.), shine = vec3(0.);
  vec3 N = vec3(0, 0, 1); vec4 haze = vec4(0.); float away = 0.; vec3 rel = vec3(.5);
  if (cover > .002) {
    rel = texture(uRelief, st).rgb / cover; haze = texture(uHaze, st) / cover;
    away = haze.r;
    haze.r *= mix(.28, 1., uMist);
    N.xy = rel.xy * 2. - 1.;
    N.z = sqrt(max(.02, 1. - dot(N.xy, N.xy)));
    N = normalize(N);
  }
  float wet = haze.b > .02 ? haze.b * smoothstep(.62, .92, texture(uAir, vec2(w.x * .021, w.y * .15)).b) * (.35 + .65 * smoothstep(.35, .75, texture(uAir, w * vec2(.05, .21)).r)) : 0.;
  float soaked = 0., pool = 0.;
  if (uWet > 0. && haze.b > .004) {                   // under the Rain the whole Road shines, more where water gathers
    soaked = uWet * smoothstep(.004, .10, haze.b);
    pool = smoothstep(.42, .66, texture(uAir, vec2(w.x * .009, w.y * .06)).r * .6 + texture(uAir, vec2(w.x * .03, w.y * .19)).b * .4);
    float shiver = .75 + .5 * texture(uAir, vec2(w.x * .05, w.y * .42 - uTime * .5)).b;
    wet = max(wet, soaked * shiver * (.12 + .5 * smoothstep(.05, .5, haze.b)) * (.35 + .9 * pool));
  }
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLights) break;
    vec2 d = uLight[i].xy - p; float r = uLight[i].z, l = length(d);
    float f = clamp(1. - l / r, 0., 1.);
    if (f <= 0.) continue;
    f *= f;
    float vis = i == 0 ? seenCart : (i == 1 ? seenTorch : 1.);
    float close = f * f * (1. + .35 * exp(-l / (r * .16)));
    float facing = max(dot(N, normalize(vec3(d, r * .22))), 0.);
    lit += uLightColour[i] * (f * .055 + (close * .55 + f * .50) * facing * (.35 + .65 * facing)) * vis;
    shine += uLightColour[i] * f * vis * exp(-pow(d.x / (7. + abs(d.y) * .22), 2.)) * step(d.y, 0.);
    air += uLightColour[i] * f * f * (.4 + .6 * vis);
  }
  if (cover > .002) {
    vec3 alb = pow(colour.rgb / cover, vec3(2.2));
    float open = rel.z / .55, near = (1. - haze.r); near *= near;
    float rim = max(dot(N, normalize(vec3((uMoon.xy - p) * .012, .25))), 0.);
    // the sun stands behind the land, but high enough to reach the side that is seen
    float sunny = .75 * max(dot(N, normalize(vec3((uSun.xy - p) * vec2(.012, .012) - vec2(0., .5), .8))), 0.);
    vec3 c = alb * (uAmbient * open * (.75 + .5 * max(-N.y, 0.)) + MOONLIGHT * uMoon.w * rim * rim * open * .16 + uSunlight * sunColour() * sunny * open + lit * near * (.45 + .55 * open));
    c += shine * wet * near * .34 + MOONLIGHT * uMoon.w * wet * .035;
    if (soaked > 0.) c = c * (1. - .26 * soaked) + mix(uSkyLow, uSkyTop, .7) * wet * pool * .15; // wet earth is darker, and its pools mirror the sky
    if (uBolt.x > 0.) c += alb * open * vec3(.62, .72, .95) * uBolt.x * .5;
    c = mix(c, mist, haze.r);
    c += alb * haze.g * 3.2;
    col = mix(back, c, cover);
  }
  if (uFar > 0.) {                                    // the Rain in the distance: a front that crosses the horizon from the right, with dry sky ahead of it
    float depth = mix(1., away, cover), down = p.y / uHorizon, slant = p.x + uCam.x * .2 + p.y * .32;
    float ragged = texture(uAir, vec2(slant * .0031, uTime * .006)).r * .22, front = 1.12 - 1.52 * uFar + (1. - depth) * .22 + ragged;
    float behind = smoothstep(0., .16, slant / uView.x - uCam.x * .2 / uView.x - .10 - front);
    float tall = smoothstep(.0, .30, down - mix(.30, -.35, smoothstep(.75, 1., uFar)));   // far away it hangs below the clouds
    float shafts = texture(uAir, vec2(slant * .0052, p.y * .0007 - uTime * .035)).r * .6 + texture(uAir, vec2(slant * .024, p.y * .0018 - uTime * .22)).b * .4;
    float curtain = behind * tall * smoothstep(.22, .42, depth) * smoothstep(.97, .88, p.y / uView.y) * (.55 + .6 * smoothstep(.3, .7, shafts)) * (1. - .45 * uDrops);
    col = mix(col, uFogColour * mix(1.7, .34, uDay) * (.75 + .5 * shafts) + vec3(.62, .72, .95) * uBolt.x * .10, min(curtain, .9));
  }
  float fog = clamp(soft.b * mix(1., .05 + 1.5 * haze.r, cover), 0., .85);
  col = mix(col, mist * 1.3 + air * .26, fog);
  col += air * (.010 + .035 * soft.b * mix(1., haze.r, cover));

  if (uFlames > 0 && uSmoke > 0.) { vec4 s = smoke(p, uFlame[0]); col = col * (1. - s.a) + s.rgb * s.a; }
  for (int i = 0; i < ${MAX_FLAMES}; i++) {
    if (i >= uFlames) break;
    vec4 f = fire(p, uFlame[i], uFlameSeed[i]);
    col = col * (1. - f.a) + f.rgb;
  }
  // a filmic curve: deep blacks, soft highlights
  col = max(col, 0.) * 1.15;
  col = (col * (2.51 * col + .03)) / (col * (2.43 * col + .59) + .14);
  col = pow(clamp(col, 0., 1.), vec3(1. / 2.2));
  vec2 v = (fc / uRes - .5) * vec2(1., 1.05);
  col *= 1. - .95 * pow(dot(v, v), 1.25) * 1.6;
  col = mix(col, vec3(.32, .02, .01), uHurt * smoothstep(.08, .5, dot(v, v)));
  col += (hash(fc + fract(uTime) * 61.) - .5) * .014;     // a little grain, which also hides banding
  o = vec4(col, 1.);
}`;

// Pass 5: sparks, smoke, numbers and signs, on top of everything.
export const OVERLAY = `#version 300 es
precision highp float;
uniform sampler2D uGlyphs;
in vec2 uv, local, pos;
flat in vec4 A, B;
flat in vec3 across;
out vec4 o;
void main(){ float a = texture(uGlyphs, uv).a; o = vec4(A.rgb * A.a, A.a * B.x) * a; }`;
