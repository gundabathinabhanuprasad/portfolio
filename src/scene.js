import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { buildShapes } from './swarm/shapes.js';
import { Swarm } from './swarm/Swarm.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

// Where the swarm sits per section: x is a fraction of half the visible width
const WIDE = {
  home: { x: 0.46, y: 0.9, s: 0.85, a: 1 },
  about: { x: 0, y: 0, s: 1.35, a: 0.3 },
  projects: { x: 0, y: 0, s: 1.4, a: 0.25 },
  now: { x: 0.45, y: 0, s: 1, a: 0.8 },
  skills: { x: 0, y: 0, s: 1.3, a: 0.18 },
  experience: { x: 0.45, y: 0, s: 1, a: 0.75 },
  contact: { x: 0, y: 0, s: 1.9, a: 0.28 },
};

export async function initScene() {
  const mobile = innerWidth < 768;
  const ratio = Math.min(devicePixelRatio, mobile ? 1.5 : 2);

  initScroll();
  initHeadline();
  initPinnedProjects();

  const canvas = document.querySelector('#webgl');
  // Throws when WebGL is unavailable; main.js then falls back to the CSS gradient.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 9);

  const boot = document.querySelector('#boot');
  const bootCount = document.querySelector('#boot-count');
  boot.hidden = false;

  const swarm = new Swarm(scene, await buildShapes(mobile ? 6000 : 15000), (mobile ? 26 : 30) * ratio);
  const { uniforms } = swarm.material;

  const halfWidth = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * camera.aspect;
  const place = (name, duration = 1.6) => {
    const narrow = innerWidth < 1024;
    const layout = WIDE[name] ?? WIDE.home;
    const fit = Math.min(1, halfWidth() / 3.4);
    gsap.to(swarm.points.position, { x: narrow ? 0 : layout.x * halfWidth(), y: narrow ? (name === 'home' ? 2.4 : 0.4) : layout.y, duration, overwrite: true });
    gsap.to(swarm.points.scale, { x: layout.s * fit, y: layout.s * fit, z: layout.s * fit, duration, overwrite: true });
    gsap.to(uniforms.uAlpha, { value: narrow ? Math.min(layout.a, name === 'home' ? 0.18 : 0.3) : layout.a, duration, overwrite: true });
  };

  let sending = false;
  let section = window.currentSection ?? 'home';
  const show = (name) => {
    section = name;
    if (sending) return;
    swarm.morphTo(name, 2);
    place(name);
  };
  place(section, 0);
  show(section);
  addEventListener('section', (e) => show(e.detail));

  const counter = { n: 0 };
  gsap.to(counter, {
    n: 100,
    duration: 1.6,
    onUpdate: () => { bootCount.textContent = Math.round(counter.n); },
    onComplete: () => { boot.hidden = true; },
  });

  // Envelope builds, then flies off after a successful send
  addEventListener('form-sent', () => {
    sending = true;
    swarm.morphTo('contact', 1.2);
    gsap.to(uniforms.uAlpha, { value: 1, duration: 0.4, overwrite: true });
    gsap.to(swarm.points.position, {
      x: 14, y: 7, duration: 1.4, delay: 1.3, ease: 'power3.in', overwrite: true,
      onComplete: () => {
        sending = false;
        swarm.points.position.set(0, 0, 0);
        swarm.current = 'cloud';
        show(section);
      },
    });
  });

  // Camera flies along the experience path as you scroll through it
  const flight = { p: 0 };
  ScrollTrigger.create({
    trigger: '#experience',
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (self) => { flight.p = self.progress; },
  });

  // Mouse position in the swarm's local space
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  addEventListener('pointermove', (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, hit)) swarm.points.worldToLocal(uniforms.uMouse.value.copy(hit));
  }, { passive: true });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    place(section, 0.4);
  });

  const render = (ms) => {
    const t = ms / 1000;
    uniforms.uTime.value = t;
    // gentle sway keeps the name readable; faster spin for the abstract shapes
    const spinning = section === 'about' || section === 'skills' || section === 'now';
    const target = spinning ? swarm.points.rotation.y + 0.004 : Math.sin(t * 0.35) * 0.22;
    swarm.points.rotation.y = spinning ? target : THREE.MathUtils.lerp(swarm.points.rotation.y % (Math.PI * 2), target, 0.04);
    const flying = section === 'experience';
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, flying ? (flight.p - 0.5) * 2 : 0, 0.05);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, flying ? (flight.p - 0.5) * 3 : 0, 0.05);
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(render);
  document.addEventListener('visibilitychange', () => renderer.setAnimationLoop(document.hidden ? null : render));
  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.add('no-webgl'));
}

function initScroll() {
  const lenis = new Lenis({ anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Headline letters rise in with a 3D rotation
function initHeadline() {
  if (scrollY > 100) return;
  const split = SplitText.create('#hero-title', { type: 'words,chars', charsClass: 'char' });
  gsap.from(split.chars, {
    yPercent: 60, rotateX: -90, opacity: 0, stagger: 0.018, duration: 0.7, ease: 'back.out(1.6)',
    onComplete: () => split.revert(),
  });
}

// Desktop only: the section pins and the cards slide sideways
function initPinnedProjects() {
  const section = document.querySelector('#projects-pin');
  const track = document.querySelector('#track');

  gsap.matchMedia().add('(min-width: 1024px) and (min-height: 740px)', () => {
    section.classList.add('pinned');
    const distance = () => Math.max(0, track.scrollWidth - innerWidth);
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: { trigger: section, pin: true, scrub: 0.6, end: () => `+=${distance()}`, invalidateOnRefresh: true },
    });
    // Keyboard users: bring a focused card into view
    const onFocus = (e) => {
      const card = e.target.closest('.project');
      if (!card || !distance()) return;
      const { start, end } = tween.scrollTrigger;
      const progress = Math.min(1, Math.max(0, (card.offsetLeft - 80) / distance()));
      section.querySelector('.track-wrap').scrollLeft = 0;
      scrollTo({ top: start + (end - start) * progress, behavior: 'instant' });
    };
    track.addEventListener('focusin', onFocus);
    return () => {
      track.removeEventListener('focusin', onFocus);
      section.classList.remove('pinned');
    };
  });
}
