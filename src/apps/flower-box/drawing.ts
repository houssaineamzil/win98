import { type Pose, SIZE } from "./motion";

/** Each side of the box is a net of this many squares, so it can bend. */
const SQUARES = 20;

type Vector = readonly [number, number, number];

interface Side {
  readonly middle: Vector;
  readonly right: Vector;
  readonly up: Vector;
  readonly color: Vector;
}

const sides: readonly Side[] = [
  { middle: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0], color: [1, 0, 0] },
  { middle: [0, 0, -1], right: [-1, 0, 0], up: [0, 1, 0], color: [0, 1, 1] },
  { middle: [1, 0, 0], right: [0, 0, -1], up: [0, 1, 0], color: [0, 1, 0] },
  { middle: [-1, 0, 0], right: [0, 0, 1], up: [0, 1, 0], color: [1, 0, 1] },
  { middle: [0, 1, 0], right: [1, 0, 0], up: [0, 0, -1], color: [0, 0, 1] },
  { middle: [0, -1, 0], right: [1, 0, 0], up: [0, 0, 1], color: [1, 1, 0] },
];

/** Position, right, up and color. */
const NUMBERS = 12;

/** Two triangles for each square of each side. */
const createVertices = (): Float32Array<ArrayBuffer> => {
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 0],
    [1, 1],
    [0, 1],
  ] as const;
  const numbers: number[] = [];
  for (const { middle, right, up, color } of sides) {
    for (let square = 0; square < SQUARES * SQUARES; square += 1) {
      for (const [dx, dy] of corners) {
        const x = (((square % SQUARES) + dx) / SQUARES) * 2 - 1;
        const y = ((Math.floor(square / SQUARES) + dy) / SQUARES) * 2 - 1;
        numbers.push(
          middle[0] + right[0] * x + up[0] * y,
          middle[1] + right[1] * x + up[1] * y,
          middle[2] + right[2] * x + up[2] * y,
          ...right,
          ...up,
          ...color,
        );
      }
    }
  }
  return Float32Array.from(numbers);
};

// A point p moves along its line from the middle. `bloom` 0 is the box, 1 a
// ball, and more turns it inside out at the corners.
const vertexShader = `
attribute vec3 position;
attribute vec3 right;
attribute vec3 up;
attribute vec3 color;
uniform float bloom;
uniform float size;
uniform float aspect;
uniform vec2 place;
uniform mat3 turn;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vPosition;

const float EYE = 5.0;
const float NEAR = 1.0;
const float FAR = 9.0;

vec3 slope(vec3 along, float reach, float stretch) {
  float bend = -bloom / (reach * reach * reach);
  return along * stretch + position * bend * dot(position, along);
}

void main() {
  float reach = length(position);
  float stretch = 1.0 - bloom + bloom / reach;
  vNormal = turn * cross(slope(right, reach, stretch), slope(up, reach, stretch));
  vPosition = turn * (position * stretch * size) + vec3(place, 0.0);
  vColor = color;
  float depth = EYE - vPosition.z;
  gl_Position = vec4(
    vPosition.x * EYE / aspect,
    vPosition.y * EYE,
    (depth * (FAR + NEAR) - 2.0 * FAR * NEAR) / (FAR - NEAR),
    depth
  );
}`;

const fragmentShader = `
precision mediump float;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vPosition;

const vec3 LIGHT = vec3(-0.4, 0.6, 0.7);

void main() {
  vec3 eye = normalize(vec3(0.0, 0.0, 5.0) - vPosition);
  vec3 normal = normalize(vNormal + vec3(0.0, 0.0, 1e-5));
  // Both sides are visible where it is inside out.
  if (dot(normal, eye) < 0.0) normal = -normal;
  vec3 light = normalize(LIGHT);
  float brightness = 0.2 + 0.8 * max(dot(normal, light), 0.0);
  float shine = pow(max(dot(normal, normalize(light + eye)), 0.0), 40.0);
  gl_FragColor = vec4(vColor * brightness + 0.45 * shine, 1.0);
}`;

const createProgram = (gl: WebGLRenderingContext): WebGLProgram => {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
};

/** Column by column, as the graphics card wants it. */
const rotation = ([x, y, z]: Pose["angles"]): readonly number[] => {
  const [sinX, sinY, sinZ] = [Math.sin(x), Math.sin(y), Math.sin(z)];
  const [cosX, cosY, cosZ] = [Math.cos(x), Math.cos(y), Math.cos(z)];
  return [
    cosY * cosZ,
    cosY * sinZ,
    -sinY,
    sinX * sinY * cosZ - cosX * sinZ,
    sinX * sinY * sinZ + cosX * cosZ,
    sinX * cosY,
    cosX * sinY * cosZ + sinX * sinZ,
    cosX * sinY * sinZ - sinX * cosZ,
    cosX * cosY,
  ];
};

/** Returns what draws one picture, or `null` without 3D graphics. */
export const createDrawing = (
  canvas: HTMLCanvasElement,
): ((pose: Pose) => void) | null => {
  const gl = canvas.getContext("webgl", { antialias: true });
  if (!gl) return null;
  const program = createProgram(gl);
  // biome-ignore lint/correctness/useHookAtTopLevel: a WebGL function, not a hook.
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  const vertices = createVertices();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  const bytes = Float32Array.BYTES_PER_ELEMENT;
  ["position", "right", "up", "color"].forEach((name, index) => {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(
      location,
      3,
      gl.FLOAT,
      false,
      NUMBERS * bytes,
      index * 3 * bytes,
    );
  });

  const at = (name: string) => gl.getUniformLocation(program, name);
  const [bloom, size, aspect, place, turn] = [
    at("bloom"),
    at("size"),
    at("aspect"),
    at("place"),
    at("turn"),
  ];
  gl.uniform1f(size ?? null, SIZE);

  return (pose) => {
    const { width, height } = canvas;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(bloom ?? null, pose.bloom);
    gl.uniform1f(aspect ?? null, width / height);
    gl.uniform2f(place ?? null, pose.x, pose.y);
    gl.uniformMatrix3fv(turn ?? null, false, rotation(pose.angles));
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / NUMBERS);
  };
};
