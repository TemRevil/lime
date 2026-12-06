/** One water drop: a leading wave and a few weaker rings leave the frame edge, cross the screen and bounce back. Computed directly, not simulated. */

export const VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * The outgoing snapshot is replaced by the incoming one behind the wave front. The front is one crest, a half-width
 * `WAVE` wide, centred on the edge of the reveal; weaker rings trail it. Both snapshots are sampled through the
 * surface slope (refraction) and a mip level (blur), so the incoming section arrives blurred and sharpens once the
 * waves have passed. The waves that bounce off the frame are the same rings, drawn from mirror-image sources.
 * By the end everything has left the screen, so refraction, shading and blur are all zero and the last frame equals
 * the incoming snapshot exactly.
 */
export const RENDER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform vec4 uSources[4];
uniform vec2 uAxis;
uniform float uHalf;
uniform float uAspect;
uniform float uProgress;
uniform float uRefract;
uniform float uBlur;
uniform float uShade;
uniform float uMaxDist;
uniform float uReach;

// Half-width of the crest, in viewport heights.
const float WAVE = 0.11;
// The strongest slope the crest gives the surface, which the refraction and the lighting see.
const float SLOPE = 0.45;
// Rings after the leading crest: how many, how far apart (viewport heights), and how much weaker each one is.
const int RINGS = 3;
const float SPACING = 0.2;
const float DECAY = 0.55;
const float PI = 3.14159265;
// How strongly slopes are tilted before lighting, so a gentle crest still catches the light.
const float GAIN = 4.0;
// The page's own light colour (#ebeee0): highlights reuse the palette instead of adding white.
const vec3 PAPER = vec3(0.922, 0.933, 0.878);

// The leading crest and the weaker rings behind it, as the surface slope at distance dist from a source.
float rings(float dist, float front) {
  float slope = 0.0;
  float strength = 1.0;
  for (int k = 0; k < RINGS; k++) {
    float x = clamp((dist - (front - float(k) * SPACING)) / WAVE, -1.0, 1.0);
    slope += sin(PI * x) * (1.0 - abs(x)) * strength;
    strength *= DECAY;
  }
  return slope;
}

void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);

  // The crest starts at the edge and ends beyond the farthest corner (of the drop or of its reflections).
  float front = uProgress * (uMaxDist + 3.0 * WAVE) - WAVE;
  float fade = 1.0 - smoothstep(0.8, 1.0, uProgress);

  // uSources[0] is the drop itself; the others are its mirror images across the frame, so each reflected wave leaves
  // the frame edge it hit, weaker (z is the strength), and fading out on its way back (w is where it starts).
  float dist = 0.0;
  vec2 n = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 d = p - uSources[i].xy;
    float along = dot(d, uAxis);
    vec2 away = (d - along * uAxis) + uAxis * (along - clamp(along, -uHalf, uHalf));
    float r = length(away);
    if (i == 0) dist = r;
    vec2 dir = r > 1e-4 ? away / r : vec2(0.0);
    float travelled = i == 0 ? 0.0 : r - uSources[i].w;
    float atten = 1.0 - smoothstep(0.0, uReach, travelled);
    n += dir * rings(r, front) * uSources[i].z * atten;
  }
  n *= SLOPE * 2.0 * fade;
  vec2 uv = vUv + n / vec2(uAspect, 1.0) * uRefract;

  float reveal = 1.0 - smoothstep(front - WAVE, front + WAVE, dist);
  float settle = 1.0 - smoothstep(0.55, 1.0, uProgress);
  vec4 from = textureLod(uFrom, uv, reveal * uBlur);
  vec4 to = textureLod(uTo, uv, (1.0 - reveal) * uBlur + settle * uBlur * 0.25);
  vec4 color = mix(from, to, reveal);

  // Lit surface, seen from above.
  vec3 normal = normalize(vec3(n.x * GAIN, 1.0, n.y * GAIN));
  vec3 flatN = vec3(0.0, 1.0, 0.0);
  vec3 toLight = normalize(vec3(-0.45, 0.8, 0.4));
  vec3 halfway = normalize(toLight + flatN);

  // Slopes facing the light brighten, slopes facing away darken (visible on the light page and on dark text alike).
  float lit = dot(normal, toLight) - dot(flatN, toLight);
  color.rgb = color.rgb * (1.0 + lit * uShade * 2.5) + lit * uShade;

  // A glint where a crest faces the light, in the page's own light colour: the sky reflected in the water.
  float glint = max(pow(max(dot(normal, halfway), 0.0), 70.0) - pow(halfway.y, 70.0), 0.0);
  color.rgb = mix(color.rgb, PAPER, clamp(glint * 3.0, 0.0, 0.9));

  // Steep slopes lighten toward the page colour (Fresnel), so the crests look glassy over the dark text.
  float fresnel = pow(1.0 - normal.y, 1.5);
  color.rgb = mix(color.rgb, PAPER, clamp(fresnel * 1.0, 0.0, 0.3));
  outColor = vec4(color.rgb, 1.0);
}`;
