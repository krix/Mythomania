/**
 * Kleine Partikel-Engine für die Götterschlacht: Funken, Rauch, Ringe und Geschosse auf einem Canvas.
 * Keine Abhängigkeiten, läuft nur, solange Partikel leben.
 */
interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  kind: "spark" | "smoke" | "glow" | "ring" | "streak";
  grow: number;
  angle: number;
}

export interface BurstOpts {
  count?: number;
  color?: string | string[];
  speed?: number;
  size?: number;
  life?: number;
  gravity?: number;
  kind?: P["kind"];
  spread?: number;
  dir?: number;
}

const pick = <T,>(a: T | T[]): T => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);

export class Fx {
  private ctx: CanvasRenderingContext2D;
  private ps: P[] = [];
  private raf = 0;
  private last = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.max(1, Math.round(this.w * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.h * this.dpr));
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.ps = [];
  }

  burst(x: number, y: number, o: BurstOpts = {}): void {
    const n = o.count ?? 14;
    const spread = o.spread ?? Math.PI * 2;
    const dir = o.dir ?? 0;
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread;
      const sp = (o.speed ?? 220) * (0.35 + Math.random() * 0.9);
      const life = (o.life ?? 0.55) * (0.6 + Math.random() * 0.7);
      this.add({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life,
        max: life,
        size: (o.size ?? 3) * (0.6 + Math.random() * 0.9),
        color: pick(o.color ?? "#ffd27a"),
        gravity: o.gravity ?? 260,
        drag: 2.2,
        kind: o.kind ?? "spark",
        grow: o.kind === "smoke" ? 2.2 : 0,
        angle: a,
      });
    }
  }

  /** Expandierender Ring, z. B. Druckwelle bei starken Treffern. */
  ring(x: number, y: number, color = "#fff", size = 60, life = 0.4): void {
    this.add({ x, y, vx: 0, vy: 0, life, max: life, size, color, gravity: 0, drag: 0, kind: "ring", grow: 1, angle: 0 });
  }

  /** Leuchtender Blitz an einer Stelle. */
  flash(x: number, y: number, color = "#fff", size = 50, life = 0.22): void {
    this.add({ x, y, vx: 0, vy: 0, life, max: life, size, color, gravity: 0, drag: 0, kind: "glow", grow: 0.6, angle: 0 });
  }

  /** Geschoss fliegt von a nach b, zieht eine Spur und ruft am Ende onHit auf. */
  shot(a: { x: number; y: number }, b: { x: number; y: number }, ms: number, color: string, onHit?: () => void): void {
    const t0 = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / ms);
      const e = t * t * (3 - 2 * t);
      const x = a.x + (b.x - a.x) * e;
      const y = a.y + (b.y - a.y) * e - Math.sin(t * Math.PI) * 14;
      this.flash(x, y, color, 16, 0.12);
      this.burst(x, y, { count: 2, color, speed: 40, size: 2.4, life: 0.3, gravity: 0 });
      if (t < 1) requestAnimationFrame(step);
      else onHit?.();
    };
    step();
  }

  private add(p: P): void {
    this.ps.push(p);
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    c.globalCompositeOperation = "lighter";
    this.ps = this.ps.filter((p) => (p.life -= dt) > 0);
    for (const p of this.ps) {
      const k = p.life / p.max;
      p.vx *= Math.max(0, 1 - p.drag * dt);
      p.vy = p.vy * Math.max(0, 1 - p.drag * dt) + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      c.globalAlpha = Math.max(0, k);
      if (p.kind === "ring") {
        c.strokeStyle = p.color;
        c.lineWidth = 4 * k + 1;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (1 - k) + 6, 0, Math.PI * 2);
        c.stroke();
      } else if (p.kind === "glow") {
        const r = p.size * (1 + (1 - k) * p.grow);
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, p.color);
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.x, p.y, r, 0, Math.PI * 2);
        c.fill();
      } else if (p.kind === "smoke") {
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = Math.max(0, k * 0.5);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (1 + (1 - k) * p.grow), 0, Math.PI * 2);
        c.fill();
        c.globalCompositeOperation = "lighter";
      } else if (p.kind === "streak") {
        c.strokeStyle = p.color;
        c.lineWidth = p.size;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
        c.stroke();
      } else {
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    if (this.ps.length) this.raf = requestAnimationFrame(this.tick);
    else {
      this.raf = 0;
      c.clearRect(0, 0, this.w, this.h);
    }
  };
}
