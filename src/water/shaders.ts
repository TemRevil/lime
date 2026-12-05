/** Heightfield water after madebyevan.com/webgl-water: height in r, velocity in g, surface normal (x, z) in b, a. */

export const VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
`;

export const DROP = `${HEAD}
uniform sampler2D uInfo;
uniform vec2 uCenter;
uniform vec2 uAxis;
uniform float uHalf;
uniform float uRadius;
uniform float uStrength;
uniform float uAspect;
void main() {
  vec4 info = texture(uInfo, vUv);
  // The source is a line segment along the frame edge, so the wave leaves the edge as a front.
  vec2 d = (vUv - uCenter) * vec2(uAspect, 1.0);
  float along = dot(d, uAxis);
  float perp = length(d - along * uAxis);
  float dist = length(vec2(max(abs(along) - uHalf, 0.0), perp));
  float drop = max(0.0, 1.0 - dist / uRadius);
  drop = 0.5 - cos(drop * 3.14159265) * 0.5;
  info.r += drop * uStrength;
  outColor = info;
}`;

export const UPDATE = `${HEAD}
uniform sampler2D uInfo;
uniform vec2 uDelta;
void main() {
  vec4 info = texture(uInfo, vUv);
  vec2 dx = vec2(uDelta.x, 0.0);
  vec2 dy = vec2(0.0, uDelta.y);
  float average = (
    texture(uInfo, vUv - dx).r + texture(uInfo, vUv - dy).r +
    texture(uInfo, vUv + dx).r + texture(uInfo, vUv + dy).r
  ) * 0.25;
  info.g += (average - info.r) * 2.0;
  info.g *= 0.995;
  info.r += info.g;
  outColor = info;
}`;

export const NORMALS = `${HEAD}
uniform sampler2D uInfo;
uniform vec2 uDelta;
void main() {
  vec4 info = texture(uInfo, vUv);
  vec3 dx = vec3(uDelta.x, texture(uInfo, vec2(vUv.x + uDelta.x, vUv.y)).r - info.r, 0.0);
  vec3 dy = vec3(0.0, texture(uInfo, vec2(vUv.x, vUv.y + uDelta.y)).r - info.r, uDelta.y);
  info.ba = normalize(cross(dy, dx)).xz;
  outColor = info;
}`;

/**
 * The outgoing snapshot is replaced by the incoming one inside an expanding circle centred on the drop.
 * Both are sampled through the water's surface normal (refraction) and a mip level (blur), so the incoming
 * section arrives blurred and sharpens as the water settles, and the outgoing one blurs as the wave reaches it.
 * At uProgress = 1 refraction, shade and blur are all zero, so the last frame equals the incoming snapshot exactly.
 */
export const RENDER = `${HEAD}
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform sampler2D uInfo;
uniform vec2 uOrigin;
uniform vec2 uAxis;
uniform float uHalf;
uniform float uAspect;
uniform float uProgress;
uniform float uRefract;
uniform float uBlur;
uniform float uShade;
uniform float uMaxDist;
void main() {
  vec2 n = texture(uInfo, vUv).ba;
  float calm = 1.0 - smoothstep(0.7, 0.97, uProgress);
  vec2 uv = vUv + n * uRefract * calm;

  float edge = 0.1 * uMaxDist;
  float radius = uProgress * (1.2 * uMaxDist + 2.0 * edge) - edge;
  vec2 d = (vUv - uOrigin) * vec2(uAspect, 1.0);
  float along = dot(d, uAxis);
  float dist = length(vec2(max(abs(along) - uHalf, 0.0), length(d - along * uAxis)));
  float reveal = 1.0 - smoothstep(radius - edge, radius + edge, dist);

  float settle = 1.0 - smoothstep(0.55, 1.0, uProgress);
  vec4 from = textureLod(uFrom, uv, reveal * uBlur);
  vec4 to = textureLod(uTo, uv, (1.0 - reveal) * uBlur + settle * uBlur * 0.25);
  vec4 color = mix(from, to, reveal);

  color.rgb += (n.x * 0.7 + n.y * 0.5) * uShade * calm;
  outColor = vec4(color.rgb, 1.0);
}`;
