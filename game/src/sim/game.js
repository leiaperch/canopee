// Cœur de la simulation : temps, météo, économie, recherche, accréditation, sauvegarde. Indépendant de l'affichage.
import { SP, SPECIES, IUCN_W } from './species.js';
import { N, FOODS, DIETS, FENCES, SUBS, SHELTERS, ENRICH, BUILDINGS, DECOS, PATHS, ROLES, RESEARCH, LEVELS, DIFF, MONTHS, TMEAN, SEASON_DEMAND } from './data.js';
import { Rng, clamp, lerp } from './rng.js';
import { buildMixin, ix } from './build.js';
import { animalMixin } from './animals.js';
import { peopleMixin } from './people.js';
import { EVENTS, GOALS } from './events.js';

export const CATS = { billets: 'Billetterie', restauration: 'Restauration', boutiques: 'Souvenirs', subventions: 'Subventions et dons', primes: 'Primes d’objectifs', animaux: 'Animaux', travaux: 'Travaux', terrains: 'Terrains', salaires: 'Salaires', nourriture: 'Nourriture', marchandises: 'Marchandises', energie: 'Énergie et eau', entretien: 'Entretien', soins: 'Soins et enrichissement', marketing: 'Publicité', conservation: 'Conservation', formation: 'Formation', assurance: 'Assurance et gestion', emprunts: 'Emprunts', impots: 'Impôts et amendes' };
const INVEST = new Set(['primes', 'animaux', 'travaux', 'terrains', 'emprunts']);
export const ADS = [{ nm: 'Aucune', c: 0, k: 0 }, { nm: 'Affiches locales', c: 900, k: 0.09 }, { nm: 'Radio et réseaux', c: 3200, k: 0.2 }, { nm: 'Campagne nationale', c: 9500, k: 0.36 }];
export const LOANS = [{ nm: 'Prêt relais', sum: 80000, yr: 2, rate: 0.055 }, { nm: 'Prêt d’équipement', sum: 250000, yr: 5, rate: 0.046 }, { nm: 'Grand projet', sum: 700000, yr: 8, rate: 0.041, rep: 60 }];
const WX = { soleil: 'Ensoleillé', nuages: 'Nuageux', couvert: 'Couvert', pluie: 'Pluie', orage: 'Orage', neige: 'Neige', brume: 'Brume' };
export { WX };

export class Game {
  constructor(S) { this.S = S; this.rng = new Rng(S.seed); this.L = []; this.D = DIFF[S.diff]; this.gw = S.gw || 3; this.acc = 0; this.rebuildGrid(); }
  static create({ zoo = 'Canopée', dir = '', diff = 'directrice', seed = (Date.now() & 0x7fffffff) } = {}) {
    const land = Array(16).fill(0); for (const p of [13, 14, 9, 10]) land[p] = 1;
    const path = {}; for (let z = 47; z < 54; z++) for (const x of [27, 28]) path[ix(x, z)] = 'pave'; for (let x = 24; x < 32; x++) for (const z of [52, 53]) path[ix(x, z)] = 'pave';
    const S = { v: 1, seed, zoo, dir, diff, money: DIFF[diff].money, week: 12, week0: 12, h: 8, uid: 100, land, path, path0: 0, enc: [], bld: [], deco: [], animals: [], staff: [], guests: [], litter: {}, ped: {}, market: [], hire: [], seenSp: [], memo: [], stats: {}, best: {}, ticket: 7, ad: 0, level: 1, rep: 42, sat: 60, edu: 0, buzz: 18, cons: 0, consW: 0, res: { done: [], cur: null, pt: 0 }, stock: Object.fromEntries(Object.keys(FOODS).map((k) => [k, 0])), auto: 1.6, fprice: Object.fromEntries(Object.keys(FOODS).map((k) => [k, 1])), loans: [], fin: {}, hist: [], logs: [], day: null, wx: { k: 'soleil', t: 14, wind: 0.4 }, goals: 0, evNext: 17, ev: null, insUp: 1, red: 0, over: false, ins: null };
    S.path0 = Object.keys(path).length; S.day = Game.newDay();
    const G = new Game(S); G.buildBld('entree', 26, 54, 0, true); for (const [t, x, z] of [['oak', 22, 50], ['beech', 34, 50], ['birch', 20, 46], ['pine', 37, 45], ['shrub', 25, 51], ['shrub', 30, 51]]) S.deco.push({ id: G.nid(), type: t, c: ix(x, z), wk: -9, val: 0 }); for (const [t, x, z] of [['lampe', 26, 53], ['lampe', 29, 53], ['banc', 25, 52], ['poubelle', 30, 52]]) S.deco.push({ id: G.nid(), type: t, c: ix(x, z), wk: -9, val: 0, fill: 0 });
    G.rebuildGrid(); G.refreshMarket(); G.refreshHire(); G.rollWeather(); G.appeal(); G.log('info', `Bienvenue à ${zoo}. Le portail est prêt, tout le reste est à inventer.`); return G;
  }
  static newDay() { return { vis: 0, out: 0, satW: 0, eduW: 0, sp: 0, spent: 0, th: {}, plan: null, done: 0 }; }
  on(f) { this.L.push(f); } emit(t, d) { for (const f of this.L || []) f(t, d); }
  nid() { return ++this.S.uid; }
  eur(v) { return Math.round(v).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0').replace('-', '−') + '\u00a0€'; }
  month() { return Math.floor(((this.S.week % 52) / 52) * 12); }
  year() { return Math.floor(this.S.week / 52) + 1; }
  date() { return `${MONTHS[this.month()]}, an ${this.year()}`; }
  has(t) { return this.S.bld.some((b) => b.type === t && b.on && b.cond > 12); }
  stat(k, n = 1) { this.S.stats[k] = (this.S.stats[k] || 0) + n; }
  pay(cat, v) { v = Math.max(0, v); this.S.money -= v; this.S.fin[cat] = (this.S.fin[cat] || 0) - v; }
  earn(cat, v) { this.S.money += v; this.S.fin[cat] = (this.S.fin[cat] || 0) + v; }
  log(lv, t, ref) { this.S.logs.unshift({ lv, t, ref, wk: this.S.week, h: Math.floor(this.S.h) }); if (this.S.logs.length > 70) this.S.logs.pop(); this.emit('log', this.S.logs[0]); }
  avgWel() { const l = this.S.animals; return l.length ? l.reduce((m, a) => m + a.wel, 0) / l.length : 70; }
  avgMor() { const l = this.S.staff; return l.length ? l.reduce((m, a) => m + a.mor, 0) / l.length : 75; }
  nocturne() { return this.S.res.done.includes('nocturnes') && [5, 6, 7].includes(this.month()); }
  closeH() { return 19; }
  // --- temps : une journée jouée = une semaine d'exploitation. dt en secondes à vitesse ×1
  hourRate() { const h = this.S.h; return h >= 8 && h < 19.5 ? 1 / 11.5 : 1 / 2.6; }
  step(dt) { if (this.S.over) return; this.acc += dt; let n = 0; while (this.acc >= 0.2 && n++ < 60) { this.acc -= 0.2; this.sub(0.2); if (this.S.ev) { this.acc = 0; break; } } }
  sub(dt) {
    const S = this.S, dh = dt * this.hourRate(), h0 = S.h; S.h += dh;
    if (Math.floor(S.h) !== Math.floor(h0)) { this.hour(Math.floor(S.h)); this.lateOpen(Math.floor(S.h)); }
    if (S.h >= 24) { S.h -= 24; this.weekEnd(); }
    this.stepStaff(dt, dh); this.arrivals(dh); this.stepGuests(dt, dh); S.seed = this.rng.s;
  }
  hour(h) {
    const S = this.S; this.animalsHour(); for (const c in S.litter) { S.litter[c] -= 0.03; if (S.litter[c] <= 0) delete S.litter[c]; }
    if (h === 8) this.openDay(); if (h === 7) this.eventRoll(); if (h === 12 || h === 16) this.securityCheck();
    for (const a of S.animals) if (a.loc === 'esc') { a.escT = (a.escT || 0) + 1; const d = SP[a.sp].danger; if (d >= 2 && S.guests.length && this.rng.p(0.10 * (this.S.staff.some((s) => s.role === 'securite') ? 0.4 : 1))) { const c = (14000 + d * 9000) * (this.has('secours') ? 0.5 : 1); this.pay('assurance', c); S.rep = clamp(S.rep - 6 * this.D.bad, 0, 100); S.insUp *= 1.2; this.log('bad', `${a.nm} a blessé un visiteur. Indemnités : ${this.eur(c)}.`); } if (d >= 2) for (const g of S.guests) g.sat -= 5; if (a.escT > 30 && this.rng.p(0.12)) this.recapture(a); }
    this.goalCheck();
  }
  securityCheck() { const S = this.S; if (S.guests.length > 45 && !S.staff.some((s) => s.role === 'securite') && this.rng.p(0.12 * this.D.bad)) { const e = this.rng.pick(S.enc); if (e) { e.cond = Math.max(5, e.cond - 14); this.log('warn', `Actes de vandalisme près de « ${e.nm} ». Un agent de sécurité les aurait évités.`, { enc: e.id }); } } }
  // --- attractivité et demande
  appeal() {
    const S = this.S; let tot = 0; const per = {};
    for (const e of S.enc) { e.att = 0; const l = this.inEnc(e.id); if (!l.length) continue; const ks = [...new Set(l.map((a) => a.sp))], acc = this.viewCells(e).length > 0; for (const k of ks) { const q = l.filter((a) => a.sp === k), w = q.reduce((m, a) => m + a.wel, 0) / q.length, sp = SP[k]; const v = sp.pop * (0.72 + 0.28 * Math.min(1, q.length / sp.grp[1])) * (0.35 + w / 115) * FENCES[e.fence].view * (q.some((a) => a.age < 30) ? 1.25 : 1) * (acc ? 1 : 0); e.att += v; per[k] = Math.max(per[k] || 0, v); } }
    const deco = S.deco.reduce((m, d) => m + (DECOS[d.type].beauty || 0), 0) + Object.values(S.path).reduce((m, p) => m + PATHS[p].b, 0) * 0.02;
    for (const k in per) tot += per[k]; tot += Math.min(60, Math.sqrt(deco) * 5); this.S.app = tot; return tot;
  }
  perceived() { return 6.2 + (this.S.app || 0) * 0.0165 + (this.S.rep - 45) * 0.09 + Math.min(3, this.S.bld.filter((b) => BUILDINGS[b.type].cat === 'visiteurs').length * 0.32); }
  forecast(ticket = this.S.ticket) {
    const S = this.S, a = this.appeal(), wk = S.week % 52, m = this.month(), fr = ((wk / 52) * 12) % 1, sea = lerp(SEASON_DEMAND[m], SEASON_DEMAND[(m + 1) % 12], fr), wx = { soleil: 1.12, nuages: 1.02, couvert: 0.92, pluie: 0.66, orage: 0.5, neige: 0.6, brume: 0.85 }[S.wx.k] * (S.wx.t > 31 ? 0.78 : S.wx.t < 1 ? 0.8 : 1);
    const nov = 0.7 + 0.3 * Math.exp(-Math.max(0, S.week - (S.newW ?? 12) - 8) / 26), price = clamp(1.6 - 0.6 * Math.pow(ticket / this.perceived(), 1.8), 0.03, 1.5), r = 0.45 + S.rep / 85; let v = 2.35 * nov * a * r * sea * wx * price * (1 + ADS[S.ad].k + S.buzz / 100) * (this.nocturne() ? 1.18 : 1);
    if (S.res.done.includes('abonnement')) v += a * 0.7 * r; return { v: Math.round(v), sea, wx, price, r, a, nov };
  }
  openDay() {
    const S = this.S; S.day = Game.newDay(); if (S.closed) { S.closed = 0; S.day.plan = 0; S.day.shut = 1; return; } this.planDay();
  }
  planDay() {
    const S = this.S, f = this.forecast(); let v = f.v * this.rng.r(0.93, 1.07); if (!Object.keys(S.path).length) v = 0; if (S.animals.filter((a) => a.loc === 'enc').length === 0) v = 0;
    const cap = 15500; v = Math.min(v, cap); const n = Math.round(Math.min(125, 14 + v / 16)); this.gw = S.gw = v > 20 ? v / (n * 2.75) : 0; S.day.plan = v > 20 ? n : 0; S.day.left = S.day.plan;
  }
  // un parc qui devient visitable en cours de journée accueille du monde sans attendre le lendemain
  lateOpen(h) { const d = this.S.day; if (h >= 9 && h <= 14 && !d.plan && !d.shut) this.planDay(); }
  arrivals(dh) { const S = this.S, d = S.day; if (!d.left || S.h < 8.3 || S.h > 15.5) return; const p = d.plan * dh * (S.h < 9 ? 0.09 : S.h < 12 ? 0.215 : 0.10) ; d.acc = (d.acc || 0) + p; while (d.acc >= 1 && d.left > 0) { d.acc--; d.left--; this.spawnGroup(); } }
  // --- météo
  rollWeather() {
    const S = this.S, r = this.rng, m = this.month(), fr = ((S.week % 52) / 52 * 12) % 1; let t = lerp(TMEAN[m], TMEAN[(m + 1) % 12], fr) + r.n() * 4.5; if (S.wxF && S.wxF.n > 0) { t += S.wxF.d; if (--S.wxF.n <= 0) S.wxF = null; }
    const wet = [0.4, 0.38, 0.34, 0.32, 0.3, 0.22, 0.16, 0.18, 0.26, 0.36, 0.42, 0.42][m], q = r.f(); let k = q < wet * 0.72 ? 'pluie' : q < wet * 0.85 ? (t > 16 ? 'orage' : 'pluie') : q < wet + 0.12 ? 'couvert' : q < wet + 0.32 ? 'nuages' : 'soleil'; if (t < 2 && (k === 'pluie' || (k === 'couvert' && r.p(0.4)))) k = 'neige'; if ([9, 10].includes(m) && r.p(0.22)) k = 'brume'; S.wx = { k, t: Math.round(t * 10) / 10, wind: r.r(0.2, k === 'orage' ? 1.6 : 0.9) };
  }
  // --- énergie
  power() { const S = this.S; let use = 0, cap = 60, sol = 0; const iso = S.res.done.includes('isolation') ? 0.7 : 1; for (const b of S.bld) { if (!b.on) continue; const d = BUILDINGS[b.type]; if (d.kw < 0) cap -= d.kw; else use += d.kw || 0; if (d.solar) sol += d.solar * ({ soleil: 0.62, nuages: 0.42 }[S.wx.k] ?? 0.16) * [0.5, 0.65, 0.85, 1, 1.15, 1.25, 1.25, 1.1, 0.95, 0.75, 0.55, 0.45][this.month()]; } for (const e of S.enc) { const per = e.cells.length; if (FENCES[e.fence].kw) use += FENCES[e.fence].kw * per * 1.5; if (SUBS[e.sub].kw) use += SUBS[e.sub].kw * per * 5 * (S.wx.t > 5 ? 1.4 : 0.6); const s = SHELTERS[e.shelter]; if (s.kw && this.inEnc(e.id).length) { const k = SP[this.inEnc(e.id)[0].sp]; const d = Math.max(0, k.t[0] + 2 - S.wx.t, s.cool ? S.wx.t - k.t[1] + 3 : 0); use += s.kw * iso * clamp(0.12 + d / 15, 0.12, 1.5); } for (const q of e.enr) use += ENRICH[q.k].kw || 0; } for (const d of S.deco) use += DECOS[d.type].kw || 0; return { use, cap, sol: Math.min(sol, use) }; }
  waterUse() { let w = 0; for (const b of this.S.bld) w += BUILDINGS[b.type].w || 0; for (const e of this.S.enc) w += e.cells.length * 16 * e.water * 0.22; const f = this.has('station') ? 0.65 : 1; return w * f; }
  // --- nourriture
  foodPrice(k) { const f = FOODS[k], F = this.S.foodF; return f.price * f.season[this.month()] * this.S.fprice[k] * (this.S.res.done.includes('achats') ? 0.85 : 1) * (F && F.n > 0 && ['foin', 'feuillage'].includes(k) ? F.k : 1) * this.D.cost; }
  storeCap() { return 2500 + this.S.bld.filter((b) => b.type === 'reserve' && b.on).length * BUILDINGS.reserve.store; }
  needs() { const o = Object.fromEntries(Object.keys(FOODS).map((k) => [k, 0])); for (const e of this.S.enc) { const r = this.ration(e), k = DIETS[e.diet].k; for (const f in r) o[f] += r[f] * (0.85 + 0.15 * k); } return o; }
  buyFood(k, kg, silent) { const S = this.S, tot = Object.values(S.stock).reduce((a, b) => a + b, 0), room = this.storeCap() - tot; if (kg > room) kg = Math.max(0, room); const c = kg * this.foodPrice(k); if (kg <= 0) return { ok: false, why: 'Réserve pleine.' }; if (c > S.money + (silent ? 25000 : 0)) return { ok: false, why: 'Trésorerie insuffisante.' }; this.pay('nourriture', c); S.stock[k] += kg; return { ok: true, kg, cost: c }; }
  feedEnc(e) {
    const S = this.S, r = this.ration(e), D = DIETS[e.diet]; let need = 0, got = 0;
    for (const f in r) { const q = r[f] * (0.85 + 0.15 * D.k), have = Math.min(q, S.stock[f]); S.stock[f] -= have; const miss = q - have; need += q * FOODS[f].price; got += have * FOODS[f].price; if (miss > 0.01) { const c = miss * this.foodPrice(f) * 1.65; if (c < S.money + 20000) { this.pay('nourriture', c); got += miss * FOODS[f].price; S.rush = (S.rush || 0) + c; } } }
    if (D.k !== 1) this.pay('nourriture', Math.max(0, need * (D.k - 1))); if (D.k < 1) S.money += need * (1 - D.k) * 0.8; e.feed = need > 0 ? clamp(got / need, 0, 1) : 1; e.noFood = e.feed < 0.2; if (e.noFood) this.log('bad', `Réserves vides : « ${e.nm} » n’a pas pu être nourri.`, { enc: e.id });
  }
  // --- fin de semaine
  weekEnd() {
    const S = this.S, r = this.rng, d = S.day, done = S.res.done; S.week++; S.guests.length = 0; for (const b of S.bld) { b.load = 0; b.last = b.rev; b.rev = 0; b.lcust = b.cust; b.cust = 0; } for (const x of S.deco) x.use = 0; for (const e of S.enc) { e.lvis = e.vis; e.vis = 0; e.crowd = 0; e.noFood = false; }
    // satisfaction, éducation, réputation
    if (d.out > 0) { const s = d.satW / d.out; S.sat = lerp(S.sat, s, 0.45); S.edu = lerp(S.edu, clamp((d.eduW / d.out) * 13, 0, 100), 0.2); const tgt = clamp(S.sat * 0.52 + this.avgWel() * 0.36 + Math.min(20, S.seenSp.length * 0.9) - 5, 0, 100); S.rep = clamp(S.rep + clamp((tgt - S.rep) * 0.06, -2, 1.1), 0, 100); } S.lastTh = d.th; S.lastVis = Math.round(d.vis);
    S.best.vis = Math.max(S.best.vis || 0, d.vis); S.totVis = (S.totVis || 0) + d.vis; S.buzz *= 0.86; if (done.includes('neutre')) { S.rep = clamp(S.rep + 0.12, 0, 100); this.earn('subventions', 2400); }
    // personnel
    for (const s of S.staff) { this.pay('salaires', s.wage * 1.38); if (s.train) { if (--s.train <= 0) { s.train = 0; s.skill = Math.min(5, Math.round((s.skill + r.r(0.5, 0.9)) * 10) / 10); this.log('good', `${s.nm} revient de formation : compétence ${s.skill.toLocaleString('fr-FR')}.`); } } const mk = ROLES[s.role].wage * (0.8 + s.skill * 0.13), t = clamp(56 + (s.wage / mk - 1) * 130 - s.fat * 0.38 + (this.has('repos') ? 13 : -4) + (this.avgWel() - 60) * 0.18, 0, 100); s.mor += (t - s.mor) * 0.22; s.skill = Math.min(5, s.skill + 0.006); s.fat = Math.max(0, s.fat - (this.has('repos') ? 30 : 12)); if (s.mor < 18 && r.p(0.25)) { this.log('bad', `${s.nm} a démissionné.`); S.staff = S.staff.filter((q) => q !== s); this.emit('staff'); } }
    // charges fixes
    for (const b of S.bld) { const D = BUILDINGS[b.type]; if (b.on) this.pay('entretien', D.up * 1.35 * this.D.cost); b.cond = Math.max(0, b.cond - r.r(0.3, 1.1)); } for (const e of S.enc) { this.pay('entretien', e.cells.length * 5.5 * this.D.cost); e.cond = Math.max(0, e.cond - r.r(0.5, 1.7) * (S.wx.k === 'orage' ? 2.5 : 1)); }
    this.pay('energie', Math.max(0, (() => { const p = this.power(); S.pw = p; return (p.use - p.sol) * 24 * 7 * 0.5 * 0.23; })()) + this.waterUse() * 4.1); this.pay('assurance', (1400 + S.animals.reduce((m, a) => m + SP[a.sp].danger * 14, 0) + S.bld.length * 25) * S.insUp); S.insUp = Math.max(1, S.insUp * 0.994); this.pay('marketing', ADS[S.ad].c); if (S.consW) { this.pay('conservation', S.consW); S.cons += S.consW; S.rep = clamp(S.rep + Math.sqrt(S.consW) / 190, 0, 100); } if (this.has('dechets')) this.earn('subventions', Math.min(900, S.animals.reduce((m, a) => m + SP[a.sp].mass, 0) * 0.05));
    if (S.level >= 2) this.earn('subventions', [0, 0, 900, 2200, 4200, 8000][S.level]); const pandas = S.animals.filter((a) => a.sp === 'panda').length; if (pandas) this.pay('animaux', (SP.panda.loan * pandas) / 4);
    for (const l of [...S.loans]) { this.pay('emprunts', l.pay); l.left -= l.pay - l.bal * l.rate / 52; l.bal = l.left; if (--l.n <= 0) { S.loans.splice(S.loans.indexOf(l), 1); this.log('good', `Emprunt remboursé : ${l.nm}.`); } }
    // aliments
    for (const k in FOODS) { const f = FOODS[k], keep = f.keep * (this.has('reserve') ? 2 : 1) * (done.includes('achats') ? 1.4 : 1); S.stock[k] *= Math.max(0, 1 - 1 / Math.max(1.6, keep)); S.fprice[k] = clamp(S.fprice[k] + r.n() * 0.09 + (1 - S.fprice[k]) * 0.12, 0.7, 1.5); } if (S.foodF && --S.foodF.n <= 0) S.foodF = null; if (S.auto > 0) { const nd = this.needs(); for (const k in nd) { const q = nd[k] * S.auto - S.stock[k]; if (q > 0.1) this.buyFood(k, q, true); } }
    S.blackout = S.blackoutN || 0; S.blackoutN = 0; S.strike = S.strikeN || 0; S.strikeN = 0; const pw = this.power(); if (pw.use > pw.cap && r.p(0.35)) { S.blackout = 1; this.log('bad', 'Réseau électrique saturé : coupures toute la semaine. Ajoutez un transformateur.'); }
    if (S.seenSp.length > (S.novN || 0)) { S.novN = S.seenSp.length; S.newW = S.week; } this.animalsWeek(); this.escapesWeek(); this.research(); this.refreshMarket(); this.refreshHire(); this.rollWeather(); this.appeal(); this.closeBooks(); if (S.week === (S.charte || -1)) { const ok = this.avgWel() >= 65; S.rep = clamp(S.rep + (ok ? 4 : -9), 0, 100); this.log(ok ? 'good' : 'bad', ok ? 'Charte respectée : l’association vous cite en exemple.' : 'Charte non respectée : le scandale éclate.'); } this.promo(); this.emit('week');
  }
  escapesWeek() { for (const e of this.S.enc) { const l = this.inEnc(e.id); if (!l.length) continue; const f = FENCES[e.fence], weak = f.kw && this.S.blackout ? 2 : 0; for (const a of l) { const p = (e.cond < 45 ? (45 - e.cond) / 700 : 0) + (weak && SP[a.sp].fence >= 3 ? 0.03 : 0) + (a.str > 78 ? 0.006 : 0); if (this.rng.p(p * this.D.bad)) { this.escape(a, e.cond < 45 ? 'clôture en mauvais état' : weak ? 'clôture hors tension' : 'animal très stressé'); break; } } } }
  closeBooks() {
    const S = this.S, f = S.fin; let op = 0, net = 0, inc = 0; for (const k in f) { net += f[k]; if (!INVEST.has(k)) op += f[k]; if (f[k] > 0) inc += f[k]; } S.best.op = Math.max(S.best.op || 0, op); S.ytd = (S.ytd || 0) + op; const rec = { wk: S.week - 1, vis: S.lastVis, op: Math.round(op), net: Math.round(net), money: Math.round(S.money), rep: Math.round(S.rep), wel: Math.round(this.avgWel()), sat: Math.round(S.sat), inc: Math.round(inc), fin: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Math.round(v)])) }; S.hist.push(rec); if (S.hist.length > 156) S.hist.shift(); if (S.hist.length > 30) delete S.hist[S.hist.length - 31].fin; S.fin = {}; S.rushL = S.rush || 0; S.rush = 0;
    if (S.week % 52 === 0) { if (S.ytd > 0) { const t = Math.round(S.ytd * 0.22); this.pay('impots', t); this.log('warn', `Impôt sur les bénéfices : ${this.eur(t)}.`); } S.ytd = 0; }
    if (S.money < 0) { S.red++; if (S.red === 1) this.log('bad', 'Compte à découvert ! La banque vous laisse huit semaines pour redresser la barre.'); if (S.red >= 8 || S.money < -250000) { S.over = true; this.emit('over'); } else this.pay('emprunts', -S.money * 0.004); } else S.red = 0;
  }
  // --- recherche
  rpWeek() { return this.S.bld.filter((b) => b.type === 'labo' && b.on).length * BUILDINGS.labo.rp + this.S.staff.filter((s) => s.role === 'veto').reduce((m, s) => m + s.skill * 0.15, 0) + Math.min(3, new Set(this.S.animals.map((a) => a.sp)).size * 0.12) + 0.5; }
  setResearch(k) { const S = this.S, R = RESEARCH[k]; if (S.res.done.includes(k)) return { ok: false }; if ((R.pre || []).some((p) => !S.res.done.includes(p))) return { ok: false, why: 'Terminez d’abord : ' + R.pre.filter((p) => !S.res.done.includes(p)).map((p) => RESEARCH[p].nm).join(', ') + '.' }; S.res.cur = k; return { ok: true }; }
  research() { const S = this.S, R = S.res; R.pt += this.rpWeek(); if (!R.cur) R.pt = Math.min(R.pt, 40); if (R.cur && R.pt >= RESEARCH[R.cur].cost) { R.pt -= RESEARCH[R.cur].cost; R.done.push(R.cur); this.log('good', `Recherche terminée : ${RESEARCH[R.cur].nm}. ${RESEARCH[R.cur].d}`, { big: 1 }); R.cur = null; this.emit('research'); } }
  // --- accréditation
  levelReq(l) { const L = LEVELS[l]; if (!L?.req) return []; const S = this.S, q = L.req, o = [], add = (nm, v, t, f = (x) => Math.round(x)) => o.push({ nm, v: f(v), t, ok: v >= t }); add('Espèces présentées', new Set(S.animals.map((a) => a.sp)).size, q.species); add('Bien-être moyen', this.avgWel(), q.welfare); add('Réputation', S.rep, q.rep); add('Employés', S.staff.length, q.staff); if (q.edu) add('Éducation du public', S.edu, q.edu); if (q.births) add('Naissances', S.stats.naissances || 0, q.births); if (q.reintro) add('Réintroductions', S.stats.reintro || 0, q.reintro); for (const b of q.need || []) o.push({ nm: BUILDINGS[b].nm, v: this.has(b) ? 1 : 0, t: 1, ok: this.has(b), bin: 1 }); return o; }
  promo() { const S = this.S; if (S.level >= 5) return; const q = this.levelReq(S.level + 1); if (q.every((x) => x.ok)) { S.lvW = (S.lvW || 0) + 1; if (S.lvW >= 3) { S.level++; S.lvW = 0; S.rep = clamp(S.rep + 4, 0, 100); this.log('good', `Accréditation obtenue : ${LEVELS[S.level].nm}. De nouvelles espèces sont disponibles.`, { big: 1 }); this.refreshMarket(); this.emit('level'); } } else S.lvW = 0; }
  stars() { return clamp((this.S.rep * 0.45 + this.avgWel() * 0.3 + this.S.level * 5) / 20, 0, 5); }
  // --- finances
  loanMax() { return Math.max(150000, this.S.hist.slice(-10).reduce((m, h) => Math.max(m, h.inc), 0) * 14 + this.S.rep * 3500); }
  takeLoan(i) { const S = this.S, L = LOANS[i], due = S.loans.reduce((m, l) => m + l.bal, 0); if (L.rep && S.rep < L.rep) return { ok: false, why: `Réputation de ${L.rep} exigée.` }; if (due + L.sum > this.loanMax()) return { ok: false, why: `La banque plafonne votre dette à ${this.eur(this.loanMax())}.` }; const n = L.yr * 52, q = L.rate / 52, pay = (L.sum * q) / (1 - Math.pow(1 + q, -n)); S.loans.push({ nm: L.nm, bal: L.sum, left: L.sum, pay, n, rate: L.rate }); this.earn('emprunts', L.sum); return { ok: true, pay }; }
  repay(l) { const c = l.bal * 1.02; if (this.S.money < c) return { ok: false, why: 'Trésorerie insuffisante.' }; this.pay('emprunts', c); this.S.loans = this.S.loans.filter((q) => q !== l); return { ok: true }; }
  // --- événements et objectifs
  eventRoll() { const S = this.S; if (S.week < S.evNext || S.ev) return; const l = Object.entries(EVENTS).filter(([k, e]) => k !== S.evLast && e.when(this)); if (!l.length) return; let t = l.reduce((m, [, e]) => m + e.w, 0) * this.rng.f(); for (const [k, e] of l) { t -= e.w; if (t <= 0) { S.ev = { k, d: e.d(this) }; S.evLast = k; break; } } S.evNext = S.week + this.rng.i(3, 7); if (S.ev) this.emit('event', S.ev); }
  answer(i) { const S = this.S, e = EVENTS[S.ev.k], t = e.c[i][1](this); S.ev = null; if (t) this.log('info', t); this.emit('event', null); return t; }
  goal() { return GOALS[this.S.goals]; }
  goalCheck() { const g = this.goal(); if (!g) return; const [v, t] = g.p(this); if (v >= t) { this.S.goals++; this.earn('primes', g.r); this.log('good', `Objectif atteint : ${g.t}. Prime de ${this.eur(g.r)}.`, { big: 1 }); this.emit('goal', g); } }
  // --- alertes actionnables
  alerts() {
    const S = this.S, o = [], a = (lv, t, ref) => o.push({ lv, t, ref }); for (const x of S.animals) { if (x.loc === 'esc') a(3, `${x.nm} s’est échappé !`, { animal: x.id }); else if (x.hea < 35) a(3, `${x.nm} (${SP[x.sp].nm.replace(/^./, (c) => c.toLowerCase())}) est en danger de mort.`, { animal: x.id }); else if (x.dis?.known && !x.dis.treat) a(2, `${x.nm} attend un traitement.`, { animal: x.id }); }
    for (const e of S.enc) { const l = this.inEnc(e.id); if (!this.viewCells(e).length) a(2, `« ${e.nm} » ne touche aucune allée.`, { enc: e.id }); else if (!this.isReach(this.encField(e))) a(2, `« ${e.nm} » n’est pas relié à l’entrée.`, { enc: e.id }); if (l.length) { if (l.some((x) => x.hun > 60)) a(3, `Les animaux de « ${e.nm} » ont faim.`, { enc: e.id }); if (e.dirt > 70) a(2, `« ${e.nm} » est très sale.`, { enc: e.id }); if (e.water > 0.03 && e.wq < 35) a(2, `L’eau de « ${e.nm} » est croupie.`, { enc: e.id }); const sp = SP[l[0].sp], T = this.encTemp(e, sp); if (T < sp.t[0] - 2) a(2, `Trop froid dans « ${e.nm} » (${Math.round(T)} °C).`, { enc: e.id }); if (T > sp.t[1] + 2) a(2, `Trop chaud dans « ${e.nm} » (${Math.round(T)} °C).`, { enc: e.id }); } if (e.cond < 45) a(2, `Clôture à réparer : « ${e.nm} ».`, { enc: e.id }); }
    if (S.animals.some((x) => x.loc === 'enc')) { const p = this.perceived(); if (S.ticket > p * 1.4) a(2, `Billet trop cher : le public l’estime à ${Math.round(p)} €.`, { tab: 'finance', sub: 'billet' }); else if (S.ticket < p * 0.6) a(1, `Billet bon marché : le public paierait ${Math.round(p)} €.`, { tab: 'finance', sub: 'billet' }); }
    for (const b of S.bld) { if (BUILDINGS[b.type].cat === 'visiteurs' && !this.isReach(this.bldField(b))) a(2, `${BUILDINGS[b.type].nm} : aucun accès par une allée.`, { bld: b.id }); if (b.cond < 40) a(1, `${BUILDINGS[b.type].nm} se dégrade.`, { bld: b.id }); } if (S.animals.length && !S.staff.some((s) => s.role === 'soigneur')) a(3, 'Aucun soigneur : personne ne nourrit les animaux.', { tab: 'staff' }); if (S.animals.length > 4 && !S.staff.some((s) => s.role === 'veto')) a(2, 'Aucun vétérinaire : les malades ne sont pas soignés.', { tab: 'staff' }); const p = this.power(); if (p.use > p.cap) a(2, `Réseau électrique saturé (${Math.round(p.use)} sur ${Math.round(p.cap)} kW).`, { tab: 'build' }); if (S.money < 0) a(3, `Découvert : ${8 - S.red} semaines avant la faillite.`, { tab: 'finance' }); if (S.strike) a(3, 'Grève en cours.', { tab: 'staff' }); return o.sort((x, y) => y.lv - x.lv);
  }
  save() { const S = { ...this.S, guests: [] }; for (const s of S.staff) { s.task = null; s.nc = null; if (s.st !== 'off') { s.st = 'idle'; s.t = 0.1; } } const live = new Set(S.animals.flatMap((a) => [a.id, a.sire, a.dam])); const keep = {}, visit = (id) => { if (id == null || typeof id === 'string' || keep[id] || !S.ped[id]) return; keep[id] = S.ped[id]; visit(S.ped[id][0]); visit(S.ped[id][1]); }; live.forEach(visit); for (const m of S.market) for (const a of m.lot) visit(a.id); S.ped = this.S.ped = keep; S.market = S.market.map((m) => ({ ...m, a: undefined })); return JSON.stringify(S); }
  static load(j) { const S = typeof j === 'string' ? JSON.parse(j) : j; for (const m of S.market) m.a = m.lot[0]; S.guests = []; const G = new Game(S); if (S.h > 8 && S.h < 15 && S.day.plan) S.day.left = Math.max(S.day.left || 0, Math.round(S.day.plan * 0.6)); G.appeal(); return G; }
}
Object.assign(Game.prototype, buildMixin, animalMixin, peopleMixin);
