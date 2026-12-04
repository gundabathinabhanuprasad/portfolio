uniform float uProgress;
uniform float uTime;
uniform float uSize;
uniform vec3 uMouse;

attribute vec3 aFrom;
attribute vec3 aTo;
attribute float aRandom;

varying float vAlpha;

vec3 hash3(float n) {
  return fract(sin(vec3(n, n + 1.0, n + 2.0)) * vec3(43758.5453, 22578.1459, 19642.3490));
}

void main() {
  float delay = aRandom * 0.4;
  float t = clamp((uProgress - delay) / 0.6, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);

  vec3 pos = mix(aFrom, aTo, t);

  // burst outward mid-transition, then rebuild
  vec3 dir = normalize(hash3(aRandom * 137.0) - 0.5);
  pos += dir * sin(t * 3.14159) * 2.0;

  pos += 0.025 * vec3(sin(uTime + aRandom * 20.0),
                      cos(uTime * 0.8 + aRandom * 15.0),
                      sin(uTime * 0.6 + aRandom * 10.0));

  // mouse pushes particles away
  vec3 d = pos - uMouse;
  float dist = length(d);
  pos += (d / (dist + 0.0001)) * (1.0 - smoothstep(0.0, 1.2, dist)) * 0.6;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.6 + aRandom) / -mv.z;
  vAlpha = 0.55 + 0.45 * aRandom;
}
