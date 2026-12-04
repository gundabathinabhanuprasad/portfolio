uniform float uAlpha;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float glow = 1.0 - smoothstep(0.0, 0.5, d);
  vec3 gold = mix(vec3(0.85, 0.47, 0.02), vec3(0.98, 0.75, 0.14), glow);
  gl_FragColor = vec4(gold, glow * vAlpha * uAlpha);
}
