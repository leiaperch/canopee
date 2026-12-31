// Animaux : besoins, bien-être (5 domaines), génétique, reproduction, maladies, mouvements entre parcs.
import { SP, SPECIES, NAMES, IUCN_W } from './species.js';
import { FENCES, SHELTERS, ENRICH, DISEASES, FOODS, DIETS, BUILDINGS } from './data.js';
import { clamp, lerp } from './rng.js';
const WK = 52;
export const LOCI = ['Fertilité', 'Immunité', 'Longévité', 'Docilité'];
export const animalMixin = {
  sp(a) { return SP[a.sp]; },
  inEnc(id) { return this.S.animals.filter((a) => a.enc === id && a.loc === 'enc'); },
  enc(id) { return this.S.enc.find((e) => e.id === id); },
  years(a) { return a.age / WK; },
  adult(a) { return a.age >= SP[a.sp].mat * WK; },
  growth(a) { const m = Math.max(0.6, Math.min(SP[a.sp].mat, 7)) * WK, t = clamp(a.age / m, 0, 1); return lerp(0.32, 1, Math.pow(t, 0.62)); },
  // --- génétique : 8 locus (2 par caractère), allèles de 0 à 9 ; pedigree pour la parenté
  founder(sp, fam) { const r = this.rng, base = 2 + ((fam * 7 + sp.length * 3) % 5); return Array.from({ length: 8 }, () => [clamp(Math.round(base + r.n() * 3.4), 0, 9), clamp(Math.round(base + r.n() * 3.4), 0, 9)]); },
  gene(a, t) { const g = a.g, q = (g[t * 2][0] + g[t * 2][1] + g[t * 2 + 1][0] + g[t * 2 + 1][1]) / 36; return q; },
  hetero(a) { return a.g.filter((q) => q[0] !== q[1]).length / 8; },
  kin(a, b) {
    const ped = this.S.ped, memo = this._kin || (this._kin = new Map());
    const go = (x, y) => {
      if (x == null || y == null) return 0; if (x === y) { const p = ped[x]; return p ? 0.5 * (1 + go(p[0], p[1])) : 0.5; }
      if (typeof x === 'string' && typeof y === 'string') return 0;
      if (typeof x === 'string' || (typeof y === 'number' && y > x)) [x, y] = [y, x];
      const k = x + '|' + y; if (memo.has(k)) return memo.get(k); const p = ped[x], v = p ? 0.5 * (go(p[0], y) + go(p[1], y)) : 0; memo.set(k, v); return v;
    }; return go(a, b);
  },
  inbreed(a) { const p = this.S.ped[a.id]; return p ? this.kin(p[0], p[1]) : 0; },
  // valeur génétique : 1 = lignée rare dans la population du parc et du réseau
  genValue(a) { const o = this.S.animals.filter((q) => q.sp === a.sp && q !== a); if (!o.length) return 1; return clamp(1 - (o.reduce((m, q) => m + this.kin(a.id, q.id), 0) / o.length) * 2.2, 0.15, 1); },
  makeAnimal(spId, o = {}) {
    const S = this.S, r = this.rng, sp = SP[spId], id = this.nid(), sex = o.sex || (r.p(0.5) ? 'M' : 'F'), fam = o.fam ?? r.i(0, 13);
    const a = { id, sp: spId, sex, nm: o.nm || this.freeName(sex), age: Math.round(o.age ?? r.r(sp.mat * 0.8, sp.life * 0.45) * WK), orig: o.orig || 'Réseau', sire: null, dam: null, g: o.g || this.founder(spId, fam), loc: 'enc', enc: 0, hun: 20, thi: 10, str: 25, bor: 25, hea: r.r(88, 100), wel: 70, dom: [80, 75, 90, 70, 70], dis: null, preg: null, contra: false, lastB: -99, since: S.week, hist: [], kids: 0, chk: S.week };
    S.ped[id] = o.sire ? [o.sire, o.dam] : [`${spId}:m${fam}`, `${spId}:f${fam}_${r.i(0, 2)}`]; if (o.sire) { a.sire = o.sire; a.dam = o.dam; } return a;
  },
  freeName(sex) { const used = new Set(this.S.animals.map((a) => a.nm)), l = NAMES[sex].filter((n) => !used.has(n)); return l.length ? this.rng.pick(l) : this.rng.pick(NAMES[sex]) + ' ' + this.rng.pick(['II', 'III', 'IV', 'V']); },
  value(a) { const sp = SP[a.sp], y = this.years(a); return Math.round((sp.fee * (0.7 + 0.6 * this.genValue(a)) * (y > sp.life * 0.75 ? 0.35 : 1) * (0.5 + a.hea / 200)) / 10) * 10; },
  // --- marché du réseau d'échanges
  refreshMarket() {
    const S = this.S, r = this.rng; S.market = S.market.filter((m) => m.exp > S.week && !m.sold);
    const pool = SPECIES.filter((s) => s.lvl <= S.level || this.D.free); const want = Math.min(26, 10 + pool.length * 0.6);
    let guard = 0; while (S.market.length < want && guard++ < 80) {
      const have = {}; for (const m of S.market) have[m.a.sp] = (have[m.a.sp] || 0) + 1;
      const sp = r.pick(pool); if ((have[sp.id] || 0) >= 4) continue;
      const zoos = ['Beauval', 'Leipzig', 'Édimbourg', 'Prague', 'Vienne', 'Rotterdam', 'Doué', 'Copenhague', 'Zurich', 'Lisbonne', 'Cologne', 'Anvers']; const o = r.pick(zoos);
      const n = sp.grp[0] >= 6 ? r.i(3, 6) : sp.grp[0] >= 3 ? r.i(1, 3) : 1, fam = r.i(0, 13);
      // un lot : même provenance, animaux souvent apparentés
      const lot = []; for (let i = 0; i < n; i++) lot.push(this.makeAnimal(sp.id, { orig: 'Zoo de ' + o, fam: r.p(0.55) ? fam : r.i(0, 13), sex: i === 0 ? (r.p(0.45) ? 'M' : 'F') : r.p(0.3) ? 'M' : 'F' }));
      if (r.p(0.10)) lot[0].dis = { k: this.pickDis(sp, true), wk: 0, known: false };
      const fee = lot.reduce((m, a) => m + sp.fee * r.r(0.8, 1.2) * (this.years(a) > sp.life * 0.6 ? 0.6 : 1), 0);
      S.market.push({ id: this.nid(), a: lot[0], lot, fee: Math.round(fee / 10) * 10, trans: Math.round((250 + sp.mass * 2.1 + sp.fee * 0.03) / 10) * 10, exp: S.week + r.i(3, 9) });
    }
  },
  quarFree() { return this.S.bld.filter((b) => b.type === 'quarantaine' && b.on).length * BUILDINGS.quarantaine.beds - this.S.animals.filter((a) => a.loc === 'quar').length; },
  buyAnimals(m, encId, quar) {
    const S = this.S, sp = SP[m.a.sp], tot = Math.round((m.fee + m.trans) * this.D.cost), e = this.enc(encId);
    if (!e) return { ok: false, why: 'Choisissez un enclos.' };
    const c = this.canHost(e, sp, m.lot); if (!c.ok) return c; const r = this.afford(tot); if (!r.ok) return r;
    if (quar && this.quarFree() < m.lot.length) return { ok: false, why: 'Pas assez de box de quarantaine.' };
    this.pay('animaux', tot); m.sold = true; S.market = S.market.filter((q) => q !== m);
    for (const a of m.lot) { a.enc = e.id; a.since = S.week; a.str = 55; if (quar) { a.loc = 'quar'; a.qEnd = S.week + 3; } S.animals.push(a); }
    this.stat('acquis', m.lot.length); if (!S.seenSp.includes(sp.id)) S.seenSp.push(sp.id); this.emit('animals'); return { ok: true, cost: tot };
  },
  canHost(e, sp, lot = []) {
    const f = FENCES[e.fence]; if (sp.aviary && !f.aviary) return { ok: false, why: `${sp.nm} : il faut une volière à filet.` };
    if (f.str < sp.fence && !(f.aviary && sp.size === 0)) return { ok: false, why: `Clôture trop faible pour cette espèce (${f.nm}).` };
    const others = [...new Set(this.S.animals.filter((a) => a.enc === e.id).map((a) => a.sp))].filter((q) => q !== sp.id);
    if (others.some((q) => !sp.mix || SP[q].mix !== sp.mix)) return { ok: false, why: 'Cohabitation dangereuse avec ' + SP[others[0]].nm.replace(/^./, (c) => c.toLowerCase()) + '.' };
    return { ok: true };
  },
  moveAnimal(a, encId) { const e = this.enc(encId), c = this.canHost(e, SP[a.sp]); if (!c.ok) return c; a.enc = encId; if (a.loc !== 'quar') a.loc = 'enc'; a.str = clamp(a.str + 18, 0, 100); this.emit('animals'); return { ok: true }; },
  removeAnimal(a) { this.S.animals = this.S.animals.filter((q) => q !== a); this.emit('animals'); },
  sendAnimal(a) { if (a.dis?.known) return { ok: false, why: 'Un animal malade ne peut pas voyager.' }; if (a.loc === 'esc') return { ok: false, why: 'Il s’est échappé.' }; const v = Math.round(this.value(a) * 0.55); this.earn('animaux', v); this.removeAnimal(a); this.stat('envoyes'); this.S.rep = clamp(this.S.rep + 0.15 + IUCN_W[SP[a.sp].iucn] * 0.15, 0, 100); this.log('info', `${a.nm} (${SP[a.sp].nm.replace(/^./, (c) => c.toLowerCase())}) a rejoint un autre parc du réseau.`); return { ok: true, v }; },
  canRelease(a) {
    const sp = SP[a.sp]; if (!this.unlocked('reintro')) return { ok: false, why: 'Recherche « Réintroduction » requise.' }; if (IUCN_W[sp.iucn] < 0.8) return { ok: false, why: 'Espèce non menacée.' };
    if (!a.dam) return { ok: false, why: 'Il doit être né dans votre parc.' }; if (!this.adult(a)) return { ok: false, why: 'Il doit être adulte.' }; if (a.wel < 65 || a.dis) return { ok: false, why: 'Il doit être en pleine forme.' }; if (this.inbreed(a) > 0.1) return { ok: false, why: 'Trop consanguin pour le programme.' };
    return this.afford(6500);
  },
  releaseAnimal(a) { const r = this.canRelease(a); if (!r.ok) return r; const sp = SP[a.sp], ok = this.rng.p(0.62 + 0.3 * this.gene(a, 1)); this.pay('conservation', 6500); this.removeAnimal(a); this.stat('reintro'); this.S.rep = clamp(this.S.rep + 2 + IUCN_W[sp.iucn] * 1.4, 0, 100); if (ok) this.earn('subventions', 4000 + Math.round(IUCN_W[sp.iucn] * 5500)); this.log('good', ok ? `${a.nm} vit désormais en liberté. Le suivi GPS confirme son adaptation.` : `${a.nm} a été relâché, mais sa balise a cessé d’émettre. Le programme continue.`); return { ok: true }; },

  outdoor() { return this.S.wx.t + 5 * Math.sin(((this.S.h - 9) / 24) * 6.283); },
  encTemp(e, sp) { const T = this.outdoor(), s = SHELTERS[e.shelter]; if (this.S.blackout && s.kw) return T; let t = T; const lo = sp.t[0] + 1, hi = sp.t[1] - 1; if (s.cold && t < lo) t = s.heat ? Math.max(t, lo) : Math.min(lo, t + s.cold); if (s.hot && t > hi) t = s.cool ? Math.min(t, hi) : Math.max(hi, t - s.hot); return t; },

  animalsHour() {
    const S = this.S, by = {}; for (const a of S.animals) if (a.loc === 'enc') (by[a.enc] = by[a.enc] || []).push(a);
    const night = S.h < 7 || S.h > 21;
    for (const e of S.enc) {
      const l = by[e.id]; e.temp = this.outdoor(); if (!l) { e.dirt = Math.max(0, e.dirt - 0.05); continue; }
      const mass = l.reduce((m, a) => m + SP[a.sp].mass * this.growth(a), 0), area = e.cells.length * 16;
      e.dirt = clamp(e.dirt + (0.9 + (mass / area) * 1.6 + l.length * 12 / area) * (SP[l[0].sp].cls === 'reptile' ? 0.5 : 1), 0, 100);
      if (e.water > 0) e.wq = clamp(e.wq - (0.35 + (mass / area) * 0.9) + (this.has('station') ? 0.75 : 0), 0, 100);
      const crowd = e.crowd || 0, glass = FENCES[e.fence].str === 4 ? 0.5 : 1; let need = 0; for (const a of l) need += this.growth(a) * (a.preg ? 1.2 : 1);
      const eaten = Math.min(e.feed, 1 / 24); e.feed = Math.max(0, e.feed - 1 / 22);
      for (const q of e.enr) { q.q = Math.max(0, q.q - ENRICH[q.k].wear / 24 * 1.4); q.nov = Math.max(25, q.nov - 0.12); }
      let en = 0; const cnt = {}; for (const a of l) { if (!cnt[a.sp]) cnt[a.sp] = []; cnt[a.sp].push(a); }
      for (const k in cnt) {
        const sp = SP[k], g = cnt[k], n = g.length, ad = g.filter((a) => this.adult(a)), males = ad.filter((a) => a.sex === 'M').length, fem = ad.length - males;
        en = 0; for (const q of e.enr) { const d = ENRICH[q.k]; if (!d.for || d.for.includes(sp.cls)) en += d.val * (q.q / 100) * (q.nov / 100); } en *= S.res.done.includes('ethologie') ? 1.4 : 1;
        const other = Object.keys(cnt).filter((q) => q !== k).reduce((m, q) => m + this.needArea(q, cnt[q].length) * 0.55, 0);
        const spc = clamp(area / (this.needArea(k, n) + other), 0, 1.3), f = this.fit(e, sp), T = this.encTemp(e, sp), dT = T < sp.t[0] ? T - sp.t[0] : T > sp.t[1] ? T - sp.t[1] : 0;
        const grp = n < sp.grp[0] ? 1 - (sp.grp[0] - n) / sp.grp[0] * 0.8 : n > sp.grp[2] ? Math.max(0.2, 1 - (n - sp.grp[2]) / sp.grp[2]) : 1;
        const rival = males > 1 && fem > 0 && sp.sex[1] > 1 && males > Math.ceil(fem / sp.sex[1]) + 1 ? 0.75 : 1;
        for (const a of g) {
          const nd = this.D.need, D = DIETS[e.diet], doc = this.gene(a, 3);
          a.hun = clamp(a.hun + (eaten > 0.02 ? -5.5 * D.k ** 0.5 : 2.9 * nd), 0, 100); a.thi = clamp(a.thi + (e.water > 0 && e.wq > 20 ? -8 : e.feed > 0 ? -5 : 2.6 * nd), 0, 100);
          const shy = sp.shy * (1.15 - 0.5 * doc) * (night ? 0.3 : 1), hide = 0.5 + 0.5 * e.veg;
          const sT = clamp(8 + crowd * shy * 26 * glass * (1.5 - hide) + (1 - spc) * 60 * (spc < 1 ? 1 : 0) + Math.abs(dT) * 3.4 + (1 - rival) * 80 + (a.dis ? 14 : 0) + a.hun * 0.25 + (S.wx.k === 'orage' ? 10 : 0), 0, 100); a.str += (sT - a.str) * 0.10;
          const bT = clamp((sp.cls === 'reptile' ? 30 : ['primate', 'félin', 'ours', 'pachyderme'].includes(sp.cls) ? 78 : 58) * nd - en - (spc > 1 ? 8 : 0) - (Object.keys(cnt).length > 1 ? 12 : 0) - f.veg * 6 - grp * 6, 0, 100); a.bor += (bT - a.bor) * 0.06;
          const nutr = clamp((100 - a.hun * 1.05 - a.thi * 0.3) * 0.6 + D.q * 0.4, 0, 100);
          const envi = clamp(100 * (0.34 * Math.min(1, spc) + 0.12 * f.water + 0.12 * f.veg + 0.08 * f.rock + 0.12 * f.sub + 0.22 * (1 - e.dirt / 100)) - Math.abs(dT) * 4.5 - (e.water > 0.03 ? (100 - e.wq) * 0.14 * (sp.swim ? 1.7 : 1) : 0) - (e.shelter ? 0 : 7), 0, 100);
          const beh = clamp(100 - a.bor * 0.95 - Math.max(0, a.str - 35) * 0.5, 0, 100), soc = clamp(100 * grp * rival, 0, 100);
          let dh = 0.10; if (a.hun > 70) dh -= (a.hun - 70) * 0.045; if (a.thi > 75) dh -= (a.thi - 75) * 0.05; if (Math.abs(dT) > 3) dh -= (Math.abs(dT) - 3) * 0.055 * nd; if (a.str > 60) dh -= (a.str - 60) * 0.006; if (e.dirt > 70) dh -= 0.05;
          if (a.dis) dh -= DISEASES[a.dis.k].sev * (a.dis.treat ? -0.15 : 0.22) * (1.3 - 0.7 * this.gene(a, 1));
          a.hea = clamp(a.hea + dh, 0, a.maxH ?? 100); a.dom = [nutr, envi, a.hea * (a.dis?.known ? 0.8 : 1), beh, soc];
          const m = a.dom[0] * 0.24 + a.dom[1] * 0.24 + a.dom[2] * 0.22 + a.dom[3] * 0.16 + a.dom[4] * 0.14, lo = Math.min(...a.dom); a.wel += (m * 0.72 + lo * 0.28 - a.wel) * 0.12;
          if (a.hea <= 0.5) this.death(a, a.dis ? DISEASES[a.dis.k].nm.replace(/^./, (c) => c.toLowerCase()) : a.hun > 80 ? 'malnutrition' : Math.abs(dT) > 6 ? (dT < 0 ? 'hypothermie' : 'coup de chaleur') : 'épuisement');
        }
      }
      e.crowd = crowd * 0.55;
    }
    for (const a of S.animals) if (a.loc === 'quar') { a.hun = 15; a.thi = 5; a.bor = clamp(a.bor + 0.3, 0, 85); a.str += (45 - a.str) * 0.05; a.wel += (62 - a.wel) * 0.05; if (a.dis && !a.dis.treat) a.hea -= DISEASES[a.dis.k].sev * 0.12; if (a.hea < 1) this.death(a, 'maladie'); } else if (a.loc === 'esc') { a.str = clamp(a.str + 1, 0, 100); a.hun = clamp(a.hun + 2, 0, 90); }
  },
  death(a, why) {
    const S = this.S; if (!S.animals.includes(a)) return; const sp = SP[a.sp], old = why === 'vieillesse'; this.removeAnimal(a); this.stat('morts');
    S.memo.unshift({ nm: a.nm, sp: a.sp, sex: a.sex, y: Math.round(this.years(a) * 10) / 10, wk: S.week, why }); S.memo.length = Math.min(S.memo.length, 40);
    if (!old) S.rep = clamp(S.rep - (0.8 + sp.pop / 45) * this.D.bad, 0, 100); for (const q of this.inEnc(a.enc)) if (q.sp === a.sp) q.str = clamp(q.str + 12, 0, 100);
    this.pay('soins', Math.round(120 + sp.mass * 0.5)); this.log(old ? 'info' : 'bad', old ? `${a.nm}, ${sp.nm.replace(/^./, (c) => c.toLowerCase())}, s’est éteint paisiblement à ${Math.round(this.years(a))} ans.` : `${a.nm}, ${sp.nm.replace(/^./, (c) => c.toLowerCase())}, est mort : ${why}.`, { enc: a.enc });
  },
  pickDis(sp, contag) { const l = Object.entries(DISEASES).filter(([k, d]) => (!d.only || d.only.includes(sp.cls)) && (!contag || d.inf)); return this.rng.pick(l)[0]; },
  infect(a, k) { if (a.dis || (a.imm?.[k] ?? 0) > this.S.week) return; a.dis = { k, wk: 0, known: false }; },
  medWall(a) { const e = this.enc(a.enc); return !!e?.enr.some((q) => q.k === 'medical' && q.q > 10); },
  treat(a) { // appelé par un vétérinaire au chevet de l'animal
    const S = this.S, img = S.res.done.includes('imagerie'), clin = this.has('clinique'); a.chk = S.week; if (!this.medWall(a)) a.str = clamp(a.str + 6, 0, 100); if (!a.dis) return false;
    if (!a.dis.known) { a.dis.known = true; this.log('warn', `Diagnostic pour ${a.nm} (${SP[a.sp].nm.replace(/^./, (c) => c.toLowerCase())}) : ${DISEASES[a.dis.k].nm.replace(/^./, (c) => c.toLowerCase())}.`, { animal: a.id }); }
    if (!a.dis.treat) { this.pay('soins', Math.round(DISEASES[a.dis.k].cost * (0.7 + SP[a.sp].mass / 2500) * this.D.cost)); a.dis.treat = true; a.dis.left = Math.max(1, Math.round(DISEASES[a.dis.k].dur * (clin ? 0.6 : 1.1) * (img ? 0.5 : 1))); } return true;
  },
  animalsWeek() {
    const S = this.S, r = this.rng, done = S.res.done; this._kin = null;
    for (const a of [...S.animals]) {
      const sp = SP[a.sp]; a.age++; a.hist.push(Math.round(a.wel)); if (a.hist.length > 16) a.hist.shift();
      if (a.loc === 'quar' && S.week >= a.qEnd) { if (a.dis) { a.dis.known = true; a.dis.treat = true; a.dis.left = a.dis.left ?? 2; a.qEnd = S.week + 2; this.pay('soins', 300); this.log('warn', `Dépistage positif en quarantaine : ${a.nm} reste isolé deux semaines de plus.`); } else { a.loc = 'enc'; a.chk = S.week; this.log('info', `${a.nm} sort de quarantaine et découvre son enclos.`, { enc: a.enc }); this.emit('animals'); } }
      // vieillesse
      const L = sp.life * (0.82 + 0.4 * this.gene(a, 2)) * (0.85 + a.wel / 450) * (done.includes('geriatrie') ? 1.1 : 1), y = this.years(a);
      a.maxH = y > L * 0.8 ? clamp(100 - ((y / L - 0.8) / 0.2) * (done.includes('geriatrie') ? 25 : 45), 35, 100) : 100; if (y > L * 0.9 && r.p(0.014 * Math.exp((y / L - 0.9) * 9))) { this.death(a, 'vieillesse'); continue; }
      // maladies
      if (a.dis) { const d = DISEASES[a.dis.k]; a.dis.wk++; if (a.dis.treat) { if (--a.dis.left <= 0) { a.imm = { ...a.imm, [a.dis.k]: S.week + 30 }; a.dis = null; this.log('good', `${a.nm} est guéri.`); } } else if (a.dis.wk > d.dur * 1.6 && r.p(0.25 + 0.4 * this.gene(a, 1))) a.dis = null; }
      else if (a.loc === 'enc') {
        const e = this.enc(a.enc); if (!e) continue; let p = 0.0042 * this.D.bad * (1.5 - this.gene(a, 1)) * (1 + this.inbreed(a) * 4) * (1 + Math.max(0, 70 - a.wel) / 22) * (1 + e.dirt / 60); if (e.water > 0.05) p *= 1 + (100 - e.wq) / 90;
        if (r.p(p)) { const k = this.pickDis(sp); if (!(DISEASES[k].par && done.includes('parasito') && r.p(0.5))) this.infect(a, k); }
        for (const b of this.inEnc(a.enc)) if (b.dis && !a.dis && DISEASES[b.dis.k].inf && (!DISEASES[b.dis.k].only || DISEASES[b.dis.k].only.includes(sp.cls)) && r.p(DISEASES[b.dis.k].inf * (done.includes('vaccins') ? 0.4 : 1) * (b.dis.treat ? 0.4 : 1) * (1.4 - this.gene(a, 1)))) this.infect(a, b.dis.k);
      }
      // gestation et naissances
      if (a.preg && --a.preg.w <= 0) this.birth(a);
      else if (!a.preg && a.sex === 'F' && !a.contra && a.loc === 'enc' && this.adult(a) && y < sp.life * 0.72 && S.week - a.lastB > Math.max(14, sp.gest * 0.9)) {
        const m = this.inEnc(a.enc).filter((b) => b.sp === a.sp && b.sex === 'M' && !b.contra && this.adult(b)); if (!m.length) continue; const b = r.pick(m);
        const room = this.inEnc(a.enc).filter((q) => q.sp === a.sp).length < sp.grp[2] * 1.25, F = this.kin(a.id, b.id);
        const p = 0.026 * Math.pow(clamp((a.wel + b.wel) / 160, 0, 1.2), 3) * (0.55 + this.gene(a, 0) * 0.9) * (1 - F * (done.includes('banque') ? 1 : 2)) * (done.includes('banque') ? 1.35 : 1) * (room ? 1 : 0.3) * (sp.id === 'panda' ? 0.35 : 1);
        if (r.p(p)) { a.preg = { w: sp.gest, sire: b.id, tot: sp.gest }; this.log('good', `${a.nm} (${sp.nm.replace(/^./, (c) => c.toLowerCase())}) attend un heureux événement.`, { animal: a.id }); }
      }
    }
  },
  birth(a) {
    const S = this.S, r = this.rng, sp = SP[a.sp], b = S.animals.find((q) => q.id === a.preg.sire), n = Math.max(1, Math.round(r.r(0.6, 1.25) * sp.litter)), out = []; const done = S.res.done; a.lastB = S.week;
    const F = b ? this.kin(a.id, b.id) : 0.1, sg = b ? b.g : this.founder(a.sp, 3); const mort = clamp((0.16 + F * 1.1 * (done.includes('banque') ? 0.6 : 1) + Math.max(0, 65 - a.wel) / 110) * (this.has('nurserie') ? 0.33 : 1) * this.D.bad ** 0.5, 0.02, 0.9);
    for (let i = 0; i < n; i++) { if (r.p(mort)) continue; const g = a.g.map((q, k) => [r.pick(q), r.p(0.02) ? r.i(0, 9) : r.pick(sg[k])]); const c = this.makeAnimal(a.sp, { age: 0, g, sire: a.preg.sire, dam: a.id, orig: 'Né ici', sex: r.p(0.5) ? 'M' : 'F' }); c.enc = a.enc; c.loc = a.loc === 'esc' ? 'enc' : a.loc; c.wel = a.wel; S.animals.push(c); out.push(c); a.kids++; if (b) b.kids++; }
    a.preg = null; if (!out.length) { this.log('bad', `La portée de ${a.nm} n’a pas survécu.`, { enc: a.enc }); return; }
    this.stat('naissances', out.length); S.rep = clamp(S.rep + 0.5 + IUCN_W[sp.iucn] * 0.7, 0, 100); S.buzz += sp.pop / 9; S.babies = S.week;
    this.log('good', `${a.nm} a donné naissance à ${out.length > 1 ? out.length + ' petits' : out[0].sex === 'M' ? 'un petit mâle' : 'une petite femelle'} (${sp.nm.replace(/^./, (c) => c.toLowerCase())}) !`, { animal: out[0].id, big: 1 }); this.emit('birth', out[0]); this.emit('animals');
  },
  // consommation alimentaire hebdomadaire d'un enclos
  ration(e) { const o = {}; for (const a of this.S.animals) if (a.enc === e.id && a.loc !== 'quar') { const sp = SP[a.sp], k = 7 * (0.35 + 0.65 * this.growth(a)) * (a.preg ? 1.15 : 1); for (const f in sp.food) o[f] = (o[f] || 0) + sp.food[f] * k; } return o; },
  escape(a, why) { if (a.loc !== 'enc') return; a.loc = 'esc'; a.escT = 0; const sp = SP[a.sp]; this.S.esc = (this.S.esc || 0) + 1; this.log(sp.danger >= 2 ? 'bad' : 'warn', `Évasion ! ${a.nm} (${sp.nm.replace(/^./, (c) => c.toLowerCase())}) a franchi la clôture${why ? ' : ' + why : ''}.`, { animal: a.id, big: 1 }); this.emit('escape', a); this.emit('animals'); },
  recapture(a) { a.loc = 'enc'; a.str = 80; this.log('good', `${a.nm} a été ramené en sécurité dans son enclos.`); this.emit('animals'); },
};
