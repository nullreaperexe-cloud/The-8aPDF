const tau = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos,
  clamp = (v, l, h) => Math.max(l, Math.min(h, v));
const hues = { ok: '#55f8b6', warn: '#ffbc58', bad: '#ff536b', off: '#9aabb4' };
const labels = {
  core: '8aPDF',
  site: 'Website',
  vercel: 'Vercel',
  db: 'Database',
  storage: 'Storage',
  pdf: 'PDFs',
  news: 'Notices',
  day: 'Calendar',
  find: 'Search',
  admin: 'Admin',
  links: 'Links',
  edu: 'EduSecure',
  image: 'Image2URL',
  git: 'GitHub',
  jobs: 'Actions',
  drive: 'Drive',
  fallback: 'Fallback',
  ai: 'Guardian',
};
const outer = [
  'site',
  'vercel',
  'git',
  'jobs',
  'drive',
  'fallback',
  'admin',
  'links',
  'image',
  'edu',
  'news',
  'day',
];
const inner = ['db', 'storage', 'ai', 'find', 'pdf'];
const slots = [
  ['core', 0, 0],
  ...outer.map((id, i) => [id, i * 3, 10]),
  ...inner.map((id, i) => [id, [0, 7, 14, 22, 29][i], 5]),
];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const light =
  navigator.connection?.saveData || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 3;
function line(c, x, y, a, b) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.stroke();
}
function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function halo(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + '97');
  g.addColorStop(0.18, color + '42');
  g.addColorStop(1, color + '00');
  dot(c, x, y, r, g);
}
function spider(c, x, y, angle, stride, scale, hue) {
  c.save();
  c.translate(x, y);
  c.rotate(angle + Math.PI / 2);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  halo(c, 0, 0, 52, hue);
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const phase = stride + Math.PI * ((i + (side === 1 ? 1 : 0)) % 2),
        lift = Math.max(0, sin(phase)),
        step = cos(phase);
      const points = [
        [side * 4, i * 3 - 7],
        [side * (14 + lift * 2), [-16, -9, 4, 14][i] + step * 2],
        [side * ([20, 29, 32, 22][i] - lift * 2), [-32, -18, 14, 29][i] + step * 4],
        [side * ([26, 39, 41, 30][i] - lift * 4), [-40, -21, 20, 42][i] + step * 6],
      ];
      for (let j = 1; j < 4; j++) {
        const [a, b] = points[j - 1],
          [u, v] = points[j];
        c.strokeStyle = '#030607';
        c.lineWidth = 6 - j * 1.2;
        line(c, a, b, u, v);
        c.strokeStyle = j === 1 ? hue : '#b0ced0';
        c.lineWidth = 1.5 - j * 0.28;
        line(c, a - 0.8, b - 0.7, u - 0.8, v - 0.7);
        if (j < 3) dot(c, u, v, 1.35, '#cfefe4');
      }
    }
  c.translate(0, Math.sin(stride * 2) * 0.9);
  for (const [y, r] of [
    [9, 10],
    [-6, 7],
  ]) {
    const gradient = c.createRadialGradient(-r * 0.45, y - r * 0.6, 0, 0, y, r * 1.25);
    gradient.addColorStop(0, '#96abae');
    gradient.addColorStop(0.34, '#243336');
    gradient.addColorStop(0.78, '#04080a');
    gradient.addColorStop(1, '#577672');
    c.beginPath();
    c.ellipse(0, y, r, r * 1.27, 0, 0, tau);
    c.fillStyle = gradient;
    c.fill();
    c.strokeStyle = '#a3bdbc';
    c.lineWidth = 0.7;
    c.stroke();
  }
  c.beginPath();
  c.moveTo(0, 2);
  c.lineTo(4, 8);
  c.lineTo(0, 17);
  c.lineTo(-4, 8);
  c.closePath();
  c.fillStyle = hue;
  c.fill();
  for (const s of [-1, 1]) {
    dot(c, s * 2.5, -10, 1.35, hue);
    dot(c, s * 5, -8, 0.65, 'white');
  }
  c.restore();
}
export function web(open) {
  const box = document.querySelector('.map'),
    canvas = box.querySelector('canvas'),
    c = canvas.getContext('2d'),
    pins = document.querySelector('#pins');
  if (!c) {
    box.hidden = true;
    document.querySelector('#motion').hidden = true;
    document.body.classList.add('still', 'no-canvas');
    return { visit() {}, update() {}, rescan() {} };
  }
  const points = Array.from({ length: 36 }, () =>
    Array.from({ length: 15 }, () => ({ x: 0, y: 0, vx: 0, vy: 0 })),
  );
  let w,
    h,
    rx,
    ry,
    live = false,
    visible = true,
    zoom = 1,
    yaw = 0, pitch = 0,
    panX = 0,
    panY = 0,
    pointer,
    hold,
    dist,
    frame,
    prev = 0,
    t = 0,
    slow = 0,
    paused = reduced.matches;
  let nodes = [],
    target = 0,
    route = [],
    radius = 0,
    spoke = 0,
    angle = 0,
    stride = 0,
    hurry = false,
    until = 0,
    selected = false,
    heat = 0,
    hover = -1,
    wrap = 0;
  const touches = new Map(),
    trail = [];
  const motion = document.querySelector('#motion');
  const reset = () => {
    zoom = 1;
    yaw = pitch = panX = panY = 0;
  };
  const dust = document.createElement('canvas');
  function resize() {
    w = box.clientWidth;
    h = box.clientHeight;
    const d = Math.min(devicePixelRatio, light ? 1.2 : 1.8);
    canvas.width = w * d;
    canvas.height = h * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    rx = live ? w / 2 - (w < 315 ? 32 : w < 520 ? 43 : w * 0.1) : w * 0.53;
    dust.width = canvas.width;
    dust.height = canvas.height;
    const bg = dust.getContext('2d');
    bg.scale(d, d);
    let seed = 924;
    const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < (w * h) / 470; i++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() ** 6;
      bg.globalAlpha = rand() * 0.67;
      dot(bg, x, y, 0.28 + r * 0.88, '#e8ecff');
      if (r > 0.91) halo(bg, x, y, 6 + rand() * 13, '#d4dafa');
    }
    for (let group = 0; group < 16; group++) {
      const x = rand() * w,
        y = rand() * h;
      for (let i = 0; i < 35; i++) {
        const a = rand() * tau,
          r = rand() ** 0.6 * (35 + rand() * 90),
          u = x + r * cos(a),
          v = y + r * sin(a);
        bg.strokeStyle = '#e3dce9';
        bg.globalAlpha = rand() * 0.14;
        bg.lineWidth = 0.6;
        line(bg, x, y, u, v);
        bg.globalAlpha = rand() * 0.58;
        dot(bg, u, v, rand() * 1.3, '#e3e6fd');
      }
      halo(bg, x, y, 24, '#d2defa');
    }
    ry = live ? h / 2 - (w < 760 ? 102 : 96) : h * 0.5;
    reset();
    draw(0);
    schedule();
  }
  const position = (i, j) => {
    const lo = Math.floor(j),
      a = points[i][lo],
      b = points[i][Math.ceil(j)];
    return [a.x + (b.x - a.x) * (j - lo), a.y + (b.y - a.y) * (j - lo)];
  };
  function go(index, urgent = false) {
    target = index;
    hurry = urgent;
    until = 0;
    heat = t + 1.5;
    if (paused) {
      spoke = slots[target][1];
      radius = slots[target][2];
      draw(0);
    }
  }
  function draw(dt) {
    if (!w || !h || !c) return;
    // Rotate a tensioned dome in camera space, then project each silk junction.
    const small = w < 760,
      turn = yaw + (small ? 0.055 : 0.14) * sin(t * 0.31),
      tilt = pitch + (small ? 0.14 : 0.29) + 0.04 * sin(t * 0.45),
      ct = cos(turn), st = sin(turn), cp = cos(tilt), sp = sin(tilt),
      height = small ? 0.32 : 0.48,
      focal = small ? 5 : 3.8,
      centerScale = focal / (focal - height * ct * cp),
      ox = w / 2 + panX, oy = h * (live ? 0.5 : 0.46) + panY,
      cx = ox + rx * zoom * height * st * centerScale,
      cy = oy - ry * zoom * height * ct * sp * centerScale,
      entry = paused ? 1 : Math.min(1, t / 1.25);
    c.clearRect(0, 0, w, h);
    c.drawImage(dust, 0, 0, w, h);
    c.lineCap = 'round';
    for (let i = 0; i < 36; i++) {
      const a = (i * tau) / 36 - Math.PI / 2 + (w > 560 ? 0.036 : 0.009) * sin(i * 11.21);
      for (let j = 0; j < 15; j++) {
        const p = points[i][j],
          r = (j / 10) * zoom * (1 + (w > 540 ? 0.062 : 0.01) * sin(i * 3.8 + j * 0.42));
        const wobble = sin(4 * i + j * 0.47) * 1.8 + sin(i * 2.13 + t * 0.65) * 2.8;
        const u = r / zoom, x = u * cos(a), y = u * sin(a),
          z = height * Math.exp(-3.6 * u * u) + u * 0.07 * sin(4 * a + u * 3 + t * 0.55),
          depth = z * ct - x * st,
          scale = focal / (focal - depth * cp - y * sp),
          bx = ox + rx * zoom * (x * ct + z * st) * scale + r * wobble,
          by = oy + ry * zoom * (y * cp - depth * sp) * scale + r * sin(8 * i + j * 0.3 + t * 0.5) * 3;
        p.scale = scale;
        let ax = 0,
          ay = 0;
        if (pointer && !paused) {
          const dx = pointer.x - bx,
            dy = pointer.y - by,
            pull = 0.43 * Math.max(0, 1 - Math.hypot(dx, dy) / 110);
          ax = dx * pull;
          ay = dy * pull;
        }
        const step = dt * 11;
        p.vx = (p.vx + (ax - (p.dx || 0)) * step) * Math.exp(-dt * 7);
        p.vy = (p.vy + (ay - (p.dy || 0)) * step) * Math.exp(-dt * 7);
        p.dx = (p.dx || 0) + p.vx * step;
        p.dy = (p.dy || 0) + p.vy * step;
        p.x = bx + p.dx;
        p.y = by + p.dy;
      }
    }
    const limit = 14 * entry;
    for (let i = 0; i < 36; i++) {
      const a = points[i],
        b = points[(i + 1) % 36];
      c.globalAlpha = 1;
      const slot = slots.findIndex(([, s, j]) => s === i && j > 0),
        n = nodes[slot],
        risk = n && ['warn', 'bad'].includes(n.state);
      const active = slot >= 0 && (slot === hover || (slot === target && (selected || t < heat)));
      const hue = hues[n?.state] || '#c0f3e4';
      c.strokeStyle = active || risk ? hue + 'ba' : '#dce5ff' + (i % 3 ? '36' : '86');
      c.lineWidth = active ? 1.3 : 0.72;
      c.beginPath();
      c.moveTo(cx, cy);
      for (let j = 1; j <= limit; j++)
        c.lineTo(a[j].x + (risk || active ? sin(t * 24 - j * 1.2) * 2.6 : 0), a[j].y);
      c.stroke();
      if (n && n.state !== 'off' && !paused && entry === 1 && Number.isFinite(n.ms)) {
        const u =
          ((t * (0.12 + Math.min(0.42, 70 / Math.max(1, n.ms || 650))) + i * 0.36) % 1) * slots[slot][2];
        const [x, y] = position(i, u);
        halo(c, x, y, 7, hue);
        dot(c, x, y, 1.35, '#fff');
      }
      if (risk) {
        const p = a[slots[slot][2]],
          wave = (t % 1.9) / 1.9;
        c.strokeStyle = hue;
        c.globalAlpha = (1 - wave) * 0.8;
        c.beginPath();
        c.arc(p.x, p.y, 8 + wave * 90, 0, tau);
        c.stroke();
        c.globalAlpha = 1;
      }
      for (let j = 1; j <= limit; j++) {
        const p = a[j],
          q = b[j],
          f = 0.96 + 0.016 * sin(i * 6 + j * 0.8 + t * 0.7);
        c.globalAlpha = clamp(0.86 + (p.scale - 1) * 3, 0.31, 1);
        c.lineWidth = (j % 5 === 0 ? 1.15 : 0.78) * p.scale ** 3;
        c.strokeStyle =
          'rgba(211,235,235,' +
          ((j % 5 === 0 ? 0.48 : 0.27) + 0.11 * sin(i * 3 + j * 0.5)) * (j > 10 ? 0.56 : 1) +
          ')';
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.quadraticCurveTo(cx + ((p.x + q.x) * 0.5 - cx) * f, cy + ((p.y + q.y) * 0.5 - cy) * f, q.x, q.y);
        c.stroke();
        const dew = sin(i * 313 + j * 99.72);
        if (dew > 0.2) dot(c, p.x, p.y, 0.55 + dew * 0.58, '#ddffffaa');
        if (!light && dew > 0.43) {
          const k = 0.45 + 0.39 * sin(i * 12 + j * 3 + t * 0.42);
          const gx = p.x + (q.x - p.x) * k,
            gy = p.y + (q.y - p.y) * k;
          dot(c, gx, gy, 0.8, '#f4fcff99');
        }
        if (dew > 0.91 && !light) {
          halo(c, p.x, p.y, 17, '#d9ebff');
          c.lineWidth = 0.45;
          c.strokeStyle = '#eefaff9a';
          line(c, p.x - 7, p.y, p.x + 7, p.y);
          line(c, p.x, p.y - 5, p.x, p.y + 5);
          dot(c, p.x, p.y, 1.4, 'white');
        }
      }
    }
    c.globalAlpha = 1;
    for (let i = 0; i < nodes.length; i++) {
      const [, s, j] = slots[i],
        p = points[s][j],
        pin = pins.children[i],
        hue = hues[nodes[i].state];
      pin.style.transform =
        'translate3d(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px,0) translate(-50%,-50%) scale(' + clamp(p.scale,0.9,1.12) + ')';
      pin.style.opacity = entry * 14 >= j ? '1' : '0';
      halo(c, p.x, p.y, 25 + sin(t * 2 + i) * 4, hue);
      if (nodes[i].id === 'pdf' && wrap > t) {
        c.strokeStyle = '#caffef';
        c.lineWidth = 1;
        for (let k = 0; k < 6; k++) {
          c.beginPath();
          c.ellipse(p.x, p.y, 32, 13, k * 0.55, 0, (1 - (wrap - t) / 3) * tau);
          c.stroke();
        }
      }
    }
    if (until && t > until && !selected && live) {
      go(route.length ? route.shift() : 1 + Math.floor(Math.random() * 17), route.length > 0);
    }
    const [, s, j] = slots[target],
      goal = s === spoke ? j : 0;
    if (radius === 0) spoke = s;
    const delta = clamp(goal - radius, -dt * (hurry ? 18 : 3.5), dt * (hurry ? 18 : 3.5));
    if (entry === 1) radius += delta;
    if (Math.abs(radius - goal) < 0.001) radius = goal;
    if (radius === j && spoke === s && !until) until = t + (route.length ? 0.16 : 2.8);
    let [x, y] = position(spoke, radius);
    if (entry < 1) {
      y = cy * (1 - Math.pow(1 - entry, 3));
      c.strokeStyle = '#ceebef';
      line(c, cx, 0, cx, y);
    }
    const desired = delta ? (spoke * tau) / 36 - Math.PI / 2 + (delta < 0 ? Math.PI : 0) : angle;
    angle += Math.atan2(sin(desired - angle), cos(desired - angle)) * Math.min(1, dt * 13);
    stride += Math.abs(delta) * 2 + dt * (live ? 0.42 : 1.1);
    if (!paused && dt) {
      trail.push([x, y]);
      if (trail.length > 28) trail.shift();
    }
    if (trail.length > 1) {
      c.beginPath();
      c.strokeStyle = '#e4fffbb5';
      c.lineWidth = 1.1;
      trail.forEach(([u, v]) => c.lineTo(u, v));
      c.stroke();
    }
    if (!live) {
      halo(c, x, y, Math.min(rx, ry) * 0.72, '#f4284c');
      c.strokeStyle = '#ffe7e52e';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(x, y, Math.min(rx, ry) * 0.4, 0, tau);
      c.stroke();
    }
    spider(
      c,
      x,
      y + sin(t * 2) * 1.3,
      live ? angle : Math.PI / 2 + 0.16 * sin(t * 0.65),
      stride,
      live ? (w < 520 ? 0.48 : 0.7) * points[spoke][Math.round(radius)].scale : Math.min(2.3, Math.min(w, h) / 231),
      hues[nodes[target]?.state] || '#ff344c',
    );
  }
  function schedule() {
    if (!visible || document.hidden || frame || paused || !c) return;
    frame = requestAnimationFrame((now) => {
      frame = 0;
      if (now - prev >= (light || slow > 30 ? 31 : 14)) {
        if (prev && now - prev > 29) slow++;
        const dt = prev ? Math.min(0.04, (now - prev) / 1000) : 0.016;
        prev = now;
        t += dt;
        draw(dt);
      }
      schedule();
    });
  }
  function mode() {
    motion.setAttribute('aria-label', (motion.title = paused ? 'Resume animation' : 'Pause animation'));
    motion.dataset.icon = paused ? 'play' : 'pause';
    document.body.classList.toggle('still', paused);
    draw(0);
    schedule();
  }
  motion.onclick = () => {
    paused = !paused;
    mode();
  };
  reduced.onchange = () => {
    paused = reduced.matches;
    mode();
  };
  document.addEventListener('visibilitychange', () => {
    prev = 0;
    schedule();
  });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    prev = 0;
    schedule();
  }).observe(box);
  new ResizeObserver(resize).observe(box);
  const zoomBy = (f) => {
    zoom = clamp(zoom * f, w < 400 ? 1 : 0.91, 2.8);
    draw(0);
  };
  document.querySelector('#plus').onclick = () => zoomBy(1.2);
  document.querySelector('#minus').onclick = () => zoomBy(1 / 1.2);
  document.querySelector('#fit').onclick = () => {
    reset();
    draw(0);
  };
  box.onwheel = (e) => {
    if (live) {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.001));
    }
  };
  box.onpointerdown = (e) => {
    if (!live || e.target.closest('button')) return;
    box.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, e);
    hold = e;
  };
  box.onpointermove = (e) => {
    const b = box.getBoundingClientRect();
    pointer = { x: e.clientX - b.left, y: e.clientY - b.top };
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, e);
    if (touches.size === 2) {
      const [a, b] = [...touches.values()],
        d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (dist) zoomBy(d / dist);
      dist = d;
      hold = null;
    } else if (hold) {
      const dx = e.clientX - hold.clientX, dy = e.clientY - hold.clientY;
      if (zoom > 1.05 || e.shiftKey) {
        panX = clamp(panX + dx, -w / 2, w / 2);
        panY = clamp(panY + dy, -h / 2, h / 2);
      } else {
        yaw = clamp(yaw + dx * 2 / w, -0.74, 0.74);
        pitch = clamp(pitch - dy * 2 / h, -0.87, 0.5);
      }
      hold = e;
      if (paused) draw(0);
    }
  };
  box.onpointerleave = () => (pointer = null);
  box.onpointerup = box.onpointercancel = (e) => {
    touches.delete(e.pointerId);
    dist = 0;
    hold = null;
    pointer = null;
  };
  mode();
  return {
    update(data, manual, added) {
      const old = nodes;
      live = true;
      nodes = slots.map(([id]) => data.find((n) => n.id === id));
      pins.replaceChildren(
        ...nodes.map((n, i) => {
          const btn = document.createElement('button');
          btn.className = 'pin ' + n.state;
          btn.setAttribute('aria-label', n.name + ' · ' + n.metric);
          const b = document.createElement('b'),
            small = document.createElement('small');
          b.textContent = labels[n.id];
          small.textContent = n.metric;
          btn.append(b, small);
          btn.onmouseenter = () => (hover = i);
          btn.onmouseleave = () => (hover = -1);
          btn.onclick = () => open(n.id);
          return btn;
        }),
      );
      const index = ['bad', 'warn']
        .map((s) => nodes.findIndex((n, i) => i && n.state === s && old[i]?.state !== s))
        .find((i) => i > 0);
      if (!old.length) {
        t = paused ? 2 : 0;
        trail.length = 0;
        resize();
      }
      if (manual) route = nodes.map((_, i) => i).slice(1);
      if (added) wrap = t + 3;
      go(index ?? (added ? slots.findIndex(([id]) => id === 'pdf') : manual ? route.shift() : target), true);
      draw(0);
    },
    visit(id) {
      selected = !!id;
      route = [];
      go(
        Math.max(
          0,
          slots.findIndex(([key]) => key === id),
        ),
        true,
      );
    },
    rescan() {
      route = slots.map((_, i) => i).slice(1);
      go(route.shift(), true);
    },
  };
}
