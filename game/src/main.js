import './ui/style.css'; import { View, QUAL } from './render/view.js'; import { Game } from './sim/game.js'; import { demoZoo } from './sim/demo.js'; import { UI } from './ui/ui.js'; import { bindInput } from './ui/input.js'; import { Sound } from './ui/audio.js'; import { store } from './ui/store.js'; import { Loading } from './ui/loading.js';
const $ = (i) => document.getElementById(i), ld = new Loading(), Q = new URLSearchParams(location.search);
let last = performance.now();
const app = (window.app = {
  sound: new Sound(), speed: 1, playing: false, G: null, opt: { q: (navigator.deviceMemory || 8) < 6 ? 'moyenne' : 'haute', vol: 0.7, autoq: true, ...JSON.parse(store.get('opt') || '{}') },
  saveOpt() { store.put('opt', JSON.stringify(this.opt)); },
  setQual(k, auto) { this.opt.q = k; if (!auto) this.opt.autoq = false; this.saveOpt(); this.V.setQuality(k); this.low = 0; },
  listen(G) { G.on((t, d) => { const u = this.ui; if (G !== this.G || !this.playing) return; if (t === 'log' && (d.ref?.big || d.lv === 'bad')) { u.toast(d.t, d.lv === 'bad' ? 'bad' : '', d.lv === 'bad' ? 'triangle-alert' : 'sparkles'); } if (t === 'event' && d) u.event(); if (['goal', 'level', 'birth', 'research'].includes(t)) this.sound.ui('good'); if (t === 'escape') this.sound.ui('bad'); if (t === 'over') { this.speed = 0; store.del('sauto'); store.del('mauto'); u.over(); } if (t === 'week') { this.save('auto'); const h = G.S.hist.at(-1); if (this.speed < 8 && h) u.toast(`Semaine close : ${h.vis.toLocaleString('fr-FR')} visiteurs, ${h.op >= 0 ? '+' : ''}${G.eur(h.op)}`, '', 'wallet'); } if (t === 'animals' || t === 'staff') u.hud(); }); },
  // laisse l'écran de chargement s'afficher, prépare le parc, puis dévoile la scène
  async enter(t, f) { ld.show(t); await ld.paint(); try { f(); this.V.camera(9); ld.set(0.55); await ld.paint(); this.V.frame(0.016, 0); await this.V.models(); ld.set(0.9); await ld.paint(); this.V.frame(0.016, 0); } finally { last = performance.now(); ld.hide(); } },
  play(G) { this.G = G; this.V.setGame(G); this.listen(G); this.playing = true; this.speed = 1; this.ui.mount(); Object.assign(this.V.t, { x: 112, z: 196, d: 58, yaw: 0.3, pit: 0.62 }); this.V.follow = null; },
  start(o) { this.enter('Vos terrains vous attendent', () => { this.play(Game.create(o)); this.save('auto'); this.ui.help(); }); },
  save(k) { try { const S = this.G.S; if (S.over) return false; const ok = store.put('s' + k, this.G.save()); return ok !== false && store.put('m' + k, JSON.stringify({ zoo: S.zoo, date: this.G.date(), money: Math.round(S.money), n: S.animals.length, t: Date.now() })) !== false; } catch (e) { console.warn(e); return false; } },
  load(k) { const j = store.get('s' + k); this.enter('Retour au parc', () => { try { this.play(Game.load(j)); } catch (e) { console.warn(e); this.ui.toast('Cette sauvegarde est illisible.', 'bad', 'circle-alert'); } }); },
  toTitle() { if (this.playing) this.save('auto'); this.playing = false; const G = (this.G = demoZoo(Game)); this.V.setGame(G); this.V.follow = null; this.V.ox = 0; this.V.grid(false); this.V.overlay([]); this.V.ghost(null); this.V.select(null); this.th = 0; this.ui.title(); },
});
window.onBack = () => app.ui.back(); window.onHide = () => { if (app.playing) app.save('auto'); app.sound.c?.suspend(); app.hidden = true; }; window.onShow = () => { app.hidden = false; last = performance.now(); app.sound.c?.resume(); }; document.addEventListener('visibilitychange', () => (document.hidden ? window.onHide() : window.onShow()));
let tk = 0;
// Visite guidée derrière l'écran titre
const SHOTS = [[150, 168, 25, -1.15, 0.17, 18.4], [146, 137, 23, 2.35, 0.2, 7.2], [112, 160, 66, 0.4, 0.4, 14], [80, 136, 30, 0.9, 0.22, 9.5]];
function tour(dt) { const a = app; a.th += dt; const n = Math.floor(a.th / 14) % SHOTS.length, s = SHOTS[n], f = (a.th % 14) / 14, V = a.V, t = V.t; if (n !== a.tn || a.th === dt) { a.tn = n; Object.assign(V.v, { d: s[2], yaw: s[3] - 0.12, pit: s[4] }); V.f.set(s[0], 0, s[1]); a.G.S.h = s[5]; } Object.assign(t, { x: s[0], z: s[1], d: s[2], yaw: s[3] - 0.12 + f * 0.24, pit: s[4] }); }
function frame(now) {
  requestAnimationFrame(frame); if (app.hidden) return; const dt = Math.max(0.001, Math.min(0.1, (now - last) / 1000)); last = now; const V = app.V, G = app.G; if (!G) return; const run = app.playing ? (G.S.ev || G.S.over || app.ui.mod.style.display !== 'none' ? 0 : app.speed) : 0.35;
  if (app.fling && app.playing) { V.pan(app.fling.x * dt * 1000, app.fling.y * dt * 1000); app.fling.x *= Math.exp(-dt * 6); app.fling.y *= Math.exp(-dt * 6); if (Math.hypot(app.fling.x, app.fling.y) < 0.01) app.fling = null; }
  if (run) G.step(dt * run); if (!app.playing) tour(dt); V.frame(dt, run); app.sound.update(dt, G, V.v.d, V.sky.nightK, !run); if (app.playing && (tk += dt) > 0.5) { tk = 0; app.ui.tick(); }
  if (app.opt.autoq && !Q.get('q') && V.n > 200 && V.scale <= 0.61 && V.fps < 25) { if ((app.low = (app.low || 0) + dt) > 4) { const k = Object.keys(QUAL), i = k.indexOf(app.opt.q); if (i > 0) app.setQual(k[i - 1], true); app.low = -5; } } else app.low = Math.max(0, (app.low || 0) - dt);
}
(async () => {
  const V = (app.V = new View($('c'))); app.ui = new UI(app); app.sound.vol = app.opt.vol; app.sound.on = app.opt.vol > 0; ld.say('Plantation des arbres'); await V.load((p) => ld.set(p * 0.6)); ld.say('Réveil des animaux'); ld.set(0.66); await ld.paint(); V.setQuality(Q.get('q') || app.opt.q); if (Q.get('q')) V.auto = false; V.onThunder = () => app.sound.thunder(); V.onLost = () => { if (app.playing) app.save('auto'); location.reload(); }; addEventListener('resize', () => V.resize());
  app.toTitle(); await V.models(); ld.set(0.8); ld.say('Lever du soleil'); await ld.paint(); app.th = 0; tour(0.001); V.camera(9); V.frame(0.05, 1); await V.models(); ld.set(0.95); await ld.paint(); V.frame(0.05, 1); bindInput($('c'), app); last = performance.now(); requestAnimationFrame(frame); ld.set(1); ld.hide(); window.ready = 1;
})().catch((e) => { console.error(e.stack || e); ld.fail('Le moteur 3D n’a pas pu démarrer. Mettez à jour « Android System WebView » dans le Play Store, puis relancez.'); });
