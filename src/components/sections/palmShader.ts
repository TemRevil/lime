/**
 * The palm's shadow in the air. One pass over `public/stack/palm-shadow.webp` (ink on transparent): every point of the
 * picture turns about the corner the fronds hang from, by an angle that grows toward the tips (the base stays put) and
 * by the wind's strength there (`lib/wind.ts`), late by up to `WIND.lag` at the tips, so a gust runs down the fronds.
 * Leaflets shiver a little on top. The fronds' softer second shadow, further off on the wall, is drawn from blurred
 * (mipmapped) samples of the same picture, offset and a beat behind.
 */

export const PALM_VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  // v runs down the picture, matching an image uploaded without flipping.
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

export const PALM_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uSway;      // wind at the base, now
uniform float uSwayLag;   // wind as the tips feel it (a moment ago)
uniform float uShadowLag; // wind as the far, soft shadow shows it
uniform float uTime;
uniform float uMaxAngle;
uniform float uAspect;    // picture width / height
uniform vec2 uShadowOffset; // the soft shadow's offset, in picture units
uniform vec3 uInk;
out vec4 outColor;

// Where to read the still picture for the point uv, with the fronds turned by the wind.
vec2 bend(vec2 uv, float sway, float swayLag) {
  vec2 p = vec2((uv.x - 1.0) * uAspect, uv.y); // from the top-right corner, in height units
  float d = clamp(length(p) / uAspect, 0.0, 1.2); // 0 at the corner, about 1 at the far tips
  float s = mix(sway, swayLag, clamp(d, 0.0, 1.0));
  float a = uMaxAngle * pow(d, 1.4) * s;
  a += 0.004 * d * sin(uTime * 2.7 + d * 11.0); // the fronds' own small bounce
  float c = cos(-a);
  float n = sin(-a);
  p = vec2(c * p.x - n * p.y, n * p.x + c * p.y);
  p.y += 0.0022 * d * sin(uTime * 4.6 + p.x * 38.0); // leaflets shivering
  return vec2(p.x / uAspect + 1.0, p.y);
}

void main() {
  float fronds = texture(uTex, bend(vUv, uSway, uSwayLag)).a;
  // The soft shadow reads a fixed, blurred level of the picture (textureLod, so a small canvas does not pick an even
  // blurrier one and wash the whole box grey), and fades out before the canvas's bottom and left edges, where it
  // would otherwise be cut off in a straight line.
  vec2 su = bend(vUv - uShadowOffset, uShadowLag, uShadowLag);
  float soft = 0.0;
  soft += textureLod(uTex, su + vec2(0.004, 0.0), 4.0).a;
  soft += textureLod(uTex, su - vec2(0.004, 0.0), 4.0).a;
  soft += textureLod(uTex, su + vec2(0.0, 0.009), 4.0).a;
  soft += textureLod(uTex, su - vec2(0.0, 0.009), 4.0).a;
  soft *= 0.25 * smoothstep(1.0, 0.78, vUv.y) * smoothstep(0.0, 0.2, vUv.x);
  // Read past the picture's top or right edge, the clamped edge row would smear into a grey band: nothing casts there.
  soft *= smoothstep(-0.015, 0.03, su.y) * smoothstep(1.015, 0.97, su.x);
  float alpha = max(fronds, 0.3 * soft);
  outColor = vec4(uInk * alpha, alpha);
}`;
