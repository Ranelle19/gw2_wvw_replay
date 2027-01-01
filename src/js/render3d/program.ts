// Compiles WebGL shaders.

/** Where a program takes its inputs: uniforms by name, attributes as numbers. */
export type Locations<U extends string, A extends string> = Record<U, WebGLUniformLocation | null> & Record<A, number>;

/** Throws when the shaders do not compile. */
export function createProgram<const U extends string, const A extends string>(
  gl: WebGLRenderingContext,
  vertexSource: string,
  fragmentSource: string,
  uniforms: readonly U[],
  attributes: readonly A[],
) {
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
  const loc = Object.fromEntries([
    ...uniforms.map(u => [u, gl.getUniformLocation(prog, u)]),
    ...attributes.map(a => [a, gl.getAttribLocation(prog, a)]),
  ]) as Locations<U, A>;
  return { prog, loc };
}

export const isWebGL2 = (gl: WebGLRenderingContext) =>
  typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
