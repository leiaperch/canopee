// Écran de chargement : progression et anecdotes sur les espèces.
import { SPECIES } from '../sim/species.js';
export class Loading {
  constructor() { this.e = document.getElementById('load'); this.b = document.getElementById('lb'); this.t = document.getElementById('lt'); this.f = document.getElementById('lf'); this.i = document.getElementById('li'); this.n = Math.floor(Math.random() * SPECIES.length); this.fact(); this.go(); }
  go() { clearInterval(this.k); this.k = setInterval(() => this.fact(), 5200); }
  fact() { this.n = (this.n + 7) % SPECIES.length; const s = SPECIES[this.n]; this.i.src = `./assets/thumbs/${s.model}.webp`; this.f.innerHTML = `<b>${s.nm}</b>${s.fact}`; }
  say(t) { this.t.textContent = t; }
  set(p) { this.b.style.transform = `scaleX(${Math.max(0.03, Math.min(1, p))})`; }
  paint() { return new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30))); }
  show(t) { clearTimeout(this.h); this.say(t); this.set(0.1); this.fact(); this.go(); this.e.style.display = ''; this.e.style.opacity = 1; }
  hide() { this.set(1); this.h = setTimeout(() => { this.e.style.opacity = 0; this.h = setTimeout(() => { this.e.style.display = 'none'; clearInterval(this.k); }, 650); }, 250); }
  fail(t) { clearInterval(this.k); this.say('Impossible de démarrer'); this.f.innerHTML = `<b>Que faire ?</b>${t}`; }
}
