// Independent WebGL 2 implementation of a grid-based stable-fluid solver.
// Reference for the visual concept: Pavel Dobryakov's WebGL Fluid Simulation (MIT).
// The velocity field is measured in simulation cells per second. No particle system is used.
export const fluidQuality = [
  { velocity: 56, dye: 192, display: 640, pressure: 10 },
  { velocity: 88, dye: 288, display: 960, pressure: 14 },
  { velocity: 120, dye: 448, display: 1280, pressure: 20 },
] as const;

export type FluidQuality = (typeof fluidQuality)[number];
export type FluidImpulse = { x: number; y: number; dx: number; dy: number; hue: number };
export type Fluid = {
  step(dt: number, impulses: readonly FluidImpulse[], fade: number): void;
  clear(): void;
  dispose(): void;
};

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 outColor;
uniform sampler2D field;
uniform sampler2D other;
uniform vec2 texel;
uniform vec2 point;
uniform vec3 value;
uniform float aspect;
uniform float dt;
uniform float decay;
uniform float radius;
uniform float fade;
// Manual bilinear sampling also works without float-linear filtering extensions.
vec4 sampleField(sampler2D source, vec2 pos) {
  vec2 size = vec2(textureSize(source, 0));
  vec2 coord = pos * size - 0.5;
  vec2 f = fract(coord);
  vec2 base = (floor(coord) + 0.5) / size;
  vec2 t = 1.0 / size;
  return mix(mix(texture(source, base), texture(source, base + vec2(t.x, 0)), f.x),
             mix(texture(source, base + vec2(0, t.y)), texture(source, base + t), f.x), f.y);
}
`;

const passes = {
  splat: `vec2 p = uv - point;
    p.x *= aspect;
    outColor = texture(field, uv) + vec4(value * exp(-dot(p,p) / radius), 0.0);`,
  advect: `vec2 v = sampleField(other, uv).xy;
    outColor = sampleField(field, uv - dt * v * texel) * decay;`,
  curl: `float l = texture(field, uv - vec2(texel.x, 0)).y;
    float r = texture(field, uv + vec2(texel.x, 0)).y;
    float b = texture(field, uv - vec2(0, texel.y)).x;
    float t = texture(field, uv + vec2(0, texel.y)).x;
    outColor = vec4(0.5 * (r - l - t + b), 0, 0, 0);`,
  vorticity: `float l = abs(texture(other, uv - vec2(texel.x, 0)).x);
    float r = abs(texture(other, uv + vec2(texel.x, 0)).x);
    float b = abs(texture(other, uv - vec2(0, texel.y)).x);
    float t = abs(texture(other, uv + vec2(0, texel.y)).x);
    float c = texture(other, uv).x;
    vec2 gradient = vec2(t - b, l - r);
    vec2 force = gradient / (length(gradient) + 0.0001) * c * 22.0;
    vec2 v = clamp(texture(field, uv).xy + dt * force, vec2(-260), vec2(260));
    outColor = vec4(v, 0, 0);`,
  divergence: `vec2 c = texture(field, uv).xy;
    float l = uv.x < texel.x ? -c.x : texture(field, uv - vec2(texel.x, 0)).x;
    float r = uv.x > 1.0 - texel.x ? -c.x : texture(field, uv + vec2(texel.x, 0)).x;
    float b = uv.y < texel.y ? -c.y : texture(field, uv - vec2(0, texel.y)).y;
    float t = uv.y > 1.0 - texel.y ? -c.y : texture(field, uv + vec2(0, texel.y)).y;
    outColor = vec4(0.5 * (r - l + t - b), 0, 0, 0);`,
  pressure: `float l = texture(field, uv - vec2(texel.x,0)).x;
    float r = texture(field, uv + vec2(texel.x,0)).x;
    float b = texture(field, uv - vec2(0,texel.y)).x;
    float t = texture(field, uv + vec2(0,texel.y)).x;
    outColor = vec4(0.25 * (l + r + b + t - texture(other, uv).x), 0, 0, 0);`,
  project: `float l = texture(other, uv - vec2(texel.x,0)).x;
    float r = texture(other, uv + vec2(texel.x,0)).x;
    float b = texture(other, uv - vec2(0,texel.y)).x;
    float t = texture(other, uv + vec2(0,texel.y)).x;
    vec2 v = texture(field, uv).xy - 0.5 * vec2(r - l, t - b);
    if (uv.x < texel.x || uv.x > 1.0 - texel.x) v.x = 0.0;
    if (uv.y < texel.y || uv.y > 1.0 - texel.y) v.y = 0.0;
    outColor = vec4(v, 0, 0);`,
  display: `vec3 d = max(sampleField(field, uv).rgb, vec3(0));
    float density = max(d.r, max(d.g, d.b));
    vec3 hue = d / max(density, 0.0001);
    // Premultiplied transparent output; bound brightness to keep copy readable.
    float alpha = min(0.63, 1.0 - exp(-density * 1.3)) * fade;
    vec3 color = min(hue * vec3(0.36, 0.53, 0.76), vec3(0.36, 0.53, 0.76));
    // Clamp relative luminance to 0.05 (WCAG 4.5:1 against slate-70).
    // sRGB blending cannot exceed the brighter endpoint's linear luminance.
    vec3 linear = mix(color / 12.92, pow((color + 0.055) / 1.055, vec3(2.4)),
                      step(vec3(0.04045), color));
    linear *= min(1.0, 0.05 / max(dot(linear, vec3(0.2126, 0.7152, 0.0722)), 0.0001));
    color = mix(linear * 12.92, 1.055 * pow(linear, vec3(1.0 / 2.4)) - 0.055,
                step(vec3(0.0031308), linear));
    outColor = vec4(color * alpha, alpha);`,
} as const;

type Pass = keyof typeof passes;
type Target = {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
};
type Pair = { read: Target; write: Target; swap(): void };

function dimensions(short: number, width: number, height: number, cap: number) {
  const scale = Math.min(short / Math.min(width, height), cap / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))] as const;
}

export function createFluid(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  quality: FluidQuality,
): Fluid {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  });
  if (!gl) throw new Error('WebGL 2 unavailable');
  const textures: WebGLTexture[] = [];
  const framebuffers: WebGLFramebuffer[] = [];
  const shaders: WebGLShader[] = [];
  const programs: WebGLProgram[] = [];
  let vao: WebGLVertexArrayObject | null = null;
  let disposed = false;

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (gl!.isContextLost()) return;
    for (const f of framebuffers) gl!.deleteFramebuffer(f);
    for (const t of textures) gl!.deleteTexture(t);
    for (const p of programs) gl!.deleteProgram(p);
    for (const s of shaders) gl!.deleteShader(s);
    if (vao) gl!.deleteVertexArray(vao);
    // The canvas is not reused after disposal. Explicitly release its context when supported.
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
  }

  try {
    if (!gl.getExtension('EXT_color_buffer_float'))
      throw new Error('Float render targets unavailable');
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const [vw, vh] = dimensions(quality.velocity, width, height, Math.min(384, max));
    const [dw, dh] = dimensions(quality.dye, width, height, Math.min(1024, max));
    [canvas.width, canvas.height] = dimensions(
      quality.display,
      width,
      height,
      Math.min(quality.display, max),
    );
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    vao = gl.createVertexArray();
    if (!vao) throw new Error('Vertex array unavailable');
    gl.bindVertexArray(vao);

    function compile(type: number, source: string) {
      const shader = gl!.createShader(type);
      if (!shader) throw new Error('Shader unavailable');
      shaders.push(shader);
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS))
        throw new Error('Fluid shader compile failed');
      return shader;
    }
    const vs = compile(gl.VERTEX_SHADER, vertex);
    const compiled = new Map<
      Pass,
      { program: WebGLProgram; uniforms: Map<string, WebGLUniformLocation | null> }
    >();
    for (const name of Object.keys(passes) as Pass[]) {
      const fs = compile(gl.FRAGMENT_SHADER, fragment + 'void main() {' + passes[name] + '}');
      const program = gl.createProgram();
      if (!program) throw new Error('Fluid program unavailable');
      programs.push(program);
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error('Fluid program link failed');
      const uniforms = new Map<string, WebGLUniformLocation | null>();
      for (const key of [
        'field',
        'other',
        'texel',
        'point',
        'value',
        'aspect',
        'dt',
        'decay',
        'radius',
        'fade',
      ])
        uniforms.set(key, gl.getUniformLocation(program, key));
      compiled.set(name, { program, uniforms });
    }

    function target(w: number, h: number): Target {
      const texture = gl!.createTexture();
      if (!texture) throw new Error('Fluid texture unavailable');
      textures.push(texture);
      const framebuffer = gl!.createFramebuffer();
      if (!framebuffer) throw new Error('Fluid framebuffer unavailable');
      framebuffers.push(framebuffer);
      gl!.bindTexture(gl!.TEXTURE_2D, texture);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.NEAREST);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.NEAREST);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA16F, w, h, 0, gl!.RGBA, gl!.HALF_FLOAT, null);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, framebuffer);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, texture, 0);
      if (gl!.checkFramebufferStatus(gl!.FRAMEBUFFER) !== gl!.FRAMEBUFFER_COMPLETE)
        throw new Error('Fluid framebuffer incomplete');
      gl!.viewport(0, 0, w, h);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      return { texture, framebuffer, width: w, height: h };
    }
    function pair(w: number, h: number): Pair {
      return {
        read: target(w, h),
        write: target(w, h),
        swap() {
          [this.read, this.write] = [this.write, this.read];
        },
      };
    }
    const velocity = pair(vw, vh),
      dye = pair(dw, dh),
      pressure = pair(vw, vh);
    const divergence = target(vw, vh),
      curl = target(vw, vh);
    const all = [
      velocity.read,
      velocity.write,
      dye.read,
      dye.write,
      pressure.read,
      pressure.write,
      divergence,
      curl,
    ];

    function draw(
      name: Pass,
      output: Target | null,
      field: Target,
      other = field,
      values: Record<string, number | readonly number[]> = {},
    ) {
      const pass = compiled.get(name)!;
      const loc = (k: string) => pass.uniforms.get(k) ?? null;
      gl!.useProgram(pass.program);
      gl!.activeTexture(gl!.TEXTURE0);
      gl!.bindTexture(gl!.TEXTURE_2D, field.texture);
      gl!.uniform1i(loc('field'), 0);
      gl!.activeTexture(gl!.TEXTURE1);
      gl!.bindTexture(gl!.TEXTURE_2D, other.texture);
      gl!.uniform1i(loc('other'), 1);
      gl!.uniform2f(loc('texel'), 1 / vw, 1 / vh);
      for (const [k, v] of Object.entries(values)) {
        if (typeof v === 'number') gl!.uniform1f(loc(k), v);
        else if (v.length === 2) gl!.uniform2f(loc(k), v[0]!, v[1]!);
        else gl!.uniform3f(loc(k), v[0]!, v[1]!, v[2]!);
      }
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, output?.framebuffer ?? null);
      gl!.viewport(0, 0, output?.width ?? canvas.width, output?.height ?? canvas.height);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    }
    function clear() {
      if (disposed || gl!.isContextLost()) return;
      for (const t of all) {
        gl!.bindFramebuffer(gl!.FRAMEBUFFER, t.framebuffer);
        gl!.clear(gl!.COLOR_BUFFER_BIT);
      }
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
    }
    function step(dt: number, impulses: readonly FluidImpulse[], fade: number) {
      if (disposed || gl!.isContextLost()) return;
      for (const p of impulses) {
        const pos = { point: [p.x, p.y], aspect: width / height };
        const clamp = (x: number) => Math.max(-180, Math.min(180, x));
        draw('splat', velocity.write, velocity.read, velocity.read, {
          ...pos,
          radius: 0.002,
          value: [clamp(p.dx * vw * 30), clamp(p.dy * vh * 30), 0],
        });
        velocity.swap();
        // Continuous blue/cyan/violet gradient; never white even when trails overlap.
        const h = (Math.sin(p.hue) + 1) / 2;
        draw('splat', dye.write, dye.read, dye.read, {
          ...pos,
          radius: 0.0012,
          value: [0.12 + h * 0.49, 0.65 - h * 0.5, 0.95],
        });
        dye.swap();
      }
      draw('advect', velocity.write, velocity.read, velocity.read, {
        dt,
        decay: Math.exp(-1.3 * dt),
      });
      velocity.swap();
      draw('curl', curl, velocity.read);
      draw('vorticity', velocity.write, velocity.read, curl, { dt });
      velocity.swap();
      draw('divergence', divergence, velocity.read);
      // Reset pressure each step; Jacobi iterations approximate the Poisson equation.
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, pressure.read.framebuffer);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      for (let i = 0; i < quality.pressure; i++) {
        draw('pressure', pressure.write, pressure.read, divergence);
        pressure.swap();
      }
      draw('project', velocity.write, velocity.read, pressure.read);
      velocity.swap();
      draw('advect', dye.write, dye.read, velocity.read, { dt, decay: Math.exp(-0.88 * dt) });
      dye.swap();
      draw('display', null, dye.read, dye.read, { fade });
    }
    clear();
    return { step, clear, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
