const circle = Math.PI * 2;
const clamp = value => Math.min(1, Math.max(0, value));
const smooth = value => value * value * (3 - 2 * value);

export function createPortal({ mode = 'light', duration, cover, stage = document.documentElement, origin } = {}) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (!width || !height) return null;
  const x = origin?.x ?? Math.round(width * (width > 760 ? .56 : .5));
  const y = origin?.y ?? Math.round(height * .48);
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + 20;
  const opening = origin?.radius ?? Math.min(106, reach * .23);
  const expansionStart = origin ? 0 : .25;
  const density = Math.min(devicePixelRatio || 1, 1.25, Math.sqrt(1_850_000 / (width * height)));
  const unit = width > 620 ? 1 : .76;
  const direction = mode === 'dark' ? -1 : 1;
  const amber = mode === 'dark' ? '255,143,67' : '255,169,85';
  const ember = mode === 'dark' ? '233,65,19' : '222,86,24';
  const white = '255,240,201';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  ctx.lineCap = 'round';

  // A fixed seed gives the sparks a coherent orbit without a frame-by-frame jump.
  let seed = mode === 'dark' ? 46937 : 77041;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sparks = Array.from({ length: width > 620 ? 185 : 105 }, () => ({
    angle: random() * circle,
    phase: random(),
    life: 145 + random() * 240,
    speed: 18 + random() * 92,
    length: 4 + random() * 15,
    heat: random(),
    direction: random() > .22 ? 1 : -1,
  }));
  let frame;
  let resolveAnimation;

  function radiusAt(t) {
    if (t < expansionStart) return 7 + (opening - 7) * (1 - (1 - t / expansionStart) ** 3);
    return opening + (reach - opening) * smooth(clamp((t - expansionStart) / (.87 - expansionStart)));
  }

  function color(rgb, opacity) {
    return `rgba(${rgb},${opacity})`;
  }

  function ring(radius, weight, tint) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, circle);
    ctx.lineWidth = weight * unit;
    ctx.strokeStyle = tint;
    ctx.stroke();
  }

  function drawStrand(radius, angle, length, intensity, index) {
    const startX = x + Math.cos(angle) * radius;
    const startY = y + Math.sin(angle) * radius;
    const endX = x + Math.cos(angle + length) * radius;
    const endY = y + Math.sin(angle + length) * radius;
    const gradient = ctx.createLinearGradient(startX, startY, endX, endY);
    gradient.addColorStop(0, color(ember, 0));
    gradient.addColorStop(.43, color(amber, intensity * .7));
    gradient.addColorStop(.78, color(white, intensity));
    gradient.addColorStop(1, color(amber, 0));
    ctx.beginPath();
    const steps = Math.max(15, Math.min(52, Math.ceil(radius / 11)));
    for (let i = 0; i <= steps; i++) {
      const theta = angle + length * i / steps;
      const offset = (Math.sin(theta * 29 + index * 2.2) * 1.5 +
        Math.sin(theta * 67 - index) * .85) * unit;
      const px = x + Math.cos(theta) * (radius + offset);
      const py = y + Math.sin(theta) * (radius + offset);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = gradient;
    ctx.lineWidth = (index % 2 ? 1.3 : 2.1) * unit;
    ctx.stroke();
  }

  function drawHotspot(radius, angle, intensity) {
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    const spread = 20 * unit;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, spread);
    glow.addColorStop(0, color(white, intensity * .58));
    glow.addColorStop(.24, color(amber, intensity * .35));
    glow.addColorStop(1, color(ember, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(px - spread, py - spread, spread * 2, spread * 2);
  }

  function draw(t, radius) {
    ctx.clearRect(0, 0, width, height);
    if (cover) {
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, circle);
      ctx.fillStyle = cover;
      ctx.fill('evenodd');
    }
    const ignition = origin ? 1 : smooth(clamp(t / .12));
    const intensity = ignition * (1 - smooth(clamp((t - .77) / .23)));
    if (!intensity) return;
    const spread = 26 * unit;
    const halo = ctx.createRadialGradient(x, y, Math.max(0, radius - spread), x, y, radius + spread);
    halo.addColorStop(0, color(ember, 0));
    halo.addColorStop(.31, color(ember, intensity * .12));
    halo.addColorStop(.5, color(amber, intensity * .34));
    halo.addColorStop(.68, color(amber, intensity * .13));
    halo.addColorStop(1, color(ember, 0));
    ring(radius, 2 * spread / unit, halo);

    ring(radius, 5.2, color('115,48,25', intensity * .61));
    ring(radius, 2.7, color(amber, intensity * .9));
    ring(radius, .92, color(white, intensity * .91));
    const spin = direction * (t * 4.1 + Math.sin(t * 3) * .22);
    for (let i = 0; i < 7; i++) {
      const offset = (i % 4 - 1.1) * 3.3 * unit;
      const length = (i % 2 ? 1.12 : .68) * direction;
      drawStrand(radius + offset, spin + i * .91, length, intensity, i);
    }
    drawHotspot(radius, spin + .98 * direction, intensity);
    drawHotspot(radius, spin + 3.34 * direction, intensity * .78);
    drawHotspot(radius, spin + 5.12 * direction, intensity * .62);

    // Batch sparks with the same color, opacity and stroke width.
    const trails = new Map();
    for (const spark of sparks) {
      const age = (t * duration / spark.life + spark.phase) % 1;
      if (age * spark.life > t * duration) continue;
      const earlier = radiusAt(Math.max(0, t - age * spark.life / duration));
      const distance = Math.max(2, radius + (earlier - radius) * .21 +
        spark.speed * age * spark.direction * unit);
      const angle = spark.angle + spin + direction * age * .27;
      const px = x + Math.cos(angle) * distance;
      const py = y + Math.sin(angle) * distance;
      if (px < -35 || py < -35 || px > width + 35 || py > height + 35) continue;
      const tail = angle - direction * spark.length * unit / Math.max(distance, 22);
      const tailRadius = distance - spark.direction * (2 + spark.speed * .06) * unit;
      const alpha = intensity * (1 - age) ** 1.4 * (.38 + spark.heat * .62);
      const tint = spark.heat > .72 ? white : spark.heat > .31 ? amber : ember;
      const weight = spark.heat > .84 ? 1.8 : .83;
      const opacity = Math.round(alpha * 12) / 12;
      if (!opacity) continue;
      const stroke = color(tint, opacity);
      const bucket = weight + stroke;
      if (!trails.has(bucket)) trails.set(bucket, { path: new Path2D(), stroke, weight });
      const { path } = trails.get(bucket);
      path.moveTo(x + Math.cos(tail) * tailRadius, y + Math.sin(tail) * tailRadius);
      path.lineTo(px, py);
    }
    for (const { path, stroke, weight } of trails.values()) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = weight * unit;
      ctx.stroke(path);
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    resolveAnimation?.();
  }

  function play(onRadius, start = document.timeline?.currentTime ?? performance.now()) {
    return new Promise(resolve => {
      resolveAnimation = resolve;
      function tick(now) {
        const t = clamp((now - start) / duration);
        const radius = radiusAt(t);
        onRadius?.(radius);
        draw(t, radius);
        if (t < 1) frame = requestAnimationFrame(tick);
        else resolve();
      }
      frame = requestAnimationFrame(tick);
    });
  }

  const clip = radius => `circle(${radius}px at ${x}px ${y}px)`;
  const keyframes = [
    { clipPath: clip(opening), offset: expansionStart, easing: 'cubic-bezier(.333333, 0, .666667, 1)' },
    { clipPath: clip(reach), offset: .87 },
    { clipPath: clip(reach), offset: 1 },
  ];
  if (expansionStart) keyframes.unshift({ clipPath: clip(7), offset: 0, easing: 'cubic-bezier(.333333, 1, .666667, 1)' });
  return { canvas, x, y, keyframes, play, stop };
}
