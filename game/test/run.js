// Partie automatique : un « joueur » simple construit un parc et on mesure l'équilibrage.
import { Game } from '../src/sim/game.js'; import { SP } from '../src/sim/species.js'; import { ix } from '../src/sim/build.js'; import { BUILDINGS, RESEARCH, FENCES } from '../src/sim/data.js';
const [seed = 7, diff = 'directrice', years = 3, v = 0] = process.argv.slice(2);
const G = Game.create({ seed: +seed, diff }), S = G.S; const say = (...a) => +v && console.log(...a); G.on((t, d) => { if (t === 'log' && +v > 1) console.log('   ', S.week, d.lv, d.t); if (t === 'event' && d) G.answer(0); });
const rect = (x, z, w, h) => { const o = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.push(ix(x + i, z + j)); return o; }; const must = (r, t) => { if (!r.ok) say('échec', t, r.why); return r; };
// allées : colonne centrale + transversales
must(G.buildPath(rect(27, 30, 2, 18), 'gravier'), 'allée'); for (const z of [47, 38, 30]) must(G.buildPath(rect(15, z, 26, 1), 'gravier'), 'trav');
const slots = [[15, 39, 11, 8], [30, 39, 11, 8], [15, 31, 11, 7], [30, 31, 11, 7], [15, 48, 8, 4], [33, 48, 8, 4]].flatMap(([x, z, w, h]) => w > 9 ? [[x, z, 5, h], [x + 6, z, 5, h]] : [[x, z, w, h]]);
const tune = (e, sp) => { const m = (r) => (r[0] + r[1]) / 2; return G.editEnc(e, { water: Math.min(sp.water[1], sp.water[0] + 0.04), veg: Math.min(sp.veg[1], sp.veg[0] + 0.1), rock: Math.min(sp.rock[1], sp.rock[0] + 0.03), shelter: 1 }); };
const plan = ['meerkat', 'lemur', 'capybara', 'redpanda', 'flamingo', 'tortoise', 'penguin', 'zebra', 'lion', 'jaguar', 'giraffe', 'tiger']; let pi = 0;
const hire = (r) => { const h = S.hire.filter((q) => q.role === r).sort((a, b) => b.skill / b.wage - a.skill / a.wage)[0]; return h && G.hire(h.id); };
const blds = [['toilettes', 25, 48], ['boissons', 29, 48], ['snack', 29, 49]]; for (const [t, x, z] of blds) must(G.buildBld(t, x, z, 0), t); hire('soigneur');
const tryAdd = () => {
  const lvl = plan.findIndex((k, i) => i >= pi && SP[k].lvl <= S.level); if (lvl < 0 || !slots.length) return; const k = plan[lvl], sp = SP[k], fence = sp.fence <= 1 ? 'grillage' : sp.fence === 2 ? 'grillage' : sp.fence === 3 ? 'electrique' : 'vitre';
  const m = S.market.find((q) => q.a.sp === k); if (!m) return; const s = slots[0], c = G.checkEnc(rect(...s), fence, sp.sub[0]); if (!c.ok || S.money < c.cost + m.fee + 60000 + S.staff.length * 4000) return;
  slots.shift(); const e = G.buildEnc(rect(...s), fence, sp.sub[0]).e; must(tune(e, sp), 'tune'); G.buyEnrich(e, 'fourrage'); G.buyEnrich(e, 'ballon'); must(G.buyAnimals(m, e.id, G.quarFree() >= m.lot.length), k); plan.splice(lvl, 1); say(S.week, 'ajout', k, m.lot.length, 'argent', Math.round(S.money));
};
const more = () => { for (const e of S.enc) { const l = G.inEnc(e.id); if (!l.length) continue; const sp = SP[l[0].sp]; if (l.length < sp.grp[1] && S.money > 120000) { const m = S.market.find((q) => q.a.sp === sp.id && l.length + q.lot.length <= sp.grp[2]); if (m) G.buyAnimals(m, e.id, false); } } };
tryAdd(); tryAdd(); tryAdd(); let vis = 0; const t0 = Date.now();
for (let w = 0; w < 52 * years && !S.over; w++) {
  const wk = S.week; let g = 0; while (S.week === wk && g++ < 4000) G.step(1);
  const n = S.animals.length, need = { soigneur: Math.ceil(S.enc.length / 4), veto: n > 5 ? 1 + (n > 45) : 0, entretien: 1 + Math.floor(S.lastVis / 2500), technicien: S.week > 20 ? 1 : 0, securite: S.lastVis > 1500 ? 1 : 0, educateur: S.lastVis > 1200 ? 1 : 0 }; for (const r in need) if (S.staff.filter((s) => s.role === r).length < need[r]) hire(r);
  if (S.money > 200000 && !G.has('clinique')) G.buildBld('clinique', 42, 44, 0); if (S.money > 220000 && !G.has('labo')) G.buildBld('labo', 42, 48, 0); if (S.money > 150000 && !G.has('repos')) G.buildBld('repos', 23, 44 + 5, 0);
  if (!S.res.cur) for (const k in RESEARCH) if (G.setResearch(k).ok) break;
  let best = S.ticket, br = 0; for (let p = 8; p < 40; p++) { const r = G.forecast(p).v * p; if (r > br) { br = r; best = p; } } S.ticket = best; if (S.money > 90000) S.ad = 1; tryAdd(); more();
  if (S.week % 8 === 0) { const h = S.hist.at(-1); say(`S${S.week} m${G.month() + 1} vis ${S.lastVis} billet ${S.ticket} op ${h.op} argent ${h.money} rep ${h.rep} bien ${h.wel} sat ${h.sat} an ${S.animals.length} mor ${Math.round(G.avgMor())} obj ${S.goals} niv ${S.level} edu ${Math.round(S.edu)}`); if (+v > 2) say(h.fin, S.lastTh); }
}
const j = G.save(); Game.load(j); console.log(`graine ${seed} ${diff} semaines ${S.week - 12} fini ${S.over} argent ${Math.round(S.money)} vis ${S.lastVis} rep ${Math.round(S.rep)} bien ${Math.round(G.avgWel())} sat ${Math.round(S.sat)} animaux ${S.animals.length} niv ${S.level} obj ${S.goals}`, S.stats, `sauvegarde ${(j.length / 1024) | 0} Ko, ${Date.now() - t0} ms`); if (+v>3) { console.log(S.animals.map((a) => `${a.sp}:${Math.round(a.wel)}[${a.dom.map((x) => Math.round(x))}]`).join(' ')); }
