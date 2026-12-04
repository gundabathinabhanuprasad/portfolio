import * as THREE from 'three';
import gsap from 'gsap';
import vertexShader from './vertex.glsl?raw';
import fragmentShader from './fragment.glsl?raw';

export class Swarm {
  constructor(scene, shapes, size) {
    this.shapes = shapes;
    this.current = 'cloud';
    const start = shapes.cloud;
    const count = start.length / 3;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(start.slice(), 3));
    geo.setAttribute('aFrom', new THREE.BufferAttribute(start.slice(), 3));
    geo.setAttribute('aTo', new THREE.BufferAttribute(start.slice(), 3));
    geo.setAttribute('aRandom', new THREE.BufferAttribute(new Float32Array(count).map(Math.random), 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uProgress: { value: 1 },
        uTime: { value: 0 },
        uSize: { value: size },
        uAlpha: { value: 1 },
        uMouse: { value: new THREE.Vector3(999, 999, 0) },
      },
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  morphTo(name, duration = 1.8) {
    if (name === this.current || !this.shapes[name]) return;
    const { aFrom, aTo } = this.points.geometry.attributes;
    aFrom.array.set(this.shapes[this.current]);
    aTo.array.set(this.shapes[name]);
    aFrom.needsUpdate = true;
    aTo.needsUpdate = true;
    this.current = name;

    const progress = this.material.uniforms.uProgress;
    gsap.killTweensOf(progress);
    progress.value = 0;
    gsap.to(progress, { value: 1, duration, ease: 'power2.inOut' });
  }
}
