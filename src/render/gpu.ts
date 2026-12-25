import type { PixelBuffer } from './buffer.ts';
import type { Look } from './look.ts';
import { LIGHT, MAX_FLAMES, MAX_LIGHTS, SOFT, VERTEX } from './shaders.ts';

/** Lights and flames of one frame, in virtual pixels. The first two lights cast shadows: Cart, then Torch. */
export class FireList {
  readonly lights = new Float32Array(MAX_LIGHTS * 4);
  readonly colours = new Float32Array(MAX_LIGHTS * 3);
  readonly flames = new Float32Array(MAX_FLAMES * 4);
  lightCount = 0;
  flameCount = 0;

  clear(): void { this.lightCount = 0; this.flameCount = 0; }
  light(x: number, y: number, radius: number, r: number, g: number, b: number): void {
    if (this.lightCount >= MAX_LIGHTS) return;
    this.lights.set([x, y, radius, 0], this.lightCount * 4);
    this.colours.set([r, g, b], this.lightCount * 3);
    this.lightCount++;
  }
  flame(x: number, y: number, height: number, halfWidth: number): void {
    if (this.flameCount >= MAX_FLAMES || height < 1) return;
    this.flames.set([x, y, height, halfWidth], this.flameCount * 4);
    this.flameCount++;
  }
}

export interface FrameSettings { time: number; camX: number; camY: number; horizon: number; hurt: number; fog: number; look: Look }

interface Program { program: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }

export class Gpu {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private soft!: Program;
  private light!: Program;
  private textures!: { albedo: WebGLTexture; data: WebGLTexture; soft: WebGLTexture };
  private softTarget!: WebGLFramebuffer;
  private w = 0;
  private h = 0;
  private lost = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This game needs WebGL 2.');
    this.gl = gl;
    this.setup();
    // Phones drop the context when the page has been in the background for a while.
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.resize(this.w, this.h); });
  }

  private setup(): void {
    const gl = this.gl;
    this.soft = this.build(SOFT);
    this.light = this.build(LIGHT);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.textures = { albedo: this.texture(gl.NEAREST), data: this.texture(gl.NEAREST), soft: this.texture(gl.LINEAR) };
    this.softTarget = gl.createFramebuffer()!;
  }

  private build(fragment: string): Program {
    const gl = this.gl, program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader error');
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'a');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program) ?? 'link error');
    const u: Program['u'] = {}, count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0;
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(program, i)!.name.replace('[0]', '');
      u[name] = gl.getUniformLocation(program, name);
    }
    return { program, u };
  }

  private texture(filter: number): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** w and h are virtual pixels; the canvas size decides the screen resolution. */
  resize(w: number, h: number): void {
    const gl = this.gl;
    this.w = w;
    this.h = h;
    for (const t of Object.values(this.textures)) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.softTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textures.soft, 0);
  }

  draw(picture: PixelBuffer, fires: FireList, f: FrameSettings): void {
    if (this.lost) return;
    const { gl, w, h, canvas } = this, time = f.time % 3600;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.albedo);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, picture.albedo);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.data);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, picture.data);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null); // it is about to be drawn into
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.softTarget);
    gl.viewport(0, 0, w, h);
    let u = this.soft.u;
    gl.useProgram(this.soft.program);
    gl.uniform1i(u.uAlbedo, 0);
    gl.uniform2f(u.uSize, w, h);
    gl.uniform2f(u.uCam, f.camX, f.camY);
    gl.uniform4fv(u.uCart, fires.lights.subarray(0, 4));
    gl.uniform4fv(u.uTorch, fires.lights.subarray(4, 8));
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uHorizon, f.horizon);
    gl.uniform1f(u.uFog, f.fog);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.soft);
    u = this.light.u;
    const look = f.look, brightness = (look.ambient[0] + look.ambient[1] + look.ambient[2]) / 3;
    gl.useProgram(this.light.program);
    gl.uniform1i(u.uAlbedo, 0);
    gl.uniform1i(u.uData, 1);
    gl.uniform1i(u.uSoft, 2);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform2f(u.uSize, w, h);
    gl.uniform1f(u.uScale, canvas.height / h);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uHorizon, f.horizon);
    gl.uniform1f(u.uStars, look.stars[0]);
    gl.uniform1f(u.uGlow, Math.min(1, Math.max(0.3, 1.12 - brightness * 0.8)));
    gl.uniform1f(u.uHurt, f.hurt);
    gl.uniform1i(u.uLights, fires.lightCount);
    gl.uniform4fv(u.uLight, fires.lights);
    gl.uniform3fv(u.uLightColour, fires.colours);
    gl.uniform1i(u.uFlames, fires.flameCount);
    gl.uniform4fv(u.uFlame, fires.flames);
    gl.uniform3fv(u.uSkyTop, look.top);
    gl.uniform3fv(u.uSkyLow, look.low);
    gl.uniform3fv(u.uAmbient, look.ambient);
    gl.uniform3fv(u.uFogColour, look.fog);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
