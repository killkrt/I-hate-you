export const MAX_LIGHTS = 12;
export const MAX_FLAMES = 8;

export const VERTEX = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }`;

// Pass 1, one pixel per virtual pixel: everything that is soft anyway, so that
// phones do not pay for it at full resolution.
// red, green: how much of the Cart's fire and of the Torch gets here through
// whatever blocks light. blue: fog. alpha: clouds.
export const SOFT = `#version 300 es
precision highp float;
uniform sampler2D uAlbedo; uniform vec2 uSize, uCam; uniform vec4 uCart, uTorch; uniform float uTime, uHorizon, uFog;
out vec4 o;
${NOISE}
float march(vec2 p, vec4 L, float jitter){
  vec2 d = L.xy - p; float dist = length(d);
  if (dist > L.z) return 0.;
  if (dist < 3.5) return 1.;
  vec2 dir = d / dist;
  const int N = 26;
  float stride = (dist - 3.) / float(N), blocked = 0.;
  for (int i = 0; i < N; i++) blocked += texture(uAlbedo, (p + dir * (1.3 + (float(i) + jitter) * stride)) / uSize).a;
  return exp(-blocked * stride * 0.3);
}
void main(){
  vec2 p = gl_FragCoord.xy; float j = hash(p);
  vec2 w = vec2(p.x + uCam.x, p.y - uCam.y);                 // fog belongs to the Road, not to the screen
  float up = max(uHorizon - p.y, 0.);
  float n = fbm(vec2(w.x * .011 + uTime * .022, w.y * .03 - uTime * .004)) * .7
          + fbm(vec2(w.x * .034 - uTime * .04, w.y * .07) + 7.) * .3;
  float fog = uFog * exp(-up / (uSize.y * .2)) * smoothstep(.22, .75, n);
  float cloud = smoothstep(.42, .78, fbm(vec2((p.x + uCam.x * .05) * .007 + uTime * .006, p.y * .028)));
  o = vec4(march(p, uCart, j), march(p, uTorch, fract(j + .37)), fog, cloud);
}`;

// Pass 2, at screen resolution: light the virtual pixels and draw the flames.
export const LIGHT = `#version 300 es
precision highp float;
uniform sampler2D uAlbedo, uData, uSoft;
uniform vec2 uRes, uSize;
uniform float uScale, uTime, uHorizon, uStars, uGlow, uHurt;
uniform int uLights, uFlames;
uniform vec4 uLight[${MAX_LIGHTS}];
uniform vec3 uLightColour[${MAX_LIGHTS}];
uniform vec4 uFlame[${MAX_FLAMES}];
uniform vec3 uSkyTop, uSkyLow, uAmbient, uFogColour;
out vec4 o;
${NOISE}
vec3 sky(vec2 p, vec2 cell, float cloud){
  float t = clamp(p.y / (uHorizon * .82), 0., 1.);
  vec3 c = mix(uSkyTop, uSkyLow, pow(t, 1.4));
  c = mix(c, c * .5 + uSkyLow * .12, cloud * .65);
  float h = hash(cell);
  float star = step(.9972, h) * (.55 + .45 * sin(uTime * (1. + h * 3.) + h * 90.));
  return c + vec3(.8, .86, 1.) * star * uStars * (1. - t) * (1. - cloud);
}
// A turbulent, rising noise field inside a soft envelope; colour follows heat.
// F = x, y of the base, height, half width, in virtual pixels.
vec4 fire(vec2 p, vec4 F, float seed, float t){
  float H = F.z, asp = F.w / F.z;
  vec2 s = vec2(p.x - F.x, F.y - p.y) / H;
  float reach = asp * 2.2 + .35;
  if (s.y < -.08 || s.y > 1.7 || abs(s.x) > reach) return vec4(0.);
  float y = max(s.y, 0.), tt = t * 1.5;
  float sway = (vnoise(vec2(s.y * 1.2 - tt * .8, seed * 3.)) - .5) * .45 * y;
  vec2 w = vec2(fbm(vec2(s.x * 3. + seed, s.y * 2. - tt * 1.4)), fbm(vec2(s.x * 3. + seed + 5.2, s.y * 2. - tt * 1.6 + 1.3))) - .5;
  vec2 u = s + w * (.10 + .30 * y); u.x -= sway;
  float n = fbm(vec2(u.x * 5.5 + seed, u.y * 2.4 - tt * 2.4));
  float n2 = vnoise(vec2(u.x * 16., u.y * 7. - tt * 5.));
  float hw = asp * (1. - .7 * smoothstep(0., 1., y)) + .02;
  float tall = .7 + .65 * vnoise(vec2(u.x / asp * 1.6 + seed, tt * .9));
  float body = clamp(1. - (u.x * u.x) / (hw * hw), 0., 1.) * clamp(1. - y / tall, 0., 1.);
  float hw2 = asp * (1.3 - .65 * y) + .05;
  float lat = clamp(1. - (u.x * u.x) / (hw2 * hw2), 0., 1.);
  float core = clamp(body * 1.25 + (n - .5) * (.3 + .9 * y) + (n2 - .5) * .16, 0., 1.);
  core *= lat * smoothstep(-.08, .03, s.y) * smoothstep(1.5, .7, y);
  float heat = core * (.6 + .55 * n);
  vec3 c = vec3(1.5 * pow(heat, .8), 1.25 * pow(heat, 1.9), 1.1 * pow(heat, 4.5));
  return vec4(c, smoothstep(0., .5, core) * .85);
}
void main(){
  vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = fc / uScale, cell = floor(p) + .5;
  ivec2 ip = ivec2(clamp(floor(p), vec2(0.), uSize - 1.));
  vec4 alb = texelFetch(uAlbedo, ip, 0), dat = texelFetch(uData, ip, 0), soft = texture(uSoft, p / uSize);
  float depth = dat.b;
  bool isSky = depth > .995;
  vec2 seen = .2 + .8 * soft.rg;

  vec3 N = normalize(vec3((dat.rg - .5) * 2., .55)), lit = vec3(0.), air = vec3(0.);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLights) break;
    vec2 d = uLight[i].xy - p; float r = uLight[i].z;
    float f = clamp(1. - length(d) / r, 0., 1.); f *= f;
    if (f <= 0.) continue;
    float vis = i == 0 ? seen.r : (i == 1 ? seen.g : 1.);
    float facing = clamp(dot(N, normalize(vec3(d, r * .35))), 0., 1.);
    lit += uLightColour[i] * f * mix(.22, 1.2, facing) * vis;
    air += uLightColour[i] * f * f * vis;
  }
  air *= uGlow;

  vec3 col;
  if (isSky) col = sky(p, cell, soft.a);
  else {
    float near = (1. - depth); near *= near;
    col = alb.rgb * (uAmbient + lit * near);
    col = mix(col, uSkyLow * .5, depth * .86);
    col += alb.rgb * dat.a * 2.6;
  }
  col = mix(col, uFogColour + air * 1.3, clamp(soft.b * (isSky ? 1. : .3 + .9 * depth), 0., .92));
  col += air * (.07 + .25 * soft.b);
  col = 1. - exp(-col * 1.25);

  for (int i = 0; i < ${MAX_FLAMES}; i++) {
    if (i >= uFlames) break;
    vec4 fl = fire(p, uFlame[i], float(i) * 3.1, uTime);
    col = min(col * (1. - fl.a) + fl.rgb, 1.);
  }
  vec2 uv = fc / uRes - .5;
  col *= 1. - .55 * dot(uv, uv);
  col = mix(col, vec3(.35, .02, .01), uHurt * smoothstep(.1, .5, dot(uv, uv)));
  col += (hash(fc + fract(uTime)) - .5) / 255.;
  o = vec4(col, 1.);
}`;
