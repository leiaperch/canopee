// Squelette et animation procédurale des animaux (IK des pattes, cou, queue, ailes).
import * as THREE from 'three';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const ang = (v) => Math.atan2(v.z, v.y);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

/** Prépare un prototype partagé à partir d'un GLB exporté par tools/rig.py */
export function makePrototype(gltf, cfg = {}) {
  let root = null;
  gltf.scene.traverse((o) => { if (o.userData?.joints) root = o; });
  const J = JSON.parse(root.userData.joints), P = JSON.parse(root.userData.parents);
  const names = Object.keys(J).filter((k) => !k.endsWith('_end'));
  const lods = [[], []];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    let p = o, l = 0;
    while (p) { if (/^LOD1/.test(p.name)) l = 1; p = p.parent; }
    // réindexe les os vers l'ordre `names`
    const src = o.skeleton.bones.map((b) => Math.max(0, names.indexOf(b.name)));
    const g = o.geometry, si = g.attributes.skinIndex;
    const a = new Uint8Array(si.count * 4);
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = src[si.getComponent(i, k)];
    g.setAttribute('skinIndex', new THREE.BufferAttribute(a, 4));
    // déquantifie : (os au repos × matrice de liaison) = maillage -> monde
    const M = new THREE.Matrix4().multiplyMatrices(o.skeleton.bones[0].matrixWorld, o.skeleton.boneInverses[0]);
    const sp = g.attributes.position, fp = new Float32Array(sp.count * 3), q = new THREE.Vector3();
    for (let i = 0; i < sp.count; i++) { q.fromBufferAttribute(sp, i).applyMatrix4(M).toArray(fp, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    g.boundingSphere = null;
    lods[l].push({ geometry: g, material: o.material });
  });
  const joints = {};
  for (const k in J) joints[k] = V(J[k]);
  const inv = names.map((n) => new THREE.Matrix4().makeTranslation(-joints[n].x, -joints[n].y, -joints[n].z));
  const box = new THREE.Box3();
  for (const m of lods[0]) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
  const proto = { names, joints, parents: P, inv, lods, cfg, box, height: box.max.y, length: box.max.z - box.min.z, neck: names.filter((n) => /^neck/.test(n)) };
  proto.legs = [];
  const quad = !!joints.fUpL;
  for (const s of ['L', 'R']) for (const f of quad ? ['f', 'h'] : ['h']) {
    if (!joints[f + 'Up' + s]) continue;
    const H = joints[f + 'Up' + s], K = joints[f + 'Lo' + s], A = joints[f + 'Ft' + s], T = joints[`${f}Ft${s}_end`];
    const u = K.clone().sub(H), l = A.clone().sub(K), t = T.clone().sub(A), d = A.clone().sub(H);
    const a = Math.hypot(u.y, u.z), b = Math.hypot(l.y, l.z), D = Math.hypot(d.y, d.z);
    let rel = ang(u) - ang(d); rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    proto.legs.push({ k: f, s, H, A: A.clone(), a, b, D, au: ang(u), al: ang(l), at: ang(t), sign: rel >= 0 ? 1 : -1, ftOff: 0, phase: 0, ln: a + b });
  }
  proto.quad = quad;
  if (cfg.mirrorLeg) { // patte levée dans la pose d'origine : on la repose comme l'autre
    const L = proto.legs.find((q) => q.s === 'L'), R = proto.legs.find((q) => q.s === 'R');
    L.A.set(L.A.x, R.A.y, R.A.z - 0.02); L.ftOff = R.at - L.at; L.sign = R.sign;
  }
  for (const L of proto.legs) L.phase = quad ? { hL: 0, fL: 0.25, hR: 0.5, fR: 0.75 }[L.k + L.s] : L.s === 'L' ? 0 : 0.5;
  // angle de cou pour amener le museau au sol
  proto.grazePhi = solveNeck(proto, cfg.grazeY ?? 0.03 * proto.height);
  proto.legLen = proto.legs.length ? proto.legs.reduce((m, l) => m + l.H.y, 0) / proto.legs.length : proto.height * 0.4;
  return proto;
}

function noseY(proto, phi) {
  const { joints: J, neck } = proto, n = neck.length + 1;
  const ch = [...neck, 'head', 'nose_end'];
  let a = phi * 0.25, y = J.chest.y, z = J.chest.z, p = J.chest;
  for (let i = 0; i < ch.length; i++) {
    const q = J[ch[i]], dy = q.y - p.y, dz = q.z - p.z;
    y += dy * Math.cos(a) - dz * Math.sin(a); z += dy * Math.sin(a) + dz * Math.cos(a);
    a += (phi * 0.75) / n * (i < neck.length ? 1.25 : 0.4); p = q;
  }
  return y;
}
function solveNeck(proto, target) {
  proto.grazeDrop = 0;
  if (!proto.neck.length) return 0;
  let best = 0, by = 1e9;
  for (let phi = 0; phi < (proto.cfg.maxNeck ?? 1.7); phi += 0.04) {
    const y = noseY(proto, phi);
    if (y < by - 1e-4) { by = y; best = phi; }
    if (y <= target) break;
  }
  proto.grazeDrop = Math.max(0, by - target);
  return best;
}

let UID = 0;
export class AnimalRig {
  constructor(proto, o = {}) {
    this.p = proto; this.id = UID++; this.c = proto.cfg;
    this.group = new THREE.Group();
    this.bones = {}; const list = [];
    for (const n of proto.names) { const b = new THREE.Bone(); b.name = n; this.bones[n] = b; list.push(b); }
    this.root = new THREE.Bone();
    for (const n of proto.names) {
      const pr = proto.parents[n], b = this.bones[n], J = proto.joints[n];
      if (pr) { this.bones[pr].add(b); b.position.copy(J).sub(proto.joints[pr]); } else { this.root.add(b); b.position.copy(J); }
      b.userData.p0 = b.position.clone();
    }
    this.group.add(this.root);
    this.skel = new THREE.Skeleton(list, proto.inv);
    this.lods = proto.lods.map((ms, i) => {
      const g = new THREE.Group();
      for (const m of ms) {
        const k = new THREE.SkinnedMesh(m.geometry, o.material ? o.material(m.material) : m.material);
        k.castShadow = true; k.receiveShadow = true; k.frustumCulled = false;
        k.bind(this.skel, new THREE.Matrix4()); k.userData.rig = this; g.add(k);
      }
      g.visible = i === 0; this.group.add(g); return g;
    });
    this.seed = Math.random() * 100; this.t = this.seed; this.cycle = Math.random();
    this.w = { walk: 0, graze: 0, lie: 0, swim: 0, fly: 0, sleep: 0, alert: 0, sit: 0 };
    this.look = { y: 0, p: 0, ty: 0, tp: 0, n: 0 };
    this.baby = 0;
  }
  setLod(i) { this.lods[0].visible = i === 0; this.lods[1].visible = i === 1; }
  setGrowth(s, baby) { this.group.scale.setScalar(s); this.baby = baby; this.scale = s; }

  /** state: idle|walk|graze|drink|sleep|rest|swim|fly|play ; speed en m/s (monde) */
  update(dt, state, speed = 0) {
    const { p, c, w, bones: B } = this, H = p.height, sc = this.group.scale.x || 1;
    dt = Math.min(dt, 0.1); this.t += dt; const t = this.t;
    const v = speed / sc, k = 4;
    w.walk = damp(w.walk, v > 0.02 ? 1 : 0, 7, dt);
    w.graze = damp(w.graze, state === 'graze' || state === 'drink' ? 1 : 0, 2.2, dt);
    w.lie = damp(w.lie, state === 'sleep' || state === 'rest' ? 1 : 0, 1.6, dt);
    w.sleep = damp(w.sleep, state === 'sleep' ? 1 : 0, 1.2, dt);
    w.swim = damp(w.swim, state === 'swim' ? 1 : 0, k, dt);
    w.fly = damp(w.fly, state === 'fly' ? 1 : 0, k, dt);
    for (const n of p.names) B[n].rotation.set(0, 0, 0);
    this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0);

    // --- pattes
    const leg = p.legLen;
    const stride = clamp(leg * (c.stride ?? 0.75), 0.05, 2.2) * (0.75 + 0.35 * clamp(v / (leg * 1.6), 0, 1.4));
    const duty = clamp(0.68 - 0.09 * (v / (leg * 1.8)), 0.42, 0.7);
    if (w.walk > 0.01) this.cycle += (dt * Math.max(v, 0.01) * duty) / stride;
    if (w.swim > 0.01 && v <= 0.02) this.cycle += dt * 0.35;
    const cyc = this.cycle, run = clamp((v - leg * 1.7) / leg, 0, 1), ph2 = cyc * Math.PI * 4;
    const crouch = c.crouch ?? 0;
    const lieH = w.lie * (c.lie ?? (p.quad ? Math.max(0, this.minBelly()) : 0));
    const bob = -lieH - crouch - w.graze * (1 - w.lie) * Math.min(p.grazeDrop * 0.8, leg * 0.28) * (c.trunk ? 0 : 1) + w.walk * Math.sin(ph2 + 0.6) * leg * 0.018 * (1 + run * 2) - w.walk * leg * 0.02 + Math.sin(t * 1.6) * leg * 0.004;
    this.root.position.y = bob;
    const pitch = c.pitch ?? 0;
    for (const L of p.legs) {
      const up = B[L.k + 'Up' + L.s], lo = B[L.k + 'Lo' + L.s], ft = B[L.k + 'Ft' + L.s];
      let f = cyc + L.phase + (run > 0.5 && p.quad && L.k === 'f' ? 0.25 : 0); f -= Math.floor(f);
      let ty = L.A.y, tz = L.A.z, toe = 0;
      const amp = w.walk * (1 - w.swim);
      if (f < duty) tz += (0.5 - f / duty) * stride * amp;
      else {
        const s = (f - duty) / (1 - duty), e = s * s * (3 - 2 * s);
        tz += (e - 0.5) * stride * amp; const lift = Math.sin(Math.PI * s);
        ty += lift * L.ln * (c.lift ?? 0.13) * amp; toe = -lift * 0.75 * amp;
      }
      if (w.swim > 0.01) { const s = f * Math.PI * 2; tz = lerp(tz, L.H.z + Math.cos(s) * L.ln * 0.35, w.swim); ty = lerp(ty, L.H.y - L.ln * 0.75 + Math.sin(s) * L.ln * 0.2, w.swim); toe = lerp(toe, -0.6, w.swim); }
      if (w.lie > 0.001 && lieH > 0) { tz += w.lie * (L.k === 'f' ? L.ln * 0.42 : L.ln * 0.3); toe += 0; }
      const dy = ty - bob - L.H.y, dz = tz - L.H.z;
      const D = clamp(Math.hypot(dy, dz), Math.abs(L.a - L.b) * 1.03 + 1e-4, (L.a + L.b) * 0.9995);
      const base = Math.atan2(dz, dy);
      const ca = clamp((L.a * L.a + D * D - L.b * L.b) / (2 * L.a * D), -1, 1);
      const aU = base + L.sign * Math.acos(ca);
      const ky = L.a * Math.cos(aU), kz = L.a * Math.sin(aU);
      const aL = Math.atan2(D * Math.sin(base) - kz, D * Math.cos(base) - ky);
      const rU = aU - L.au, rL = aL - L.al - rU;
      up.rotation.x = rU - pitch; lo.rotation.x = rL; ft.rotation.x = L.ftOff + toe - (rU + rL);
    }
    // --- colonne
    const sway = Math.sin(cyc * Math.PI * 2) * w.walk;
    B.hips.rotation.z = sway * 0.035; B.hips.rotation.y = sway * 0.03;
    B.spine.rotation.y = -sway * 0.04 + Math.sin(t * 0.7) * 0.01; B.chest.rotation.z = -sway * 0.03;
    if (c.slither) { const q = w.walk + w.swim; B.hips.rotation.y += Math.sin(cyc * 6.28) * 0.14 * q; B.spine.rotation.y -= Math.sin(cyc * 6.28 + 0.6) * 0.16 * q; B.chest.rotation.y = Math.sin(cyc * 6.28 + 1.2) * 0.1 * q; }
    if (c.waddle) { this.root.rotation.z = Math.sin(cyc * Math.PI * 2) * c.waddle * w.walk; this.root.rotation.y = Math.sin(cyc * Math.PI * 2 + 0.5) * c.waddle * 0.8 * w.walk; }
    if (c.lean) this.root.rotation.x = c.lean * w.walk;
    if (c.hop) this.root.position.y += Math.abs(Math.sin(cyc * Math.PI * 2)) * H * c.hop * w.walk;
    if (c.swimPitch) this.root.rotation.x = c.swimPitch * w.swim;
    // --- regard
    const lk = this.look; lk.n -= dt;
    if (lk.n <= 0) { lk.n = 1.2 + Math.random() * 4; const a = w.walk > 0.5 ? 0.25 : 1; lk.ty = (Math.random() - 0.5) * 1.3 * a; lk.tp = (Math.random() - 0.6) * 0.35 * a; }
    lk.y = damp(lk.y, lk.ty * (1 - w.sleep) * (1 - w.graze * 0.8), 2.5, dt); lk.p = damp(lk.p, lk.tp * (1 - w.sleep), 2.5, dt);
    const nk = p.neck, n = nk.length + 1;
    const chew = w.graze * Math.sin(t * 5.2) * 0.03;
    let phi = w.graze * (state === 'browse' ? -0.3 : p.grazePhi) * (c.trunk ? 0.12 : 1);
    phi += w.sleep * Math.min(p.grazePhi, c.sleepNeck ?? 0.75) * 0.8 + w.lie * (1 - w.sleep) * -0.05;
    phi += c.neckUp ? -c.neckUp * (1 - w.graze) : 0;
    phi += w.walk * (Math.sin(ph2 + 1.4) * (c.headBob ?? 0.05));
    B.chest.rotation.x += phi * 0.25 * (p.quad ? 0.5 : 1);
    for (let i = 0; i < nk.length; i++) { const b = B[nk[i]]; b.rotation.x = ((phi * 0.75) / n) * 1.25 + (phi * 0.125) / nk.length * (p.quad ? 1 : 0); b.rotation.y = (lk.y / n) * 0.9; }
    B.head.rotation.x = ((phi * 0.75) / n) * 0.4 + lk.p * 0.6 + chew; B.head.rotation.y = (lk.y / n) * 1.3; B.head.rotation.z = lk.y * 0.08;
    if (this.baby) B.head.scale.setScalar(1 + 0.22 * this.baby);
    // --- queue
    for (let i = 1; i < 5; i++) { const b = B['tail' + i]; if (!b) break; const a = (c.tailSwing ?? 0.14) * (1 - w.sleep * 0.8); b.rotation.y = Math.sin(t * (1.1 + w.walk * 1.4) + this.seed - i * 0.8) * a * (0.6 + i * 0.3); if (i === 1) b.rotation.x = -(c.tailDroop ?? 0); if (c.slither) b.rotation.y += Math.sin(cyc * 6.28 - i * 0.9) * 0.22 * (w.walk + w.swim); }
    // --- trompe et oreilles
    if (B.trunk1) {
      const cu = w.graze, s = Math.sin(t * 0.9), feed = (Math.sin(t * 1.3) * 0.5 + 0.5) * cu;
      B.trunk1.rotation.x = -0.12 * s * (1 - cu) - feed * 0.35; B.trunk2.rotation.x = 0.1 * Math.sin(t * 0.9 - 0.7) + feed * 1.25; B.trunk3.rotation.x = 0.12 * Math.sin(t * 0.9 - 1.4) + feed * 1.35;
      B.trunk1.rotation.y = 0.12 * Math.sin(t * 0.6); B.trunk2.rotation.y = 0.12 * Math.sin(t * 0.6 - 0.8);
      const e = Math.pow(Math.sin(t * 1.1) * 0.5 + 0.5, 2) * 0.45; B.earL.rotation.y = -e; B.earR.rotation.y = e;
    }
    // --- ailes / bras
    if (B.wUpL) {
      const f = w.fly, fl = Math.sin(t * (c.flap ?? 13)), rest = 1 - f, fo = c.fold ?? [0, 0];
      const rst = Math.sin(t * 1.3) * 0.03 + (c.waddle ? w.walk * 0.12 : 0) + w.swim * 0.5;
      B.wUpL.rotation.set(0, rest * fo[0], f * fl * 0.65 + rest * (rst + (fo[2] ?? 0))); B.wUpR.rotation.set(0, -rest * fo[0], -f * fl * 0.65 - rest * (rst + (fo[2] ?? 0)));
      B.wLoL.rotation.set(0, rest * fo[1], f * Math.sin(t * (c.flap ?? 13) - 0.9) * 0.4); B.wLoR.rotation.set(0, -rest * fo[1], -f * Math.sin(t * (c.flap ?? 13) - 0.9) * 0.4);
      if (f > 0.01) this.root.position.y += -fl * 0.02 * f;
      if (c.perchPitch) this.root.rotation.x = -c.perchPitch * rest;
    }
  }
  minBelly() { // hauteur dont on peut abaisser le corps pour se coucher
    if (this._mb == null) { const l = this.p.legs; this._mb = (l.reduce((m, q) => m + q.A.y + q.b, 0) / l.length) * (this.c.lieK ?? 0.8); }
    return this._mb;
  }
  dispose() { this.skel.dispose(); }
}
