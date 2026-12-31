export class Rng {
  constructor(s) { this.s = s >>> 0 || 1; }
  f() { let t = (this.s += 0x6d2b79f5); this.s >>>= 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  r(a, b) { return a + (b - a) * this.f(); }
  i(a, b) { return Math.floor(this.r(a, b + 1)); }
  p(c) { return this.f() < c; }
  pick(a) { return a[Math.floor(this.f() * a.length)]; }
  n() { return (this.f() + this.f() + this.f() + this.f() - 2) * 1.0; } // ~ normale, sd≈0.58
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
