// Skills as a network: hovering a node lights up the nodes connected to it.
export function initConstellation(canvas, grid, reduceMotion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const groups = [...grid.querySelectorAll('.skill-card')].map((card) =>
    [...card.querySelectorAll('li')].map((li) => li.textContent));

  const nodes = [];
  const edges = [];
  groups.forEach((skills, g) => {
    const first = nodes.length;
    skills.forEach((label, i) => {
      const angle = (i / skills.length) * Math.PI * 2 + g;
      nodes.push({
        label,
        x: (g + 0.5) / groups.length + Math.cos(angle) * 0.075,
        y: 0.5 + Math.sin(angle) * 0.34 + (g % 2 ? 0.06 : -0.06),
        phase: nodes.length,
      });
      if (i) edges.push([first + i - 1, first + i]);
    });
    if (g) edges.push([first - 1, first]);
  });

  let width = 0;
  let height = 0;
  let hover = -1;
  let frame = 0;
  let visible = false;

  const position = (n, t) => [
    n.x * width + (reduceMotion ? 0 : Math.sin(t / 1400 + n.phase) * 5),
    n.y * height + (reduceMotion ? 0 : Math.cos(t / 1700 + n.phase) * 5),
  ];

  const draw = (t = 0) => {
    ctx.clearRect(0, 0, width, height);
    const lit = new Set([hover]);
    edges.forEach(([a, b]) => {
      const on = a === hover || b === hover;
      if (on) { lit.add(a); lit.add(b); }
      ctx.strokeStyle = on ? '#fbbf24' : 'rgba(245,158,11,0.22)';
      ctx.beginPath();
      ctx.moveTo(...position(nodes[a], t));
      ctx.lineTo(...position(nodes[b], t));
      ctx.stroke();
    });
    ctx.font = '600 12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    nodes.forEach((n, i) => {
      const [x, y] = position(n, t);
      const on = lit.has(i);
      ctx.fillStyle = on ? '#fbbf24' : '#d97706';
      ctx.beginPath();
      ctx.arc(x, y, on ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = on ? '#fff' : '#b6bdc9';
      ctx.fillText(n.label, x, y - 11);
    });
    if (visible && !reduceMotion) frame = requestAnimationFrame(draw);
  };

  const redraw = () => { cancelAnimationFrame(frame); draw(performance.now()); };

  new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    redraw();
  }).observe(canvas);

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; redraw(); }).observe(canvas);

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const t = performance.now();
    hover = nodes.findIndex((n) => {
      const [x, y] = position(n, t);
      return Math.hypot(e.clientX - rect.left - x, e.clientY - rect.top - y) < 22;
    });
    if (reduceMotion) redraw();
  });
  canvas.addEventListener('pointerleave', () => { hover = -1; if (reduceMotion) redraw(); });
}
