import type { Pictures } from './art.ts';
import { STRIDE, type Batch } from './batch.ts';
import type { Look } from './look.ts';
import { BLOCK, FULL_VERTEX, LIGHT, MAX_FLAMES, MAX_LIGHTS, OVERLAY, QUAD_VERTEX, SOFT, SPRITE } from './shaders.ts';

/** Lights and flames of one frame. The first two lights cast shadows: Cart, then Torch. The first flame smokes. */
export class FireList {
  readonly lights = new Float32Array(MAX_LIGHTS * 4);
  readonly colours = new Float32Array(MAX_LIGHTS * 3);
  readonly flames = new Float32Array(MAX_FLAMES * 4);
  readonly seeds = new Float32Array(MAX_FLAMES).map((_, i) => i * 0.317 + 0.11);
  lightCount = 0;
  flameCount = 0;

  /** The Cart and the Torch keep the first places even when they are out. */
  clear(): void { this.lights.fill(0); this.colours.fill(0); this.flames.fill(0); this.lightCount = 2; this.flameCount = 1; }
  light(x: number, y: number, radius: number, r: number, g: number, b: number): void {
    if (this.lightCount >= MAX_LIGHTS) return;
    this.setLight(this.lightCount++, x, y, radius, r, g, b);
  }
  setLight(i: number, x: number, y: number, radius: number, r: number, g: number, b: number): void {
    this.lights.set([x, y, radius, 0], i * 4);
    this.colours.set([r, g, b], i * 3);
  }
  /** `seed` gives a flame its own way of moving: things that come and go need one, or their flames would jump. */
  flame(x: number, y: number, height: number, halfWidth: number, seed = this.flameCount * 0.317 + 0.11): void {
    if (this.flameCount >= MAX_FLAMES || height < 1) return;
    this.seeds[this.flameCount] = seed;
    this.setFlame(this.flameCount++, x, y, height, halfWidth);
  }
  /** The light that reaches a small thing in the air, such as a drop. Shadows are left out. */
  reaching(x: number, y: number): [r: number, g: number, b: number] {
    const { lights, colours } = this, sum: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < this.lightCount; i++) {
      const radius = lights[i * 4 + 2], away = Math.hypot(lights[i * 4] - x, lights[i * 4 + 1] - y);
      if (away >= radius) continue;
      const f = (1 - away / radius) ** 2;
      for (let c = 0; c < 3; c++) sum[c] += colours[i * 3 + c] * f;
    }
    return sum;
  }
  setFlame(i: number, x: number, y: number, height: number, halfWidth: number): void { this.flames.set([x, y, height, halfWidth], i * 4); }
}

/** What part of the world is on screen, in world units. */
export interface View { w: number; h: number; horizon: number; camX: number; camY: number }
export interface FrameSettings { time: number; hurt: number; fog: number; smoke: number; drops: number; wet: number; gust: number; far: number; bolt: readonly [power: number, x: number]; look: Look; moon: readonly [x: number, y: number, radius: number]; sun: readonly [x: number, y: number, radius: number] }

interface Program { program: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Target { buffer: WebGLFramebuffer; textures: WebGLTexture[]; w: number; h: number }

const SMALL = 1.5; // pixels per world unit for shadows and fog, which are soft anyway

export class Gpu {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly pictures: Pictures;
  private readonly glyphs: HTMLCanvasElement;
  private programs!: Record<'sprite' | 'block' | 'soft' | 'light' | 'overlay', Program>;
  private art!: { atlas: WebGLTexture; relief: WebGLTexture; air: WebGLTexture; glyphs: WebGLTexture };
  private scene!: Target;
  private block!: Target;
  private soft!: Target;
  private quads!: WebGLBuffer;
  private lost = false;

  constructor(canvas: HTMLCanvasElement, pictures: Pictures, glyphs: HTMLCanvasElement) {
    this.canvas = canvas;
    this.pictures = pictures;
    this.glyphs = glyphs;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This game needs WebGL 2.');
    this.gl = gl;
    this.setup();
    // Phones drop the context when the page has been in the background for a while.
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.resize(this.soft.w / SMALL, this.soft.h / SMALL); });
  }

  private setup(): void {
    const gl = this.gl;
    this.programs = {
      sprite: this.build(QUAD_VERTEX, SPRITE), block: this.build(QUAD_VERTEX, BLOCK), soft: this.build(FULL_VERTEX, SOFT),
      light: this.build(FULL_VERTEX, LIGHT), overlay: this.build(QUAD_VERTEX, OVERLAY),
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.quads = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quads);
    let offset = 0;
    [2, 4, 4, 4, 4].forEach((size, i) => {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
      gl.vertexAttribDivisor(i + 1, 1);
      offset += size;
    });
    this.art = {
      atlas: this.picture(this.pictures.atlas), relief: this.picture(this.pictures.relief),
      air: this.picture(this.pictures.air, gl.REPEAT), glyphs: this.picture(this.glyphs),
    };
    this.scene = this.target(3);
    this.block = this.target(1);
    this.soft = this.target(1);
  }

  private build(vertex: string, fragment: string): Program {
    const gl = this.gl, program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader error');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program) ?? 'link error');
    const u: Program['u'] = {}, count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0;
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(program, i)!.name.replace('[0]', '');
      u[name] = gl.getUniformLocation(program, name);
    }
    return { program, u };
  }

  private texture(filter: number, wrap: number): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  }

  private picture(source: ImageBitmap | HTMLCanvasElement, wrap: number = this.gl.CLAMP_TO_EDGE): WebGLTexture {
    const gl = this.gl, t = this.texture(gl.LINEAR, wrap);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (wrap === gl.CLAMP_TO_EDGE) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 2); // neighbours in the atlas must not mix
    return t;
  }

  private target(count: number): Target {
    const gl = this.gl;
    return { buffer: gl.createFramebuffer()!, textures: Array.from({ length: count }, () => this.texture(count > 1 ? gl.NEAREST : gl.LINEAR, gl.CLAMP_TO_EDGE)), w: 0, h: 0 };
  }

  private fit(target: Target, w: number, h: number): void {
    const gl = this.gl;
    target.w = Math.max(1, Math.round(w));
    target.h = Math.max(1, Math.round(h));
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    target.textures.forEach((t, i) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, target.w, target.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    });
    gl.drawBuffers(target.textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  }

  /** w and h are the size of the view in world units; the canvas size decides the resolution. */
  resize(w: number, h: number): void {
    this.fit(this.scene, this.canvas.width, this.canvas.height);
    this.fit(this.block, w * SMALL, h * SMALL);
    this.fit(this.soft, w * SMALL, h * SMALL);
  }

  private use(p: Program, target: Target | null, textures: Record<string, WebGLTexture>): Program['u'] {
    const gl = this.gl;
    gl.useProgram(p.program);
    Object.entries(textures).forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(p.u[name], i);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.buffer ?? null);
    gl.viewport(0, 0, target?.w ?? this.canvas.width, target?.h ?? this.canvas.height);
    return p.u;
  }

  private quadsOf(batch: Batch): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quads);
    gl.bufferData(gl.ARRAY_BUFFER, batch.data.subarray(0, batch.count * STRIDE), gl.DYNAMIC_DRAW);
  }

  draw(sprites: Batch, overlay: Batch, fires: FireList, view: View, f: FrameSettings): void {
    if (this.lost) return;
    const { gl, art, programs } = this, time = f.time % 3600, look = f.look;
    for (let i = 0; i < 5; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); } // some are about to be drawn into

    this.quadsOf(sprites);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    let u = this.use(programs.sprite, this.scene, { uAtlas: art.atlas, uRelief: art.relief, uAir: art.air });
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uView, view.w, view.h);
    gl.uniform2f(u.uCam, view.camX, view.camY);
    gl.uniform1f(u.uTime, time);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sprites.count);

    gl.blendEquation(gl.MAX);
    u = this.use(programs.block, this.block, { uAtlas: art.atlas });
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uView, view.w, view.h);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sprites.count);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);

    u = this.use(programs.soft, this.soft, { uBlock: this.block.textures[0], uAir: art.air });
    gl.uniform2f(u.uRes, this.soft.w, this.soft.h);
    gl.uniform2f(u.uView, view.w, view.h);
    gl.uniform2f(u.uCam, view.camX, view.camY);
    gl.uniform4fv(u.uCart, fires.lights.subarray(0, 4));
    gl.uniform4fv(u.uTorch, fires.lights.subarray(4, 8));
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uHorizon, view.horizon);
    gl.uniform1f(u.uFog, f.fog);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    const [colour, relief, haze] = this.scene.textures;
    u = this.use(programs.light, null, { uColour: colour, uRelief: relief, uHaze: haze, uSoft: this.soft.textures[0], uAir: art.air });
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uView, view.w, view.h);
    gl.uniform2f(u.uCam, view.camX, view.camY);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uHorizon, view.horizon);
    gl.uniform1f(u.uStars, look.stars[0]);
    gl.uniform4f(u.uSun, f.sun[0], f.sun[1], f.sun[2], look.disc[0]);
    gl.uniform3fv(u.uSunlight, look.sunlight);
    gl.uniform1f(u.uDay, look.day[0]);
    gl.uniform1f(u.uClear, look.clear[0]);
    gl.uniform1f(u.uMist, look.mist[0]);
    gl.uniform1f(u.uHurt, f.hurt);
    gl.uniform1f(u.uSmoke, f.smoke);
    gl.uniform1f(u.uDrops, f.drops);
    gl.uniform1f(u.uWet, f.wet);
    gl.uniform1f(u.uGust, f.gust);
    gl.uniform1f(u.uFar, f.far);
    gl.uniform2f(u.uBolt, f.bolt[0], f.bolt[1]);
    gl.uniform4f(u.uMoon, f.moon[0], f.moon[1], f.moon[2], look.moon[0]);
    gl.uniform1i(u.uLights, fires.lightCount);
    gl.uniform4fv(u.uLight, fires.lights);
    gl.uniform3fv(u.uLightColour, fires.colours);
    gl.uniform1i(u.uFlames, fires.flameCount);
    gl.uniform4fv(u.uFlame, fires.flames);
    gl.uniform1fv(u.uFlameSeed, fires.seeds);
    gl.uniform3fv(u.uSkyTop, look.top);
    gl.uniform3fv(u.uSkyLow, look.low);
    gl.uniform3fv(u.uAmbient, look.ambient);
    gl.uniform3fv(u.uFogColour, look.fog);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (!overlay.count) return;
    this.quadsOf(overlay);
    gl.enable(gl.BLEND);
    u = this.use(programs.overlay, null, { uGlyphs: art.glyphs });
    gl.uniform2f(u.uView, view.w, view.h);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, overlay.count);
    gl.disable(gl.BLEND);
  }
}
