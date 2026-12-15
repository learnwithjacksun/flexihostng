/** Tiny dependency-free confetti + fireworks on a full-screen canvas. Returns a stop function. */

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  shape: "rect" | "circle" | "spark";
  life: number; // seconds left
  maxLife: number;
  gravity: number;
  drag: number;
  wobble: number;
  wobbleSpeed: number;
};

const COLORS = ["#a35cf0", "#6e00b3", "#d6b4ff", "#fb923c", "#ffd54a", "#34d399", "#f472b6", "#60a5fa"];
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export function startCelebration(canvas: HTMLCanvasElement, { duration = 5 }: { duration?: number } = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0;
  let h = 0;
  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const parts: Particle[] = [];

  /** A cannon: a cone of confetti shot from a point. angle in degrees (0 = right, 90 = up). */
  const cannon = (x: number, y: number, angle: number, spread: number, count: number, power: number) => {
    for (let i = 0; i < count; i++) {
      const a = ((angle + rand(-spread / 2, spread / 2)) * Math.PI) / 180;
      const v = power * rand(0.55, 1);
      parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: -Math.sin(a) * v,
        size: rand(6, 11),
        color: pick(COLORS),
        rot: rand(0, Math.PI * 2),
        vr: rand(-10, 10),
        shape: Math.random() < 0.25 ? "circle" : "rect",
        life: rand(3.2, 5),
        maxLife: 5,
        gravity: 900,
        drag: 1.6,
        wobble: rand(0, Math.PI * 2),
        wobbleSpeed: rand(6, 14),
      });
    }
  };

  /** A firework: a ring/sphere of glowing sparks that fade as they fall. */
  const firework = (x: number, y: number) => {
    const color = pick(COLORS);
    const count = 70;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.05, 0.05);
      const v = rand(160, 420);
      parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: rand(2, 3.5),
        color: Math.random() < 0.3 ? "#ffd54a" : color,
        rot: 0,
        vr: 0,
        shape: "spark",
        life: rand(0.9, 1.5),
        maxLife: 1.5,
        gravity: 260,
        drag: 2.4,
        wobble: 0,
        wobbleSpeed: 0,
      });
    }
  };

  // Choreography: opening blast, side cannons, then fireworks and rolling bursts.
  const timers: ReturnType<typeof setTimeout>[] = [];
  const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
  const cannonPower = () => Math.min(1500, Math.max(900, h * 1.35));

  at(0, () => {
    cannon(w * 0.5, h * 0.62, 90, 100, 140, cannonPower() * 0.85);
    cannon(0, h, 60, 40, 90, cannonPower());
    cannon(w, h, 120, 40, 90, cannonPower());
  });
  for (let i = 1; i <= 6; i++) {
    at(i * 450, () => {
      cannon(0, h, rand(55, 75), 35, 40, cannonPower());
      cannon(w, h, rand(105, 125), 35, 40, cannonPower());
    });
  }
  for (let i = 0; i < 7; i++) {
    at(500 + i * 520, () => firework(rand(w * 0.15, w * 0.85), rand(h * 0.12, h * 0.45)));
  }
  at(1600, () => cannon(w * 0.5, h * 0.7, 90, 160, 120, cannonPower() * 0.9));

  let last = performance.now();
  const start = last;
  let raf = 0;
  let stopped = false;

  const frame = (now: number) => {
    if (stopped) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0 || p.y > h + 40) {
        parts.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.wobble += p.wobbleSpeed * dt;

      const fade = Math.min(1, p.life / (p.maxLife * 0.35));
      ctx.globalAlpha = p.shape === "spark" ? Math.min(1, p.life / (p.maxLife * 0.6)) : fade;
      ctx.fillStyle = p.color;
      if (p.shape === "spark") {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        // Flutter: squash one axis so pieces look like they tumble.
        ctx.scale(1, Math.cos(p.wobble));
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    if ((now - start) / 1000 > duration && parts.length === 0) return stop();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  function stop() {
    stopped = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    window.removeEventListener("resize", resize);
    ctx?.clearRect(0, 0, w, h);
  }
  return stop;
}
