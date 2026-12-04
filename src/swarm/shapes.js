import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

function sampleGeometry(geometry, count) {
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).build();
  const out = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) { sampler.sample(p); p.toArray(out, i * 3); }
  geometry.dispose();
  return out;
}

function randomCloud(count, radius = 8) {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = radius * Math.cbrt(Math.random());
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    out.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph)], i * 3);
  }
  return out;
}

// Points spread along line segments, with a little thickness
function sampleSegments(segments, count, jitter = 0.03) {
  const lengths = segments.map(([a, b]) => a.distanceTo(b));
  const total = lengths.reduce((s, l) => s + l, 0);
  const out = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    let d = Math.random() * total;
    let s = 0;
    while (s < segments.length - 1 && d > lengths[s]) d -= lengths[s++];
    p.lerpVectors(segments[s][0], segments[s][1], d / lengths[s]);
    out.set([p.x, p.y, p.z].map((v) => v + (Math.random() - 0.5) * jitter * 2), i * 3);
  }
  return out;
}

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);

function waveform(count) {
  const segments = [];
  for (let i = -20; i <= 20; i++) {
    const h = 0.15 + Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.17)) * 2 * (1 - Math.abs(i) / 26);
    segments.push([v(i * 0.17, -h), v(i * 0.17, h)]);
  }
  return sampleSegments(segments, count);
}

function network(count) {
  const nodes = Array.from({ length: 34 }, (_, i) => {
    const y = 1 - (i / 33) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = i * 2.39996;
    return v(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(2.4);
  });
  const segments = [];
  nodes.forEach((a, i) => {
    nodes.slice(i + 1).forEach((b) => { if (a.distanceTo(b) < 1.7) segments.push([a, b]); });
    // short repeated strokes make each node read as a bright cluster
    for (let k = 0; k < 6; k++) segments.push([a, a.clone().add(v(0.1, 0, 0).applyAxisAngle(v(0, 0, 1), k))]);
  });
  return sampleSegments(segments, count);
}

function path(count) {
  const curve = new THREE.CatmullRomCurve3([
    v(-3.2, -2.2, -1), v(-1, -1.2, 1), v(1.2, -0.2, -0.8), v(-0.4, 1, 0.8), v(2.6, 2.2, 0),
  ]);
  return sampleGeometry(new THREE.TubeGeometry(curve, 160, 0.13, 10), count);
}

function envelope(count) {
  const [tl, tr, br, bl, mid] = [v(-2.2, 1.4), v(2.2, 1.4), v(2.2, -1.4), v(-2.2, -1.4), v(0, -0.15)];
  return sampleSegments([[tl, tr], [tr, br], [br, bl], [bl, tl], [tl, mid], [mid, tr], [bl, v(-0.6, 0.2)], [br, v(0.6, 0.2)]], count, 0.05);
}

export async function buildShapes(count) {
  const font = await new FontLoader().loadAsync('/fonts/helvetiker_bold.typeface.json');
  const text = new TextGeometry('BHANU', { font, size: 1.3, depth: 0.3, curveSegments: 6 });
  text.center();

  return {
    cloud: randomCloud(count),
    home: sampleGeometry(text, count),
    about: sampleGeometry(new THREE.IcosahedronGeometry(2.2, 1), count),
    projects: waveform(count),
    now: sampleGeometry(new THREE.TorusKnotGeometry(1.5, 0.4, 200, 24), count),
    skills: network(count),
    experience: path(count),
    contact: envelope(count),
  };
}
