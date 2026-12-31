// Terrain, chemins, enclos, bâtiments : validation, coûts, construction, démolition.
import { N, CELL, PARC, ENTRY, FENCES, SUBS, SHELTERS, BUILDINGS, DECOS, PATHS, ENRICH, RESEARCH } from './data.js';
import { SP } from './species.js';
import { clamp } from './rng.js';
export const ix = (x, z) => z * N + x;
export const inb = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
export const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const PK = Object.keys(PATHS);
export const parcOf = (x, z) => Math.floor(z / PARC) * 4 + Math.floor(x / PARC);
export const COSTS = { water: 30, veg: 9, rock: 15 };

export const buildMixin = {
  rebuildGrid() {
    const S = this.S;
    this.pathA = new Uint8Array(N * N); this.encA = new Int16Array(N * N); this.bldA = new Int16Array(N * N); this.decA = new Int32Array(N * N);
    for (const k in S.path) this.pathA[k] = PK.indexOf(S.path[k]) + 1;
    for (const e of S.enc) for (const c of e.cells) this.encA[c] = e.id;
    for (const b of S.bld) for (const c of this.footprint(b.type, b.x, b.z, b.rot)) this.bldA[c] = b.id;
    for (const d of S.deco) this.decA[d.c] = d.id;
    this.mapVer = (this.mapVer || 0) + 1; this.fields = new Map(); this.viewC = new Map(); this.reach = null;
    this.emit('map');
  },
  footprint(type, x, z, rot) { let [w, d] = BUILDINGS[type].size; if (rot & 1) [w, d] = [d, w]; const o = []; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) if (inb(x + i, z + j)) o.push(ix(x + i, z + j)); return o; },
  owned(c) { return !!this.S.land[parcOf(c % N, (c / N) | 0)]; },
  landPrice() { return Math.round((34000 + 13500 * this.S.land.filter(Boolean).length) * this.D.cost / 500) * 500; },
  canBuyLand(p) {
    if (this.S.land[p]) return { ok: false, why: 'Vous possédez déjà ce terrain.' };
    const x = p % 4, z = (p / 4) | 0;
    if (!D4.some(([a, b]) => x + a >= 0 && x + a < 4 && z + b >= 0 && z + b < 4 && this.S.land[(z + b) * 4 + x + a])) return { ok: false, why: 'Achetez d’abord un terrain voisin.' };
    return this.afford(this.landPrice());
  },
  buyLand(p) { const r = this.canBuyLand(p); if (r.ok) { this.pay('terrains', r.cost); this.S.land[p] = 1; this.emit('land'); this.emit('map'); } return r; },
  afford(cost) { return this.S.money >= cost ? { ok: true, cost } : { ok: false, cost, why: 'Il manque ' + this.eur(cost - this.S.money) + '.' }; },
  free(c, allowDeco) { return this.owned(c) && !this.pathA[c] && !this.encA[c] && !this.bldA[c] && (allowDeco || !this.decA[c]); },
  unlocked(need) { return !need || this.S.res.done.includes(need) || !!this.D.free; },

  // --- chemins
  checkPath(cells, type) {
    const ok = cells.filter((c) => this.owned(c) && !this.encA[c] && !this.bldA[c] && this.S.path[c] !== type && !(this.decA[c] && !this.pathA[c]));
    if (!ok.length) return { ok: false, why: 'Rien à construire ici.' };
    return { ...this.afford(ok.length * PATHS[type].cost * this.D.cost), cells: ok };
  },
  buildPath(cells, type) { const r = this.checkPath(cells, type); if (r.ok) { this.pay('travaux', r.cost); for (const c of r.cells) this.S.path[c] = type; this.rebuildGrid(); } return r; },

  // --- enclos
  perimeter(set) { const o = []; for (const c of set) { const x = c % N, z = (c / N) | 0; D4.forEach(([a, b], s) => { const q = inb(x + a, z + b) ? ix(x + a, z + b) : -1; if (q < 0 || !set.has(q)) o.push([c, s]); }); } return o; },
  connected(set) { if (!set.size) return false; const st = [set.values().next().value], seen = new Set(st); while (st.length) { const c = st.pop(), x = c % N, z = (c / N) | 0; for (const [a, b] of D4) if (inb(x + a, z + b)) { const q = ix(x + a, z + b); if (set.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } } } return seen.size === set.size; },
  checkEnc(cells, fence, sub, ext) {
    const bad = cells.find((c) => !this.free(c, true) && !(ext && this.encA[c] === ext.id));
    if (bad !== undefined) return { ok: false, why: !this.owned(bad) ? 'Terrain non acheté.' : 'La zone chevauche une autre construction.' };
    const all = new Set(cells); if (ext) for (const c of ext.cells) all.add(c);
    if (all.size < 4) return { ok: false, why: 'Un enclos fait au moins 4 cases (64 m²).' };
    if (all.size > 260) return { ok: false, why: 'Un enclos fait au plus 260 cases.' };
    if (!this.connected(all)) return { ok: false, why: 'L’enclos doit être d’un seul tenant.' };
    const n0 = ext ? this.perimeter(new Set(ext.cells)).length : 0, n1 = this.perimeter(all).length, add = all.size - (ext ? ext.cells.length : 0);
    if (ext && !add) return { ok: false, why: 'Sélectionnez des cases voisines à ajouter.' };
    const cost = (Math.max(0, n1 - n0 * 0.7) * CELL * FENCES[fence].cost + add * 16 * SUBS[sub].cost + 900 * !ext) * this.D.cost;
    return { ...this.afford(Math.round(cost)), all, area: all.size * 16, len: n1 * CELL };
  },
  buildEnc(cells, fence, sub) {
    const r = this.checkEnc(cells, fence, sub); if (!r.ok) return r;
    this.pay('travaux', r.cost); this.clearDeco([...r.all]);
    const e = { id: this.nid(), nm: 'Enclos ' + (this.S.encN = (this.S.encN || 0) + 1), cells: [...r.all], fence, sub, water: 0, veg: 0.12, rock: 0, shelter: 0, enr: [], diet: 1, feed: 0, dirt: 5, wq: 95, cond: 100, wk: this.S.week, val: r.cost, vis: 0, temp: 15, open: true };
    this.S.enc.push(e); this.rebuildGrid(); this.stat('enclos'); return { ...r, e };
  },
  extendEnc(e, cells) { const r = this.checkEnc(cells, e.fence, e.sub, e); if (!r.ok) return r; this.pay('travaux', r.cost); const add = [...r.all].filter((c) => this.encA[c] !== e.id); this.clearDeco(add); e.cells = [...r.all]; e.val += r.cost; this.rebuildGrid(); return r; },
  // modifie clôture, sol, eau, végétation, rochers, abri d'un coup
  checkEdit(e, o) {
    const n = e.cells.length * 16, per = this.perimeter(new Set(e.cells)).length * CELL; let cost = 0;
    if (o.fence && o.fence !== e.fence) cost += per * FENCES[o.fence].cost * 0.85;
    if (o.sub && o.sub !== e.sub) cost += n * SUBS[o.sub].cost;
    for (const k of ['water', 'veg', 'rock']) if (o[k] != null) cost += Math.max(o[k] - e[k], (e[k] - o[k]) * 0.2) * n * COSTS[k];
    if (o.shelter != null && o.shelter !== e.shelter) { const s = SHELTERS[o.shelter]; if (!this.unlocked(s.need)) return { ok: false, why: 'Recherche requise : ' + RESEARCH[s.need].nm + '.', cost: 0 }; cost += Math.max(0, s.cost - SHELTERS[e.shelter].cost * 0.5); }
    if (o.fence && FENCES[o.fence].aviary && e.cells.length > 60) return { ok: false, cost: 0, why: 'Une volière couvre au plus 60 cases.' };
    return this.afford(Math.round(cost * this.D.cost));
  },
  editEnc(e, o) { const r = this.checkEdit(e, o); if (r.ok) { this.pay('travaux', r.cost); Object.assign(e, o); e.val += r.cost; this.rebuildGrid(); } return r; },
  buyEnrich(e, k) {
    const d = ENRICH[k]; if (!this.unlocked(d.need)) return { ok: false, why: 'Recherche requise : ' + RESEARCH[d.need].nm + '.' };
    if (e.enr.some((q) => q.k === k)) return { ok: false, why: 'Déjà installé.' };
    const r = this.afford(Math.round(d.cost * this.D.cost)); if (r.ok) { this.pay('travaux', r.cost); e.enr.push({ k, q: 100, nov: 100 }); this.emit('map'); } return r;
  },
  delEnc(e) {
    if (this.inEnc(e.id).length) return { ok: false, why: 'Déplacez d’abord les animaux.' };
    this.earn('travaux', Math.round(e.val * (e.wk === this.S.week ? 1 : 0.25))); this.S.enc = this.S.enc.filter((q) => q !== e); for (const s of this.S.staff) s.asg = s.asg.filter((q) => q !== e.id); this.rebuildGrid(); return { ok: true };
  },

  // --- bâtiments
  checkBld(type, x, z, rot) {
    const b = BUILDINGS[type]; let [w, d] = b.size; if (rot & 1) [w, d] = [d, w];
    if (!this.unlocked(b.need)) return { ok: false, why: 'Recherche requise : ' + RESEARCH[b.need].nm + '.' };
    if (x < 0 || z < 0 || x + w > N || z + d > N) return { ok: false, why: 'Hors du terrain.' };
    const f = this.footprint(type, x, z, rot); if (f.some((c) => !this.owned(c))) return { ok: false, why: 'Terrain non acheté.' };
    if (f.some((c) => !this.free(c, true))) return { ok: false, why: 'L’emplacement est occupé.' };
    const r = this.afford(Math.round(b.cost * this.D.cost)); r.noPath = !this.around(f).some((c) => this.pathA[c]); return r;
  },
  buildBld(type, x, z, rot, free) {
    const r = free ? { ok: true, cost: 0 } : this.checkBld(type, x, z, rot); if (!r.ok) return r;
    if (r.cost) this.pay('travaux', r.cost); this.clearDeco(this.footprint(type, x, z, rot));
    const b = { id: this.nid(), type, x, z, rot, cond: 100, wk: this.S.week, val: r.cost, on: true, rev: 0, last: 0, cust: 0 }; if (BUILDINGS[type].price) b.price = BUILDINGS[type].price; if (BUILDINGS[type].sells === 'wc') b.dirt = 0;
    this.S.bld.push(b); this.rebuildGrid(); return { ...r, b };
  },
  delBld(b) { if (BUILDINGS[b.type].fixed) return { ok: false, why: 'L’entrée ne peut pas être démolie.' }; if (b.type === 'quarantaine' && this.S.animals.some((a) => a.loc === 'quar')) return { ok: false, why: 'Des animaux sont en quarantaine.' }; this.earn('travaux', Math.round(b.val * (b.wk === this.S.week ? 1 : 0.4))); this.S.bld = this.S.bld.filter((q) => q !== b); this.rebuildGrid(); return { ok: true }; },
  around(cells) { const set = new Set(cells), o = new Set(); for (const c of cells) { const x = c % N, z = (c / N) | 0; for (const [a, b] of D4) if (inb(x + a, z + b)) { const q = ix(x + a, z + b); if (!set.has(q)) o.add(q); } } return [...o]; },
  bldFront(b) { let [w, d] = BUILDINGS[b.type].size; if (b.rot & 1) [w, d] = [d, w]; return { x: (b.x + w / 2) * CELL, z: (b.z + d / 2) * CELL, w: w * CELL, d: d * CELL }; },
  bestRot(type, x, z) { // oriente la façade vers un chemin
    let best = 0, bs = -1; for (let r = 0; r < 4; r++) { let [w, d] = BUILDINGS[type].size; if (r & 1) [w, d] = [d, w]; let s = 0; for (let i = 0; i < (r & 1 ? d : w); i++) { const p = r === 0 ? [x + i, z + d] : r === 1 ? [x + w, z + i] : r === 2 ? [x + i, z - 1] : [x - 1, z + i]; if (inb(...p) && this.pathA[ix(...p)]) s++; } if (s > bs) { bs = s; best = r; } } return bs > 0 ? best : null; },

  // --- décor
  checkDeco(type, c) {
    const d = DECOS[type]; if (!this.owned(c)) return { ok: false, why: 'Terrain non acheté.' };
    if (this.encA[c] || this.bldA[c]) return { ok: false, why: 'Case occupée.' }; if (this.decA[c]) return { ok: false, why: 'Il y a déjà un décor ici.' };
    if (d.on === 'path' && !this.pathA[c]) return { ok: false, why: 'À placer sur un chemin.' }; if (d.on === 'grass' && this.pathA[c]) return { ok: false, why: 'À placer sur l’herbe.' };
    return this.afford(Math.round(d.cost * this.D.cost));
  },
  buildDeco(type, c, silent) { const r = this.checkDeco(type, c); if (!r.ok) return r; this.pay('travaux', r.cost); this.S.deco.push({ id: this.nid(), type, c, wk: this.S.week, val: r.cost, ...(DECOS[type].bin ? { fill: 0 } : {}) }); if (!silent) this.rebuildGrid(); else this.decA[c] = this.S.uid; return r; },
  delDeco(d) { this.earn('travaux', Math.round(d.val * (d.wk === this.S.week ? 1 : 0.2))); this.S.deco = this.S.deco.filter((q) => q !== d); this.rebuildGrid(); },
  clearDeco(cells) { const s = new Set(cells); this.S.deco = this.S.deco.filter((d) => !s.has(d.c)); },
  bulldoze(cells) {
    let n = 0, blocked = null; const S = this.S;
    for (const c of cells) {
      if (this.decA[c]) { const d = S.deco.find((q) => q.c === c); if (d) { this.earn('travaux', Math.round(d.val * (d.wk === S.week ? 1 : 0.2))); S.deco = S.deco.filter((q) => q !== d); n++; } } else if (S.path[c] && ((c / N) | 0) < ENTRY.z - 3) { this.earn('travaux', Math.round(PATHS[S.path[c]].cost * 0.4)); delete S.path[c]; n++; }
    }
    if (n) this.rebuildGrid(); return { ok: n > 0, n, why: blocked || 'Rien à démolir ici. Pour un enclos ou un bâtiment, sélectionnez-le.' };
  },

  // --- graphe de déplacement
  field(key, targets) {
    let f = this.fields.get(key); if (f) return f;
    f = new Int16Array(N * N).fill(-1); const q = []; for (const c of targets()) if (this.pathA[c]) { f[c] = 0; q.push(c); }
    for (let h = 0; h < q.length; h++) { const c = q[h], x = c % N, z = (c / N) | 0; for (const [a, b] of D4) if (inb(x + a, z + b)) { const n = ix(x + a, z + b); if (this.pathA[n] && f[n] < 0) { f[n] = f[c] + 1; q.push(n); } } }
    this.fields.set(key, f); return f;
  },
  encField(e) { return this.field('e' + e.id, () => this.viewCells(e)); },
  bldField(b) { return this.field('b' + b.id, () => this.around(this.footprint(b.type, b.x, b.z, b.rot))); },
  cellField(c) { return this.field('c' + c, () => [c]); },
  exitField() { return this.field('exit', () => [ix(27, 53), ix(28, 53)]); },
  viewCells(e) { let v = this.viewC.get(e.id); if (!v) { v = this.around(e.cells).filter((c) => this.pathA[c]); this.viewC.set(e.id, v); } return v; },
  isReach(field) { return field[ix(27, 53)] >= 0 || field[ix(28, 53)] >= 0; },
  next(field, c) { const d = field[c]; if (d <= 0) return -1; const x = c % N, z = (c / N) | 0; let best = -1, k = 0; for (const [a, b] of D4) if (inb(x + a, z + b)) { const n = ix(x + a, z + b); if (field[n] === d - 1 && this.rng.f() < 1 / ++k) best = n; } return best; },

  // --- adéquation d'un enclos à une espèce (0..1 par critère)
  fit(e, sp) {
    const s = typeof sp === 'string' ? SP[sp] : sp, r = (v, [a, b]) => (v < a ? 1 - clamp((a - v) / 0.3, 0, 1) : v > b ? 1 - clamp((v - b) / 0.4, 0, 1) : 1);
    return { water: r(e.water, s.water), veg: r(e.veg, s.veg), rock: r(e.rock, s.rock), sub: s.sub[0] === e.sub ? 1 : s.sub.includes(e.sub) ? 0.92 : 0.45 };
  },
  needArea(sp, n) { const s = SP[sp]; return s.space[0] + Math.max(0, n - s.grp[0]) * s.space[1]; },
};
