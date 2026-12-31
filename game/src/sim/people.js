// Visiteurs (groupes) et personnel : déplacements, besoins, tâches.
import { N, CELL, BUILDINGS, DECOS, ROLES, FENCES, ENRICH } from './data.js';
import { SP } from './species.js';
import { clamp } from './rng.js';
import { ix } from './build.js';
const FIRST = 'Camille Nora Hugo Inès Malik Jeanne Théo Aïcha Lucas Manon Yanis Clara Samir Louise Antoine Fatou Gabin Léa Karim Zoé Paul Élise Omar Agathe Jules Maëlys Bilal Rose Nathan Lina Victor Sofia Adrien Chloé Mehdi Alice Rémi Salomé Thomas Awa'.split(' ');
const LAST = 'Martin Bernard Dubois Petit Moreau Laurent Girard Roux Fontaine Mercier Blanc Garnier Faure Lambert Chevalier Benali Diallo Nguyen Costa Lopez Marchand Perrin Leroy Haddad Colin Vidal Renaud Barbier Arnaud Traoré'.split(' ');
export const cx = (c) => ((c % N) + 0.5) * CELL, cz = (c) => (((c / N) | 0) + 0.5) * CELL;
const GSPEED = 3.1, SSPEED = 5.2;

export const peopleMixin = {
  // ---------- visiteurs
  spawnGroup() {
    const r = this.rng, S = this.S, k = r.p(0.62) ? r.i(1, 3) : 0, n = r.p(0.8) ? 2 : 1, c = r.p(0.5) ? ix(27, 53) : ix(28, 53);
    const g = { id: this.nid(), c, x: cx(c), z: cz(c) + 5, tx: cx(c), tz: cz(c), n, k, m: r.r(12, 38) * (n + k * 0.7), hu: r.r(5, 45), th: r.r(5, 40), bl: r.r(0, 35), en: r.r(75, 100), sat: 60, st: 'walk', goal: null, seen: [], sp: [], look: r.i(0, 1e6), off: r.r(-1.1, 1.1), dir: 0, t: 0, edu: 0, spent: 0, thoughts: [] };
    const price = S.ticket * (n + k * 0.68), w = this.gw; this.earn('billets', price * w); S.day.vis += (n + k) * w; const v = this.perceived(); g.sat += clamp((v - S.ticket) * 1.4, -16, 9);
    S.guests.push(g); return g;
  },
  think(g, t, d) { if (d) g.sat = clamp(g.sat + d, 0, 100); g.thoughts.unshift(t); if (g.thoughts.length > 4) g.thoughts.pop(); const y = this.S.day.th; y[t] = (y[t] || 0) + 1; },
  chooseGoal(g) {
    const S = this.S, r = this.rng, h = S.h, tooLate = h > this.closeH() - 0.9;
    const nearest = (types) => { let b = null, bd = 1e9; for (const q of S.bld) if (types(BUILDINGS[q.type], q) && q.on && q.cond > 12) { const f = this.bldField(q)[g.c]; if (f >= 0 && f + (q.load || 0) * 1.2 < bd) { bd = f + (q.load || 0) * 1.2; b = q; } } return b; };
    const go = (b, need) => { g.goal = { k: 'bld', id: b.id, need }; return true; };
    if (tooLate || g.en < 8 || g.sat < 14) { if (!g.shop && g.sat > 55 && g.m > 15 && h < this.closeH() - 0.2) { const b = nearest((d) => d.sells === 'gift'); g.shop = 1; if (b && r.p(0.75)) return go(b, 'gift'); } g.goal = { k: 'exit' }; if (g.sat < 14) this.think(g, 'Quelle déception, on s’en va.', 0); return true; }
    if (g.bl > 68) { const b = nearest((d) => d.sells === 'wc'); if (b) return go(b, 'wc'); g.bl = 40; this.think(g, 'Introuvables, les toilettes…', -9); }
    if (g.th > 62 && g.m > 4) { const b = nearest((d) => d.sells === 'drink') || nearest((d) => d.sells === 'food'); if (b) return go(b, 'drink'); g.th = 35; this.think(g, 'On meurt de soif, ici.', -7); }
    if ((g.hu > 66 || (h > 11.8 && h < 13.8 && g.hu > 42)) && g.m > 9) { const b = nearest((d) => d.sells === 'food'); if (b) return go(b, 'food'); g.hu = 38; this.think(g, 'Rien à manger dans ce parc.', -7); }
    if (g.k && !g.play && r.p(0.25)) { const b = nearest((d) => d.sells === 'play'); g.play = 1; if (b) return go(b, 'play'); }
    if (g.en < 34) { let bd = 24, bb = null; for (const d of S.deco) if (DECOS[d.type].rest && (d.use || 0) < DECOS[d.type].rest * 2) { const q = Math.abs((d.c % N) - (g.c % N)) + Math.abs(((d.c / N) | 0) - ((g.c / N) | 0)); if (q < bd && this.pathA[d.c]) { bd = q; bb = d; } } if (bb && this.cellField(bb.c)[g.c] >= 0) { g.goal = { k: 'rest', id: bb.id, c: bb.c }; return true; } g.en = 48; this.think(g, 'On aimerait s’asseoir un peu.', -4); }
    if (!g.eduV && r.p(0.2)) { const b = nearest((d) => d.sells === 'edu'); g.eduV = 1; if (b) return go(b, 'edu'); }
    let best = null, bs = 0; for (const e of S.enc) { if (g.seen.includes(e.id) || !e.att) continue; const f = this.encField(e)[g.c]; if (f < 0) continue; const v = (e.att + 8) * r.r(0.6, 1.4) / (6 + f); if (v > bs) { bs = v; best = e; } }
    if (best) { g.goal = { k: 'enc', id: best.id }; return true; }
    if (!g.seen.length) this.think(g, 'Mais… où sont les animaux ?', -28); else if (g.seen.length < 4) this.think(g, 'Déjà fini ? C’est un peu court.', -8);
    g.sat = clamp(g.sat + Math.min(9, g.sp.length * 0.9), 0, 100); g.en = Math.min(g.en, 7); if (!g.shop) return this.chooseGoal(g); g.goal = { k: 'exit' }; return true;
  },
  goalField(g) { const q = g.goal; if (q.k === 'exit') return this.exitField(); if (q.k === 'enc') { const e = this.enc(q.id); return e && this.encField(e); } if (q.k === 'bld') { const b = this.S.bld.find((o) => o.id === q.id); return b && this.bldField(b); } return this.cellField(q.c); },
  stepGuests(dt, dh) {
    const S = this.S, r = this.rng, rain = S.wx.k === 'pluie' || S.wx.k === 'orage', hot = Math.max(0, this.outdoor() - 26);
    for (let i = S.guests.length - 1; i >= 0; i--) {
      const g = S.guests[i]; g.hu += dh * 7.5; g.th += dh * (9 + hot * 1.3); g.bl += dh * 8.5; g.en -= dh * (5.2 + g.k * 0.6 + hot * 0.3); if (rain) g.sat -= dh * 1.1;
      if (g.st !== 'walk') { g.t -= dh; if (g.t <= 0) this.endStay(g); continue; }
      const dx = g.tx - g.x, dz = g.tz - g.z, d = Math.hypot(dx, dz), v = GSPEED * dt * (0.75 + g.en / 300);
      if (d > v) { g.x += dx / d * v; g.z += dz / d * v; g.dir = Math.atan2(dx, dz); continue; }
      g.x = g.tx; g.z = g.tz; if (g.gone) { S.guests.splice(i, 1); this.leave(g); continue; }
      if (!this.pathA[g.c]) { g.gone = 1; continue; }
      if (!g.goal) this.chooseGoal(g); const f = this.goalField(g); if (!f || f[g.c] < 0) { if (g.goal.k === 'exit') { g.gone = 1; } g.goal = null; g.en -= 3; if (g.en < 2) g.gone = 1; continue; }
      if (f[g.c] === 0) { this.arrive(g); continue; }
      const n = this.next(f, g.c); if (n < 0) { g.goal = null; continue; } g.c = n; g.tx = cx(n) + g.off; g.tz = cz(n) + g.off * 0.7;
      const l = S.litter[n] || 0; if (l > 3) { g.sat -= 0.5; if (r.p(0.05)) this.think(g, 'C’est sale par ici.', -3); }
      if (r.p(0.012) && g.trash) this.dropTrash(g);
    }
  },
  dropTrash(g) { const S = this.S; g.trash--; for (const d of S.deco) if (DECOS[d.type].bin && d.fill < 100 && Math.abs((d.c % N) - (g.c % N)) < 4 && Math.abs(((d.c / N) | 0) - ((g.c / N) | 0)) < 4) { d.fill = Math.min(100, d.fill + 0.55 * this.gw ** 0.6); return; } S.litter[g.c] = Math.min(12, (S.litter[g.c] || 0) + 1); },
  arrive(g) {
    const S = this.S, q = g.goal, r = this.rng, pers = (g.n + g.k) * this.gw / 7; g.goal = null;
    if (q.k === 'exit') { g.tx = g.x + r.r(-2, 2); g.tz = g.z + 9; g.gone = 1; return; }
    if (q.k === 'rest') { const d = S.deco.find((o) => o.id === q.id); if (d) d.use = (d.use || 0) + 1; g.st = 'rest'; g.t = 0.35; g.w = q.id; return; }
    if (q.k === 'enc') {
      const e = this.enc(q.id); g.seen.push(q.id); if (!e) return; g.st = 'watch'; g.w = e.id; let bx = 0, bz = 0, bd = 1e9; for (const c of e.cells) { const d = Math.hypot(cx(c) - g.x, cz(c) - g.z); if (d < bd) { bd = d; bx = cx(c); bz = cz(c); } } g.dir = Math.atan2(bx - g.x, bz - g.z);
      const L = this.inEnc(e.id); if (!L.length) { g.t = 0.05; this.think(g, 'Cet enclos est vide.', -3); return; }
      const vis = FENCES[e.fence].view * (1 - 0.28 * e.veg) * (this.zooGuides?.has(e.id) ? 1.35 : 1); let v = 0; const ks = [...new Set(L.map((a) => a.sp))];
      for (const k of ks) { const l = L.filter((a) => a.sp === k), wel = l.reduce((m, a) => m + a.wel, 0) / l.length, sp = SP[k], baby = l.some((a) => a.age < 30) ? 1.35 : 1; const asleep = sp.act !== 'jour' && S.h > 10 && S.h < 17 ? 0.8 : 1; const fresh = g.sp.includes(k) ? 0.35 : 1; if (fresh === 1) g.sp.push(k); v += (sp.pop / 100) * vis * baby * asleep * fresh * (wel < 45 ? -1.1 : 0.45 + wel / 130); if (wel < 45) this.think(g, `Le ${sp.nm.replace(/^./, (c) => c.toLowerCase())} a l’air malheureux.`, -6); else if (baby > 1 && r.p(0.5)) this.think(g, `Un bébé ! Trop mignon.`, 3); else if (v > 0.8 && r.p(0.35)) this.think(g, `Splendide, ${sp.nm.replace(/^./, (c) => c.toLowerCase())} !`, 1); }
      g.sat = clamp(g.sat + v * 6.4, 0, 100); if (this.zooGuides?.has(e.id)) { g.edu += 2; g.sat = Math.min(100, g.sat + 2.5); } g.edu += 0.35; e.crowd = Math.min(3, (e.crowd || 0) + pers / 45); e.vis += pers * 7; g.t = 0.22 + 0.4 * clamp(v, 0, 1.4) + r.r(0, 0.12); return;
    }
    const b = S.bld.find((o) => o.id === q.id); if (!b) return; const d = BUILDINGS[b.type]; b.load = b.load || 0;
    if (b.load + pers * 0.5 > d.cap) { g.st = 'queue'; g.t = 0.12; g.q = (g.q || 0) + 1; g.goalB = q; if (g.q > 4) { g.q = 0; g.goalB = null; g.sat -= 5; this.think(g, `Trop d’attente (${d.nm.replace(/^./, (c) => c.toLowerCase())}).`, 0); if (q.need === 'wc') g.bl = 45; if (q.need === 'food') g.hu = 40; if (q.need === 'drink') g.th = 38; } return; }
    b.load += pers; g.st = 'use'; g.q = 0; g.w = b.id; g.need = q.need; g.pers = pers; g.t = { food: b.type === 'restaurant' ? 0.75 : 0.25, drink: 0.15, wc: 0.12, gift: 0.3, play: 0.6, edu: 0.4 }[d.sells];
  },
  endStay(g) {
    const S = this.S, r = this.rng, st = g.st; g.st = 'walk';
    if (st === 'queue') { if (g.goalB) { g.goal = g.goalB; g.goalB = null; } return; }
    if (st === 'rest') { const d = S.deco.find((o) => o.id === g.w); if (d) d.use = Math.max(0, (d.use || 1) - 1); g.en = Math.min(100, g.en + 38); g.sat += 1; return; } if (st === 'watch') return;
    const b = S.bld.find((o) => o.id === g.w); if (!b) return; b.load = Math.max(0, (b.load || 0) - g.pers); const d = BUILDINGS[b.type], n = g.n + g.k;
    if (d.sells === 'wc') { g.bl = 0; b.dirt = Math.min(100, (b.dirt || 0) + 0.9 * this.gw ** 0.5); if (b.dirt > 60) this.think(g, 'Des toilettes répugnantes !', -8); return; }
    if (d.sells === 'play') { g.sat = Math.min(100, g.sat + 6); g.en = Math.min(100, g.en + 16); return; } if (d.sells === 'edu') { g.edu += 5; g.sat = Math.min(100, g.sat + 4); return; }
    const fair = d.price * (d.sells === 'gift' ? 0.75 + g.sat / 220 : 1.05), ratio = b.price / fair, want = clamp(1.55 - 0.62 * ratio ** 1.6, 0, 1); if (!r.p(want)) { this.think(g, `${d.nm} : bien trop cher.`, -3); if (d.sells === 'food') g.hu = 45; if (d.sells === 'drink') g.th = 42; return; }
    const cnt = d.sells === 'gift' ? Math.min(n, r.p(0.4 + g.k * 0.15) ? r.i(1, 2) : 0) : n, sum = Math.min(cnt * b.price, g.m); if (sum <= 0) return; const q = sum / b.price; g.m -= sum; g.spent += sum;
    const noct = this.nocturne() ? 1.12 : 1; this.earn(d.sells === 'gift' ? 'boutiques' : 'restauration', sum * this.gw * noct); this.pay('marchandises', q * d.unit * this.gw); b.rev += sum * this.gw; b.cust += q * this.gw;
    if (d.sells === 'food') { g.hu = Math.max(0, g.hu - d.power); g.th = Math.min(100, g.th + 10); g.trash = (g.trash || 0) + 2; g.sat += b.type === 'restaurant' ? 7 : 2; if (b.type === 'restaurant') { g.en = Math.min(100, g.en + 34); g.th = 5; } } if (d.sells === 'drink') { g.th = Math.max(0, g.th - d.power); g.bl += 12; g.trash = (g.trash || 0) + 1; g.sat += 1.5; } if (d.sells === 'gift') g.sat += 2; g.sat = clamp(g.sat, 0, 100);
  },
  leave(g) { const D = this.S.day, w = (g.n + g.k) * this.gw; D.out += w; D.satW += g.sat * w; D.eduW += Math.min(g.edu, 14) * w; D.sp += g.sp.length * w; D.spent += g.spent * this.gw; },

  // ---------- personnel
  makeStaff(role, lvl) { const r = this.rng, skill = clamp(lvl ?? 1 + Math.abs(r.n()) * 3.2, 1, 5), w = Math.round(ROLES[role].wage * (0.8 + skill * 0.13) * r.r(0.94, 1.08) / 5) * 5; return { id: this.nid(), role, nm: r.pick(FIRST) + ' ' + r.pick(LAST), skill: Math.round(skill * 10) / 10, wage: w, ask: w, fat: 10, mor: 74, asg: [], since: this.S.week, x: cx(ix(28, 50)), z: cz(ix(28, 50)), c: ix(28, 50), st: 'off', t: 0, task: null, done: 0, dir: 0, train: 0 }; },
  refreshHire() { const S = this.S, r = this.rng; S.hire = S.hire.filter((h) => h.exp > S.week); for (const k in ROLES) while (S.hire.filter((h) => h.role === k).length < 3) { const s = this.makeStaff(k); s.exp = S.week + r.i(2, 6); S.hire.push(s); } },
  hire(id) { const S = this.S, h = S.hire.find((q) => q.id === id); if (!h) return { ok: false }; const c = Math.round(h.wage * 0.5); if (S.money < c) return { ok: false, why: 'Trésorerie insuffisante.' }; this.pay('salaires', c); S.hire = S.hire.filter((q) => q !== h); delete h.exp; h.since = S.week; h.st = 'idle'; S.staff.push(h); this.stat('embauches'); this.emit('staff'); return { ok: true, s: h }; },
  fire(s) { const c = Math.round(s.wage * clamp((this.S.week - s.since) / 26, 1, 8)); this.pay('salaires', c); this.S.staff = this.S.staff.filter((q) => q !== s); for (const q of this.S.staff) q.mor = clamp(q.mor - 4, 0, 100); this.emit('staff'); return { ok: true, c }; },
  train(s) { const c = Math.round(700 + s.skill * 520); if (s.skill >= 5) return { ok: false, why: 'Compétence maximale atteinte.' }; if (s.train) return { ok: false, why: 'Déjà en formation.' }; const r = this.afford(c); if (r.ok) { this.pay('formation', c); s.train = 2; s.st = 'off'; s.task = null; s.mor = clamp(s.mor + 8, 0, 100); } return r; },
  covers(s, e) { return !s.asg.length || s.asg.includes(e.id); },
  findTask(s) {
    const S = this.S, taken = new Set(S.staff.filter((q) => q !== s && q.task).map((q) => q.task.k + q.task.id)), L = [], add = (k, id, pr, tgt, t) => { if (taken.has(k + id)) return; const d = Math.hypot(tgt[0] - s.x, tgt[1] - s.z); L.push({ k, id, v: pr - d * 0.09, tgt, t }); };
    const gate = (e) => { const v = this.viewCells(e); if (!v.length) { const a = this.around(e.cells); return [cx(a[0]), cz(a[0]), -1]; } const c = v[(e.id * 7) % v.length]; return [cx(c), cz(c), c]; };
    const esc = S.animals.filter((a) => a.loc === 'esc');
    if (s.role === 'soigneur') for (const e of S.enc) { if (!this.covers(s, e)) continue; const n = this.inEnc(e.id).length; if (n) { if (e.feed < 0.35 && !e.noFood) add('feed', e.id, 90 - e.feed * 60, gate(e), 0.42); const w = e.enr.find((q) => q.q < 45 || q.nov < 40); if (w) add('enrich', e.id, 34, gate(e), 0.3); } if (e.dirt > 28) add('clean', e.id, e.dirt * 0.85, gate(e), 0.5); if (e.water > 0 && e.wq < 62) add('water', e.id, 80 - e.wq * 0.7, gate(e), 0.5); }
    if (s.role === 'veto') { for (const a of esc) add('catch', a.id, 200 + SP[a.sp].danger * 10, [a.x ?? s.x + 8, a.z ?? s.z - 8, -2], 0.5); for (const a of S.animals) { if (a.loc !== 'enc') continue; const e = this.enc(a.enc); if (!e || !this.covers(s, e)) continue; if (a.dis && !a.dis.treat && (a.dis.known || a.hea < 78 || S.week - a.chk > 3)) add('heal', a.id, 120 - a.hea * 0.4 + (a.dis.known ? 30 : 0), gate(e), 0.55); else if (S.week - a.chk > 6) add('check', a.id, 20 + (S.week - a.chk) * 2, gate(e), 0.28); } }
    if (s.role === 'entretien') { for (const c in S.litter) if (S.litter[c] > 1) add('sweep', +c, 22 + S.litter[c] * 6, [cx(+c), cz(+c), +c], 0.1); for (const d of S.deco) if (d.fill > 45) add('bin', d.id, d.fill * 0.8, [cx(d.c), cz(d.c), d.c], 0.12); for (const b of S.bld) if ((b.dirt || 0) > 25) { const f = this.around(this.footprint(b.type, b.x, b.z, b.rot)).find((c) => this.pathA[c]); if (f !== undefined) add('wc', b.id, b.dirt * 1.1, [cx(f), cz(f), f], 0.25); } }
    if (s.role === 'educateur') for (const e of S.enc) if (e.att && this.covers(s, e) && S.h > 9) add('talk', e.id, 20 + e.att * 0.4 + this.rng.r(0, 45), gate(e), 1.1);
    if (s.role === 'securite') { for (const a of esc) add('guard', a.id, 180, [a.x ?? s.x + 8, a.z ?? s.z - 8, -2], 0.5); const ks = Object.keys(S.path); if (ks.length) { const c = +this.rng.pick(ks); add('patrol', c, 5, [cx(c), cz(c), c], 0.15); } }
    if (s.role === 'technicien') { for (const e of S.enc) if (e.cond < 82 && this.covers(s, e)) add('fence', e.id, 105 - e.cond, gate(e), 0.6); for (const b of S.bld) if (b.cond < 80) { const f = this.around(this.footprint(b.type, b.x, b.z, b.rot)).find((c) => this.pathA[c]); add('repair', b.id, 100 - b.cond, f !== undefined ? [cx(f), cz(f), f] : [b.x * CELL, b.z * CELL, -1], 0.7); } }
    L.sort((a, b) => b.v - a.v); return L[0] || null;
  },
  stepStaff(dt, dh) {
    const S = this.S, work = S.h >= 7 && S.h < 19.2 && !S.strike; this.zooGuides = new Set();
    for (const s of S.staff) {
      if (!work || s.train) { if (s.st !== 'off') { s.st = 'off'; s.task = null; } s.fat = Math.max(0, s.fat - dh * (this.has('repos') ? 5.2 : 3.0)); continue; }
      if (s.st === 'off') { s.st = 'idle'; s.t = this.rng.r(0, 0.4); s.x = cx(ix(28, 51)); s.z = cz(ix(28, 51)); s.c = ix(28, 51); }
      if (s.st === 'idle') { s.t -= dh; s.fat = Math.max(0, s.fat - dh * 1.5); if (s.t > 0) continue; const k = this.findTask(s); if (!k) { s.t = 0.4; continue; } s.task = k; s.st = 'go'; }
      if (s.st === 'go') {
        const k = s.task; if (k.k === 'catch' || k.k === 'guard') { const a = S.animals.find((q) => q.id === k.id); if (!a || a.loc !== 'esc') { s.st = 'idle'; s.t = 0; s.task = null; continue; } k.tgt[0] = a.x ?? k.tgt[0]; k.tgt[1] = a.z ?? k.tgt[1]; }
        let gx = k.tgt[0], gz = k.tgt[1], v = SSPEED * dt * (1 - s.fat / 260); const tc = k.tgt[2];
        if (tc >= 0 && this.pathA[s.c] && this.pathA[tc]) { const f = this.cellField(tc); if (f[s.c] > 0) { if (s.nc == null || s.nc === s.c) s.nc = this.next(f, s.c); if (s.nc >= 0) { gx = cx(s.nc) + 0.9; gz = cz(s.nc) - 0.9; } } }
        const dx = gx - s.x, dz = gz - s.z, d = Math.hypot(dx, dz);
        if (d > Math.max(v, k.k === 'catch' ? 3.5 : 0.2)) { s.x += dx / d * Math.min(v, d); s.z += dz / d * Math.min(v, d); s.dir = Math.atan2(dx, dz); if (s.nc == null || !(tc >= 0)) { const x = Math.floor(s.x / CELL), z = Math.floor(s.z / CELL); if (x >= 0 && z >= 0 && x < N && z < N) s.c = ix(x, z); } continue; }
        if (s.nc != null && s.nc !== tc && s.nc >= 0) { s.c = s.nc; s.nc = null; continue; } if (tc >= 0) s.c = tc; s.nc = null; s.st = 'work'; s.t = k.t * (1.35 - s.skill * 0.12) * (1 + s.fat / 150) * (1.25 - s.mor / 300);
        const e = ['feed', 'clean', 'enrich', 'water', 'talk', 'fence'].includes(k.k) ? this.enc(k.id) : ['heal', 'check'].includes(k.k) ? this.enc(S.animals.find((a) => a.id === k.id)?.enc) : null; if (e) { const c = e.cells.reduce((m, q) => Math.hypot(cx(q) - s.x, cz(q) - s.z) < Math.hypot(cx(m) - s.x, cz(m) - s.z) ? q : m); s.dir = Math.atan2(cx(c) - s.x, cz(c) - s.z); }
      }
      if (s.st === 'work') { if (s.task.k === 'talk') this.zooGuides.add(s.task.id); s.t -= dh; s.fat = clamp(s.fat + dh * (s.role === 'educateur' ? 3.6 : 5.2), 0, 100); if (s.t <= 0) { this.finishTask(s); s.task = null; s.st = 'idle'; s.t = 0.03 + (s.fat > 85 ? 0.7 : 0); s.done++; } }
    }
  },
  finishTask(s) {
    const S = this.S, k = s.task, q = 0.7 + s.skill * 0.09, e = this.enc(k.id), r = this.rng;
    switch (k.k) {
      case 'feed': if (e) this.feedEnc(e); break;
      case 'clean': if (e) { e.dirt = Math.max(0, e.dirt - 68 * q); if (r.p(0.0035 * this.D.bad * (1 + s.fat / 60) * (6 - s.skill) / 4)) { const l = this.inEnc(e.id).filter((a) => SP[a.sp].danger >= 1); if (l.length) this.escape(r.pick(l), 'portillon mal refermé'); } } break;
      case 'water': if (e) { e.wq = Math.min(100, e.wq + 60 * q); this.pay('energie', e.cells.length * e.water * 6); } break;
      case 'enrich': if (e) for (const w of e.enr) if (w.q < 70 || w.nov < 60) { this.pay('soins', ENRICH[w.k].cost * 0.12); w.q = 100; w.nov = 100; } break;
      case 'heal': case 'check': { const a = S.animals.find((o) => o.id === k.id); if (a) { if (k.k === 'heal') this.treat(a); else { a.chk = S.week; if (a.dis && r.p(0.6 + s.skill * 0.08)) this.treat(a); } } break; }
      case 'catch': { const a = S.animals.find((o) => o.id === k.id); if (a && a.loc === 'esc') { if (r.p(0.45 + s.skill * 0.09 + (S.staff.some((o) => o.task?.k === 'guard' && o.task.id === a.id) ? 0.2 : 0))) this.recapture(a); } break; }
      case 'sweep': { const x = k.id % N, z = (k.id / N) | 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) delete S.litter[ix(x + i, z + j)]; break; }
      case 'bin': { const d = S.deco.find((o) => o.id === k.id); if (d) d.fill = 0; break; } case 'wc': { const b = S.bld.find((o) => o.id === k.id); if (b) b.dirt = 0; break; }
      case 'fence': if (e) { const add = Math.min(100 - e.cond, 60 * q); this.pay('entretien', add * e.cells.length * 0.5); e.cond += add; } break; case 'repair': { const b = S.bld.find((o) => o.id === k.id); if (b) { const add = Math.min(100 - b.cond, 55 * q); this.pay('entretien', add * BUILDINGS[b.type].up * 0.02); b.cond += add; } break; }
    }
  },
};
