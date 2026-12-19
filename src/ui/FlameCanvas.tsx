import { useEffect, useRef } from "react";

/**
 * Flammen als kleines Partikelsystem auf einem Canvas (additives Mischen).
 * Alle Instanzen teilen sich eine Animationsschleife, die nur läuft, solange Flammen sichtbar sind.
 * Kein CSS-Blur und keine Filter: die Flammenwirkung entsteht aus weichen Sprites.
 */

const W = 96;
const H = 120;
const STAGES = 24;

type Particle = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; phase: number; ember: boolean; base?: boolean };

/** Farbverlauf eines Partikels über seine Lebenszeit: weißgelb, gelb, orange, rot, dunkles Rot. */
function stageColor(t: number): [number, number, number, number] {
  const stops: [number, [number, number, number, number]][] = [
    [0, [255, 235, 170, 0.9]],
    [0.12, [255, 205, 70, 0.9]],
    [0.35, [255, 120, 20, 0.85]],
    [0.68, [215, 40, 8, 0.6]],
    [1, [90, 15, 5, 0]],
  ];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      const k = (t - t0) / (t1 - t0);
      return [0, 1, 2, 3].map((j) => c0[j] + (c1[j] - c0[j]) * k) as [number, number, number, number];
    }
  }
  return stops[stops.length - 1][1];
}

let sprites: HTMLCanvasElement[] | null = null;
function getSprites(): HTMLCanvasElement[] {
  if (sprites) return sprites;
  sprites = [];
  for (let s = 0; s < STAGES; s++) {
    const [r, g, b, a] = stageColor(s / (STAGES - 1));
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const x = c.getContext("2d")!;
    const grad = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, `rgba(${r | 0},${g | 0},${b | 0},${a})`);
    grad.addColorStop(0.45, `rgba(${r | 0},${g | 0},${b | 0},${a * 0.55})`);
    grad.addColorStop(1, `rgba(${r | 0},${g | 0},${b | 0},0)`);
    x.fillStyle = grad;
    x.fillRect(0, 0, 32, 32);
    sprites.push(c);
  }
  return sprites;
}

class Flame {
  ps: Particle[] = [];
  seed = Math.random() * 100;
  constructor(public ctx: CanvasRenderingContext2D) {
    // Vorlauf, damit die Flamme sofort gefüllt ist
    for (let i = 0; i < 90; i++) this.step(1 / 30);
  }
  t = 0;
  spawn() {
    const ember = Math.random() < 0.06;
    if (!ember && Math.random() < 0.3) {
      // flacher Glutteppich, verbindet die Zungen am Boden
      this.ps.push({ x: Math.random() * W, y: H - 2, vx: 0, vy: -(30 + Math.random() * 25), age: 0, life: 0.55 + Math.random() * 0.3, size: 10 + Math.random() * 6, phase: Math.random() * 6.28, ember: false, base: true });
      return;
    }
    // Sieben Zungen mit unabhängig schwankender Höhe, damit einzelne Flammenspitzen entstehen
    const k = (Math.random() * 7) | 0;
    const power = 0.55 + 0.45 * Math.sin(this.t * (2.1 + k * 0.7) + k * 1.9 + this.seed) * 0.5 + 0.22 * Math.sin(this.t * 5.3 + k);
    const mid = 1 - Math.abs((k - 3) / 3) * 0.4;
    const x = ((k + 0.5) / 7) * W + (Math.random() + Math.random() - 1) * 8;
    this.ps.push({
      x,
      y: H + 2,
      vx: (Math.random() - 0.5) * 5,
      vy: -(ember ? 55 + Math.random() * 45 : (130 + Math.random() * 50) * Math.max(0.4, power) * mid),
      age: 0,
      life: ember ? 1.3 + Math.random() * 0.9 : 0.8 + Math.random() * 0.4,
      size: ember ? 1.6 + Math.random() * 1.2 : 8 + Math.random() * 6,
      phase: Math.random() * 6.28,
      ember,
    });
  }
  step(dt: number) {
    this.t += dt;
    const n = 3 + Math.round(Math.random() * 2);
    for (let i = 0; i < n; i++) this.spawn();
    const ps = this.ps;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.age += dt;
      if (p.age >= p.life) {
        ps.splice(i, 1);
        continue;
      }
      p.vx += Math.sin(p.age * 8 + p.phase + this.seed) * 16 * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.ember) p.vy *= 1 - 0.35 * dt;
    }
  }
  draw() {
    const ctx = this.ctx;
    const sp = getSprites();
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.ps) {
      const t = p.age / p.life;
      if (p.ember) {
        ctx.globalAlpha = 1 - t;
        const s = p.size * (1 - t * 0.5);
        ctx.drawImage(sp[2], p.x - s, p.y - s, s * 2, s * 2);
        continue;
      }
      const stage = Math.min(STAGES - 1, (t * (STAGES - 1)) | 0);
      // Anfang weich einblenden, Größe schrumpft zur Spitze
      ctx.globalAlpha = Math.min(1, t * 6) * 0.4;
      const s = p.size * (1 - t * 0.75);
      if (p.base) ctx.drawImage(sp[stage], p.x - s * 1.2, p.y - s, s * 2.4, s * 2);
      else ctx.drawImage(sp[stage], p.x - s * 0.85, p.y - s * 1.9, s * 1.7, s * 3.8);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

const active = new Set<Flame>();
let raf = 0;
let last = 0;
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  for (const f of active) {
    f.step(dt);
    f.draw();
  }
  raf = active.size ? requestAnimationFrame(loop) : 0;
}

export function FlameCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const flame = new Flame(ctx);
    flame.draw();
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    active.add(flame);
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    return () => {
      active.delete(flame);
    };
  }, []);
  return <canvas ref={ref} className="bl-fcanvas" width={W} height={H} />;
}
